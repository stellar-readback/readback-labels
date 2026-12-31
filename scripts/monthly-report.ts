// A report from a sample of mainnet ledgers: "What Stellar users sign".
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
  /** The accounts that approve the call. If the call has no approval, the account that sends it. */
  signers: string[];
  contract: string;
  wasmHash: string | null;
  /** A Stellar asset contract. It has no Wasm and needs no label file. */
  builtIn: boolean;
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
  otherSigners: number;
  automaticSigners: number;
  otherCalls: number;
  automaticCalls: number;
  full: number;
  partial: number;
  notExplained: number;
  reasons: Record<string, number>;
}

export interface ContractRank {
  /** One contract with this code. */
  contract: string;
  /** The number of contracts with this code in the sample. */
  contracts: number;
  builtIn: boolean;
  wasmHash: string | null;
  labelName: string | null;
  calls: number;
  uniqueSigners: number;
  otherSigners: number;
  explainedCalls: number;
  topFunctions: string[];
  sampleTxHash: string;
}

export interface SignerCoverage {
  /** Signers that do not look automatic. */
  signers: number;
  codes: number;
  codesFor50Pct: number;
  codesFor80Pct: number;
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

/** Below this number, one signer more or less changes the shares too much. */
const MIN_SIGNERS = 200;
const KALE_NAMES = /kale/i;

function classifyAutomaticSigners(calls: readonly SampleCall[], rule: BotRule): Set<string> {
  const counts = new Map<string, number>();
  const ledgersBySigner = new Map<string, Set<number>>();
  for (const call of calls) {
    for (const signer of call.signers) {
      counts.set(signer, (counts.get(signer) ?? 0) + 1);
      const ledgers = ledgersBySigner.get(signer) ?? new Set<number>();
      ledgersBySigner.set(signer, ledgers.add(call.ledger));
    }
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
  const otherSigners = new Set<string>();
  const autoSigners = new Set<string>();
  let otherCalls = 0;
  let automaticCalls = 0;
  let full = 0;
  let partial = 0;
  let notExplained = 0;
  const reasons: Record<string, number> = {};

  for (const call of calls) {
    for (const signer of call.signers) {
      signers.add(signer);
      (automatic.has(signer) ? autoSigners : otherSigners).add(signer);
    }
    if (call.signers.every((signer) => automatic.has(signer))) automaticCalls++;
    else otherCalls++;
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
    otherSigners: otherSigners.size,
    automaticSigners: autoSigners.size,
    otherCalls,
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
  // One label file is for one Wasm, so contracts with the same code are one row.
  interface Row extends Omit<ContractRank, "labelName" | "uniqueSigners" | "otherSigners" | "topFunctions" | "contracts"> {
    contracts: Set<string>;
    signers: Set<string>;
    fnCounts: Map<string, number>;
  }
  const rows = new Map<string, Row>();
  for (const call of calls) {
    const key = call.builtIn ? "built-in" : (call.wasmHash ?? call.contract);
    const row = rows.get(key) ?? {
      contract: call.contract, wasmHash: call.wasmHash, builtIn: call.builtIn, calls: 0, explainedCalls: 0,
      sampleTxHash: call.txHash, contracts: new Set<string>(), signers: new Set<string>(), fnCounts: new Map<string, number>(),
    };
    rows.set(key, row);
    row.calls++;
    row.contracts.add(call.contract);
    for (const signer of call.signers) row.signers.add(signer);
    if (call.described) row.explainedCalls++;
    row.fnCounts.set(call.functionName, (row.fnCounts.get(call.functionName) ?? 0) + 1);
  }
  const others = (row: Row): string[] => [...row.signers].filter((signer) => !automatic.has(signer));
  const sorted = [...rows.values()].sort((a, b) =>
    others(b).length - others(a).length || b.signers.size - a.signers.size || b.calls - a.calls || a.contract.localeCompare(b.contract));

  const ranked = sorted.map((row): ContractRank => ({
    contract: row.contract,
    contracts: row.contracts.size,
    wasmHash: row.wasmHash,
    builtIn: row.builtIn,
    labelName: row.wasmHash ? (labelNames.get(row.wasmHash) ?? null) : null,
    calls: row.calls,
    uniqueSigners: row.signers.size,
    otherSigners: others(row).length,
    explainedCalls: row.explainedCalls,
    topFunctions: [...row.fnCounts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 4).map(([fn]) => fn),
    sampleTxHash: row.sampleTxHash,
  }));

  // In the order of the table: how many rows contain 50% and 80% of the signers that do not look automatic.
  const total = new Set(sorted.flatMap(others)).size;
  const covered = new Set<string>();
  let codesFor50Pct = 0;
  let codesFor80Pct = 0;
  for (const [index, row] of sorted.entries()) {
    for (const signer of others(row)) covered.add(signer);
    if (codesFor50Pct === 0 && total > 0 && covered.size * 2 >= total) codesFor50Pct = index + 1;
    if (codesFor80Pct === 0 && total > 0 && covered.size * 5 >= total * 4) codesFor80Pct = index + 1;
  }
  return { coverage: { signers: total, codes: ranked.length, codesFor50Pct, codesFor80Pct }, ranked };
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
    "Draft. It has totals only, and no account address.",
    "",
    "## Method",
    "",
    `- Network: ${report.network}. ${report.ledgers.length} ledgers, from ${report.ledgers[0]} to ${report.ledgers.at(-1)}. The list is at the end.`,
    `- ${report.transactionsScanned} transactions. Only successful contract calls are counted.`,
    "- A signer is an account that approves the call. If the call has no approval, it is the account that sends the call.",
    `- "Automatic": the account signs calls in ${report.botRule.minDistinctLedgers} or more of these ledgers, or ${report.botRule.minCalls} or more calls. "Other": all other accounts. An account in "Other" can still be a machine.`,
    "- The result uses the contract code of today, not of the time of the call.",
    "",
    "## Calls",
    "",
    "| Group | Calls | Signers | Other | Automatic | Explained | In part | Not explained |",
    "|---|---:|---:|---:|---:|---:|---:|---:|",
  ];

  const row = (name: string, g: GroupSummary): string =>
    `| ${name} | ${g.calls} | ${g.uniqueSigners} | ${g.otherSigners} | ${g.automaticSigners} | ${g.full} (${pct(g.full, g.calls)}) | ${g.partial} (${pct(g.partial, g.calls)}) | ${g.notExplained} (${pct(g.notExplained, g.calls)}) |`;
  const { signers, codes, codesFor50Pct, codesFor80Pct } = report.signerCoverageWithoutKale;

  lines.push(
    row("All", report.all),
    row("Without KALE", report.withoutKale),
    row("Only KALE", report.onlyKale),
    "",
    `Reasons without KALE: ${Object.entries(report.withoutKale.reasons).map(([reason, count]) => `\`${reason}\` ${count}`).join(", ") || "none"}.`,
    "",
    "## How many label files are necessary (without KALE)",
    "",
    `- ${signers} signers in "Other" use ${codes} different contract codes.`,
    ...(signers < MIN_SIGNERS
      ? [`- This is fewer than ${MIN_SIGNERS} signers, so the sample is too small for a conclusion.`]
      : [
        `- ${codesFor50Pct} codes contain 50% of these signers, and ${codesFor80Pct} codes contain 80%.`,
        "- This is true for this sample only. The accounts of other weeks can use other contracts.",
      ]),
    "",
    `## The codes with the most signers (without KALE)`,
    "",
    "| # | One contract | Contracts | Wasm | Label | Other signers | All signers | Calls | Explained | Functions |",
    "|---:|---|---:|---|---|---:|---:|---:|---:|---|",
  );

  for (const [index, item] of report.topContractsWithoutKale.slice(0, topLimit).entries()) {
    const label = item.builtIn ? "Not necessary (Stellar asset)" : (item.labelName ?? "None");
    lines.push(
      `| ${index + 1} | \`${item.contract}\` | ${item.contracts} | ${item.wasmHash ? `\`${item.wasmHash.slice(0, 12)}…\`` : "-"} | ${label} | ${item.otherSigners} | ${item.uniqueSigners} | ${item.calls} | ${item.explainedCalls} | ${item.topFunctions.map((f) => `\`${f}\``).join(", ")} |`,
    );
  }
  lines.push("", "## Ledgers", "", report.ledgers.join(", "));
  lines.push("");
  return lines.join("\n");
}

async function withRetry<T>(request: () => Promise<T>, tries = 4): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await request();
    } catch (error) {
      if (attempt === tries) throw error;
      await new Promise((done) => setTimeout(done, 500 * 2 ** attempt));
    }
  }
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
  // The resolver gives a network failure as a result, not as an error. Without this, a failure looks like a missing label.
  const readContract = async (id: string) => {
    const info = await baseResolver.contract(id);
    if (info.kind === "unresolved" && info.reason === "contract_source_failed") throw new Error(`The network did not give the code of ${id}`);
    return info;
  };
  const contractInfoCache = new Map<string, Promise<Awaited<ReturnType<typeof baseResolver.contract>>>>();
  const wasmByContract = new Map<string, string | null>();
  const builtIn = new Set<string>();
  const tokenCache = new Map<string, Promise<Awaited<ReturnType<typeof baseResolver.token>>>>();

  const cachedContract = (id: string) => {
    let p = contractInfoCache.get(id);
    if (!p) {
      p = withRetry(() => readContract(id), 7).then((info) => {
        wasmByContract.set(id, info.kind === "wasm" ? info.wasmHash : null);
        if (info.kind === "stellar_asset") builtIn.add(id);
        return info;
      });
      contractInfoCache.set(id, p);
    }
    return p;
  };
  const cachedToken = (id: string) => {
    let p = tokenCache.get(id);
    if (!p) {
      p = withRetry(() => baseResolver.token(id));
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

  const readLedger = async (ledger: number): Promise<void> => {
    let url: string | null = `${horizonUrl}/ledgers/${ledger}/transactions?limit=200`;
    while (url) {
      const address: string = url;
      const page = await withRetry(async () => {
        const response = await fetch(address, { signal: AbortSignal.timeout(20_000) });
        if (!response.ok) throw new Error(`Horizon HTTP ${response.status} for ledger ${ledger}`);
        return response.json();
      }) as {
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
          const approvers = op.auth.flatMap((entry) => (entry.authorizer === null ? [] : [entry.authorizer]));
          const signers = approvers.length > 0 ? [...new Set(approvers)] : [op.source ?? view.source];
          const wasmHash = wasmByContract.get(inv.contract) ?? null;
          const full = inv.described
            && (inv.omitted - (inv.outsideFields ?? 0)) === 0
            && (inv.unshownItems ?? 0) === 0
            && (inv.unshownMembers ?? 0) === 0;
          const isKale = kaleContracts.has(inv.contract);
          calls.push({
            ledger,
            txHash: record.hash,
            signers,
            contract: inv.contract,
            wasmHash,
            builtIn: builtIn.has(inv.contract),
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
  };
  // A small number of workers, so that the public servers do not refuse the requests.
  const queue = [...ledgers];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let ledger = queue.shift(); ledger !== undefined; ledger = queue.shift()) await readLedger(ledger);
  }));
  calls.sort((a, b) => a.ledger - b.ledger || a.txHash.localeCompare(b.txHash));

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
      "samples-per-day": { type: "string", default: "40" },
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
    // The sample has account addresses. Do not commit it.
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
