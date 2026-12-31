// Deterministic monthly/multi-day report: "What Stellar users sign" (local issues 4 & 5).
// Outputs totals and contract rankings ONLY. Never publishes account addresses.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import * as xdr from "@stellar/stellar-sdk/xdr";
import { type ReadContext, readTransaction } from "stellar-readback";
import { createRpcResolver, fetchLatestLedger } from "stellar-readback/rpc";
import { list, read, type Review } from "./data.ts";

export interface SampleCall {
  ledger: number;
  txHash: string;
  signer: string;
  contract: string;
  wasmHash: string | null;
  functionName: string;
  described: boolean;
  full: boolean;
  reason: string | null;
  isKale: boolean;
}

export interface SampleInput {
  network: "mainnet" | "testnet";
  generatedAt: string;
  ledgers: number[];
  transactionsScanned: number;
  calls: SampleCall[];
}

export interface BotRule {
  /** Accounts appearing in at least this many distinct sampled ledgers count as automatic. */
  minDistinctLedgers: number;
  /** Accounts signing at least this many calls in the sample count as automatic. */
  minCalls: number;
}

export const DEFAULT_BOT_RULE: BotRule = {
  minDistinctLedgers: 3,
  minCalls: 10,
};

export interface GroupSummary {
  calls: number;
  uniqueSigners: number;
  humanSigners: number;
  automaticSigners: number;
  humanCalls: number;
  automaticCalls: number;
  full: number;
  partial: number;
  notExplained: number;
  reasons: Record<string, number>;
}

export interface ContractRank {
  contract: string;
  wasmHash: string | null;
  labelName: string | null;
  calls: number;
  uniqueSigners: number;
  humanSigners: number;
  explainedCalls: number;
  topFunctions: string[];
  sampleTxHash: string;
}

export interface SignerCoverage {
  totalUniqueSigners: number;
  totalContracts: number;
  contractsFor50Pct: number;
  contractsFor80Pct: number;
}

export interface MonthlyReport {
  network: "mainnet" | "testnet";
  generatedAt: string;
  ledgers: number[];
  transactionsScanned: number;
  botRule: BotRule;
  all: GroupSummary;
  withoutKale: GroupSummary;
  onlyKale: GroupSummary;
  signerCoverageWithoutKale: SignerCoverage;
  topContractsWithoutKale: ContractRank[];
}

const KALE_NAMES = /\bkale\b/i;

function classifyAutomaticSigners(calls: readonly SampleCall[], rule: BotRule): Set<string> {
  const counts = new Map<string, number>();
  const ledgersBySigner = new Map<string, Set<number>>();
  for (const call of calls) {
    counts.set(call.signer, (counts.get(call.signer) ?? 0) + 1);
    let set = ledgersBySigner.get(call.signer);
    if (!set) {
      set = new Set<number>();
      ledgersBySigner.set(call.signer, set);
    }
    set.add(call.ledger);
  }
  const automatic = new Set<string>();
  for (const [signer, count] of counts) {
    const ledgerCount = ledgersBySigner.get(signer)?.size ?? 0;
    if (count >= rule.minCalls || ledgerCount >= rule.minDistinctLedgers) {
      automatic.add(signer);
    }
  }
  return automatic;
}

function summarizeGroup(calls: readonly SampleCall[], automatic: ReadonlySet<string>): GroupSummary {
  const signers = new Set<string>();
  const humanSigners = new Set<string>();
  const autoSigners = new Set<string>();
  let humanCalls = 0;
  let automaticCalls = 0;
  let full = 0;
  let partial = 0;
  let notExplained = 0;
  const reasons: Record<string, number> = {};

  for (const call of calls) {
    signers.add(call.signer);
    if (automatic.has(call.signer)) {
      autoSigners.add(call.signer);
      automaticCalls++;
    } else {
      humanSigners.add(call.signer);
      humanCalls++;
    }
    if (call.described) {
      if (call.full) full++;
      else partial++;
    } else {
      notExplained++;
      const key = call.reason ?? "unknown";
      reasons[key] = (reasons[key] ?? 0) + 1;
    }
  }

  return {
    calls: calls.length,
    uniqueSigners: signers.size,
    humanSigners: humanSigners.size,
    automaticSigners: autoSigners.size,
    humanCalls,
    automaticCalls,
    full,
    partial,
    notExplained,
    reasons: Object.fromEntries(Object.entries(reasons).sort(([a], [b]) => a.localeCompare(b))),
  };
}

function rankContracts(
  calls: readonly SampleCall[],
  automatic: ReadonlySet<string>,
  labelNames: ReadonlyMap<string, string>,
): { coverage: SignerCoverage; ranked: ContractRank[] } {
  const byContract = new Map<string, {
    contract: string;
    wasmHash: string | null;
    calls: number;
    signers: Set<string>;
    humanSigners: Set<string>;
    explainedCalls: number;
    fnCounts: Map<string, number>;
    sampleTxHash: string;
  }>();

  const allSigners = new Set<string>();
  for (const call of calls) {
    allSigners.add(call.signer);
    let bucket = byContract.get(call.contract);
    if (!bucket) {
      bucket = {
        contract: call.contract,
        wasmHash: call.wasmHash,
        calls: 0,
        signers: new Set<string>(),
        humanSigners: new Set<string>(),
        explainedCalls: 0,
        fnCounts: new Map<string, number>(),
        sampleTxHash: call.txHash,
      };
      byContract.set(call.contract, bucket);
    }
    if (bucket.wasmHash === null && call.wasmHash !== null) bucket.wasmHash = call.wasmHash;
    bucket.calls++;
    bucket.signers.add(call.signer);
    if (!automatic.has(call.signer)) bucket.humanSigners.add(call.signer);
    if (call.described) bucket.explainedCalls++;
    bucket.fnCounts.set(call.functionName, (bucket.fnCounts.get(call.functionName) ?? 0) + 1);
  }

  const ranked = [...byContract.values()]
    .sort((a, b) =>
      b.humanSigners.size - a.humanSigners.size
      || b.signers.size - a.signers.size
      || b.calls - a.calls
      || a.contract.localeCompare(b.contract))
    .map((entry): ContractRank => ({
      contract: entry.contract,
      wasmHash: entry.wasmHash,
      labelName: entry.wasmHash ? (labelNames.get(entry.wasmHash) ?? null) : null,
      calls: entry.calls,
      uniqueSigners: entry.signers.size,
      humanSigners: entry.humanSigners.size,
      explainedCalls: entry.explainedCalls,
      topFunctions: [...entry.fnCounts.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 4)
        .map(([fn]) => fn),
      sampleTxHash: entry.sampleTxHash,
    }));

  // Compute greedy set-cover count of contracts covering 50% and 80% of all unique signers in this subset.
  const totalUniqueSigners = allSigners.size;
  const covered = new Set<string>();
  let contractsFor50Pct = 0;
  let contractsFor80Pct = 0;
  for (const [index, entry] of ranked.entries()) {
    const raw = byContract.get(entry.contract);
    if (raw) for (const s of raw.signers) covered.add(s);
    if (totalUniqueSigners > 0) {
      if (contractsFor50Pct === 0 && covered.size * 2 >= totalUniqueSigners) contractsFor50Pct = index + 1;
      if (contractsFor80Pct === 0 && covered.size * 5 >= totalUniqueSigners * 4) contractsFor80Pct = index + 1;
    }
  }

  return {
    coverage: {
      totalUniqueSigners,
      totalContracts: ranked.length,
      contractsFor50Pct,
      contractsFor80Pct,
    },
    ranked,
  };
}

/** Deterministic summary from a recorded ledger sample. Never includes account addresses. */
export function summarizeSample(
  input: SampleInput,
  labelNames: ReadonlyMap<string, string> = new Map(),
  botRule: BotRule = DEFAULT_BOT_RULE,
): MonthlyReport {
  const sortedLedgers = [...input.ledgers].sort((a, b) => a - b);
  const automatic = classifyAutomaticSigners(input.calls, botRule);
  const withoutKaleCalls = input.calls.filter((c) => !c.isKale);
  const onlyKaleCalls = input.calls.filter((c) => c.isKale);
  const { coverage, ranked } = rankContracts(withoutKaleCalls, automatic, labelNames);

  return {
    network: input.network,
    generatedAt: input.generatedAt,
    ledgers: sortedLedgers,
    transactionsScanned: input.transactionsScanned,
    botRule,
    all: summarizeGroup(input.calls, automatic),
    withoutKale: summarizeGroup(withoutKaleCalls, automatic),
    onlyKale: summarizeGroup(onlyKaleCalls, automatic),
    signerCoverageWithoutKale: coverage,
    topContractsWithoutKale: ranked,
  };
}

const pct = (part: number, total: number): string => (total === 0 ? "0.0%" : `${((part * 100) / total).toFixed(1)}%`);

/** Formats the report as plain Markdown. Contains totals and contract rankings only (no account addresses). */
export function formatMonthlyReport(report: MonthlyReport, topLimit = 25): string {
  const lines: string[] = [
    `# What Stellar users sign (${report.generatedAt.slice(0, 10)})`,
    "",
    "Draft report. Publishes totals only; no account addresses are included.",
    "",
    "## Method and sample",
    "",
    `- Network: ${report.network}`,
    `- Sampled ledgers (${report.ledgers.length}): \`${report.ledgers.join(", ")}\``,
    `- Transactions scanned: ${report.transactionsScanned}`,
    `- Automatic-account rule: an account is grouped as automatic if it signs calls in at least ${report.botRule.minDistinctLedgers} sampled ledgers or signs at least ${report.botRule.minCalls} calls in the sample.`,
    "- Limits: sampled ledgers only; RPC gives current contract state (pre-sign mode, no `asOfLedger`); account classification is a heuristic, not proof of identity.",
    "",
    "## Summary totals",
    "",
    "| Group | Calls | Unique signers | Human signers | Automatic signers | Full | Partial | Not explained |",
    "|---|---:|---:|---:|---:|---:|---:|---:|",
  ];

  const row = (name: string, g: GroupSummary): string =>
    `| ${name} | ${g.calls} | ${g.uniqueSigners} | ${g.humanSigners} | ${g.automaticSigners} | ${g.full} (${pct(g.full, g.calls)}) | ${g.partial} (${pct(g.partial, g.calls)}) | ${g.notExplained} (${pct(g.notExplained, g.calls)}) |`;

  lines.push(
    row("All contract calls", report.all),
    row("Without KALE", report.withoutKale),
    row("Only KALE", report.onlyKale),
    "",
    "## Signer concentration (without KALE)",
    "",
    `- Unique signers: ${report.signerCoverageWithoutKale.totalUniqueSigners}`,
    `- Distinct contracts called: ${report.signerCoverageWithoutKale.totalContracts}`,
    `- Contracts covering 50% of unique signers: **${report.signerCoverageWithoutKale.contractsFor50Pct}**`,
    `- Contracts covering 80% of unique signers: **${report.signerCoverageWithoutKale.contractsFor80Pct}**`,
    "",
    "## Top contracts by unique non-automatic signers (without KALE)",
    "",
    "| Rank | Contract | Wasm hash | Label | Human signers | All signers | Calls | Explained | Top functions |",
    "|---:|---|---|---|---:|---:|---:|---:|---|",
  );

  for (const [index, item] of report.topContractsWithoutKale.slice(0, topLimit).entries()) {
    lines.push(
      `| ${index + 1} | \`${item.contract}\` | \`${item.wasmHash ? `${item.wasmHash.slice(0, 12)}…` : "n/a"}\` | ${item.labelName ?? "None"} | ${item.humanSigners} | ${item.uniqueSigners} | ${item.calls} | ${item.explainedCalls} | ${item.topFunctions.map((f) => `\`${f}\``).join(", ")} |`,
    );
  }
  lines.push("");
  return lines.join("\n");
}

/** Collects real mainnet transactions across `ledgers` from Horizon + Soroban RPC. */
async function collectLiveSample(ledgers: number[], rpcUrl: string, horizonUrl: string): Promise<SampleInput> {
  const networkPassphrase = "Public Global Stellar Network ; September 2015";
  const descriptors = new Map<string, string>();
  const kaleContracts = new Set<string>([
    "CDL74RF5BLYR2YBLCCI7F5FB6TPSCLKEJUBSD2RSVWZ4YHF3VMFAIGWA", // KALE farm
    "CBGSBKYMYO6OMGHQXXNOBRGVUDFUDVC2XLC3SXON5R2SNXILR7XCKKY3", // KaleFail tractor
    "CCISQHV7UC3NZQ5WGADCNDYCG4FRWNKPISEGPLKADC3FFYEBG7QYIPRO", // KALE batch worker
  ]);
  const labelNames = new Map<string, string>();
  for (const file of list("descriptors")) {
    const hash = file.replace(/\.json$/, "");
    descriptors.set(hash, read("descriptors", file));
    const review = JSON.parse(read("reviews", file)) as Review;
    labelNames.set(hash, review.name);
    if (KALE_NAMES.test(review.name)) {
      for (const id of review.contracts) kaleContracts.add(id);
    }
  }

  const baseResolver = createRpcResolver({ rpcUrl, networkPassphrase });
  const contractInfoCache = new Map<string, Promise<Awaited<ReturnType<typeof baseResolver.contract>>>>();
  const wasmByContract = new Map<string, string | null>();
  const tokenCache = new Map<string, Promise<Awaited<ReturnType<typeof baseResolver.token>>>>();

  const cachedContract = (id: string) => {
    let p = contractInfoCache.get(id);
    if (!p) {
      p = baseResolver.contract(id).then((info) => {
        wasmByContract.set(id, info.kind === "wasm" ? info.wasmHash : null);
        return info;
      });
      contractInfoCache.set(id, p);
    }
    return p;
  };
  const cachedToken = (id: string) => {
    let p = tokenCache.get(id);
    if (!p) {
      p = baseResolver.token(id);
      tokenCache.set(id, p);
    }
    return p;
  };

  const ctx: ReadContext = {
    networkPassphrase,
    resolver: { contract: cachedContract, token: cachedToken },
    descriptors: { find: async (hash) => descriptors.get(hash) ?? null },
  };

  const calls: SampleCall[] = [];
  let transactionsScanned = 0;

  for (const ledger of ledgers) {
    let url: string | null = `${horizonUrl}/ledgers/${ledger}/transactions?limit=200`;
    while (url) {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Horizon HTTP ${response.status} for ledger ${ledger}`);
      const page = await response.json() as {
        _embedded?: { records?: { hash: string; envelope_xdr: string; successful: boolean }[] };
        _links?: { next?: { href?: string } };
      };
      const records = page._embedded?.records ?? [];
      for (const record of records) {
        transactionsScanned++;
        if (!record.successful) continue;
        // Quick XDR check: skip non-Soroban transactions before full readTransaction.
        let hasContractCall: boolean;
        try {
          const env = xdr.TransactionEnvelope.fromXdr(record.envelope_xdr, "base64") as xdr.TransactionEnvelope;
          const ops = env.type === "envelopeTypeTxV0"
            ? env.v0.tx.operations
            : env.type === "envelopeTypeTxFeeBump"
              ? env.feeBump.tx.innerTx.v1.tx.operations
              : env.v1.tx.operations;
          hasContractCall = ops.some(
            (op) => op.body.type === "invokeHostFunction" && op.body.invokeHostFunctionOp.hostFunction.type === "hostFunctionTypeInvokeContract",
          );
        } catch {
          continue;
        }
        if (!hasContractCall) continue;

        const view = await readTransaction(record.envelope_xdr, ctx);
        for (const op of view.operations) {
          const inv = op.invocation;
          if (!inv) continue;
          const signer = op.source ?? view.source;
          const wasmHash = wasmByContract.get(inv.contract) ?? null;
          const full = inv.described
            && (inv.omitted - (inv.outsideFields ?? 0)) === 0
            && (inv.unshownItems ?? 0) === 0
            && (inv.unshownMembers ?? 0) === 0;
          const isKale = kaleContracts.has(inv.contract)
            || inv.functionName === "plant"
            || inv.functionName === "work"
            || inv.functionName === "batch_work"
            || inv.functionName === "batch_plant";
          calls.push({
            ledger,
            txHash: record.hash,
            signer,
            contract: inv.contract,
            wasmHash,
            functionName: inv.functionName,
            described: inv.described,
            full,
            reason: inv.described ? null : inv.reason,
            isKale,
          });
        }
      }
      url = records.length === 200 ? (page._links?.next?.href ?? null) : null;
    }
  }

  return {
    network: "mainnet",
    generatedAt: new Date().toISOString(),
    ledgers,
    transactionsScanned,
    calls,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      days: { type: "string", default: "7" },
      "samples-per-day": { type: "string", default: "2" },
      ledgers: { type: "string" },
      "from-sample": { type: "string" },
      "save-sample": { type: "string" },
      out: { type: "string" },
      json: { type: "boolean", default: false },
    },
  });

  const labelNames = new Map<string, string>();
  for (const file of list("reviews")) {
    const review = JSON.parse(read("reviews", file)) as Review;
    labelNames.set(review.wasm_hash, review.name);
  }

  let sample: SampleInput;
  if (values["from-sample"]) {
    sample = JSON.parse(readFileSync(resolve(values["from-sample"]), "utf8")) as SampleInput;
  } else {
    const rpcUrl = process.env["READBACK_RPC_URL"] ?? "https://mainnet.sorobanrpc.com";
    const horizonUrl = process.env["READBACK_HORIZON_URL"] ?? "https://horizon.stellar.org";
    let ledgers: number[];
    if (values.ledgers) {
      ledgers = values.ledgers.split(",").map((s) => Number(s.trim())).filter((n) => Number.isInteger(n) && n > 0);
    } else {
      const tip = await fetchLatestLedger({ rpcUrl });
      const days = Math.max(1, Number(values.days));
      const perDay = Math.max(1, Number(values["samples-per-day"]));
      const ledgersPerDay = 17_280; // ~5s per ledger
      const totalSamples = days * perDay;
      const step = Math.floor((days * ledgersPerDay) / totalSamples);
      ledgers = [];
      for (let i = totalSamples; i >= 1; i--) {
        ledgers.push(tip - 100 - i * step);
      }
    }
    sample = await collectLiveSample(ledgers, rpcUrl, horizonUrl);
    if (values["save-sample"]) {
      mkdirSync(dirname(resolve(values["save-sample"])), { recursive: true });
      writeFileSync(resolve(values["save-sample"]), `${JSON.stringify(sample, null, 2)}\n`);
    }
  }

  const report = summarizeSample(sample, labelNames);
  const output = values.json ? `${JSON.stringify(report, null, 2)}\n` : formatMonthlyReport(report);
  if (values.out) {
    mkdirSync(dirname(resolve(values.out)), { recursive: true });
    writeFileSync(resolve(values.out), output);
    console.log(`Wrote report to ${join(values.out)} (${report.all.calls} calls, ${report.ledgers.length} ledgers).`);
  } else {
    process.stdout.write(output);
  }
}
