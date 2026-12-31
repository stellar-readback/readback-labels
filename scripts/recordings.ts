// Records a real successful mainnet transaction into recordings/<transaction hash>.json,
// and provides an offline Resolver to replay recordings with no network.
import { mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Networks, TransactionBuilder } from "@stellar/stellar-sdk";
import * as xdr from "@stellar/stellar-sdk/xdr";
import {
  type ContractInfo, type PhrasePack, readTransaction, type Resolver, type TokenMetadata, toSentence,
} from "stellar-readback";
import { createRpcResolver, findTransaction } from "stellar-readback/rpc";
import { list, read, root, type Spec } from "./data.ts";

const MAINNET = {
  rpcUrl: process.env["READBACK_RPC_URL"] ?? "https://mainnet.sorobanrpc.com",
  horizonUrl: process.env["READBACK_HORIZON_URL"] ?? "https://horizon.stellar.org",
  networkPassphrase: Networks.PUBLIC,
};

/** The state of a contract at the ledger of the transaction. */
export type RecordedContract =
  /** The interface is in `specs/<wasm_hash>.json`, if we have a label file for it. */
  | { id: string; kind: "wasm"; wasm_hash: string }
  | { id: string; kind: "stellar_asset"; asset: string };

/** What the token contract said about itself. Null means that it gave no correct value. */
export interface RecordedToken {
  contract: string;
  decimals: number | null;
  symbol: string | null;
}

/** One file: `recordings/<transaction hash>.json`. All data is public on mainnet. */
export interface Recording {
  transaction_hash: string;
  /** The label file that this case tests. */
  wasm_hash: string;
  function: string;
  /** The ledger that has the transaction. */
  ledger: number;
  /** Base64 XDR of the TransactionEnvelope. */
  envelope: string;
  contracts: RecordedContract[];
  tokens: RecordedToken[];
  expected: {
    /** The sentence in English. */
    sentence: string;
    fields?: { label: string; value: string }[];
  };
  /** How the sentence was compared with the decoded transaction arguments. */
  compared: string;
}

/** Computes the lowercase hex transaction hash of a mainnet TransactionEnvelope XDR. */
export function envelopeHash(envelope: string): string {
  const tx = TransactionBuilder.fromXDR(envelope, MAINNET.networkPassphrase);
  return Buffer.from(tx.hash()).toString("hex");
}

/** Loads all contract specs from `specs/*.json` into a map keyed by Wasm hash. */
export function loadSpecs(): Map<string, xdr.ScSpecEntry[]> {
  const specs = new Map<string, xdr.ScSpecEntry[]>();
  for (const name of list("specs")) {
    const spec = JSON.parse(read("specs", name)) as Spec;
    specs.set(
      spec.wasm_hash,
      spec.entries.map((entry) => xdr.ScSpecEntry.fromXdr(entry, "base64") as xdr.ScSpecEntry),
    );
  }
  return specs;
}

/** Builds a network-free Resolver from a recorded transaction and the repo's stored specs. */
export function offlineResolver(recording: Recording, specs: Map<string, xdr.ScSpecEntry[]>): Resolver {
  const byId = new Map(recording.contracts.map((item) => [item.id, item]));
  const tokensByContract = new Map<string, TokenMetadata[]>();
  for (const item of recording.tokens) {
    const entries = tokensByContract.get(item.contract) ?? [];
    entries.push({ decimals: item.decimals, symbol: item.symbol, source: "contract" });
    tokensByContract.set(item.contract, entries);
  }
  return {
    contract: async (id): Promise<ContractInfo> => {
      const found = byId.get(id);
      if (!found) return { kind: "unresolved", reason: "contract_unresolved" };
      if (found.kind === "stellar_asset") return { kind: "stellar_asset", asset: found.asset };
      return { kind: "wasm", wasmHash: found.wasm_hash, spec: specs.get(found.wasm_hash) ?? null };
    },
    token: async (id): Promise<TokenMetadata[]> => tokensByContract.get(id) ?? [],
  };
}

interface MainnetTx {
  ledger: number;
  successful: boolean;
  envelopeXdr: string;
}

async function fetchMainnetTransaction(hash: string): Promise<MainnetTx> {
  try {
    const rpcTx = await findTransaction(MAINNET, hash);
    if (rpcTx.status === "found") {
      return { ledger: rpcTx.ledger, successful: rpcTx.successful, envelopeXdr: rpcTx.envelopeXdr };
    }
  } catch {
    // Fall back to Horizon if the RPC server times out or errors on transaction lookup.
  }
  const response = await fetch(`${MAINNET.horizonUrl}/transactions/${hash}`);
  if (!response.ok) throw new Error(`Transaction ${hash} not found on RPC or Horizon (HTTP ${response.status}).`);
  const data = (await response.json()) as { ledger?: number; successful?: boolean; envelope_xdr?: string };
  if (typeof data.ledger !== "number" || typeof data.successful !== "boolean" || typeof data.envelope_xdr !== "string") {
    throw new Error(`Unexpected Horizon response for transaction ${hash}.`);
  }
  return { ledger: data.ledger, successful: data.successful, envelopeXdr: data.envelope_xdr };
}

/** Fetches a successful mainnet transaction, resolves all contract/token metadata, and verifies offline replay. */
export async function recordTransaction(txHash: string, compared: string): Promise<Recording> {
  const hash = txHash.toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error("Transaction hash must be 64 hex characters.");
  if (compared.trim().length === 0) throw new Error("A non-empty comparison note is required.");

  const tx = await fetchMainnetTransaction(hash);
  if (!tx.successful) throw new Error(`Transaction ${hash} did not succeed on mainnet.`);
  if (envelopeHash(tx.envelopeXdr) !== hash) throw new Error(`Envelope XDR hash does not match ${hash}.`);

  const descriptorFiles = new Set(list("descriptors").map((name) => name.replace(/\.json$/, "")));
  const descriptors = {
    find: async (wasmHash: string): Promise<string | null> =>
      (descriptorFiles.has(wasmHash) ? read("descriptors", `${wasmHash}.json`) : null),
  };
  const english = JSON.parse(read("phrases", "en.json")) as PhrasePack;

  const liveResolver = createRpcResolver(MAINNET);
  const contracts = new Map<string, RecordedContract>();
  const tokens = new Map<string, RecordedToken>();
  const contractWasmById = new Map<string, string>();

  const spyResolver: Resolver = {
    contract: async (id) => {
      const info = await liveResolver.contract(id);
      if (info.kind === "stellar_asset") {
        contracts.set(id, { id, kind: "stellar_asset", asset: info.asset });
      } else if (info.kind === "wasm") {
        contracts.set(id, { id, kind: "wasm", wasm_hash: info.wasmHash });
        contractWasmById.set(id, info.wasmHash);
      }
      return info;
    },
    token: async (id) => {
      const results = await liveResolver.token(id);
      const first = results[0];
      if (first) {
        tokens.set(id, { contract: id, decimals: first.decimals, symbol: first.symbol });
      }
      return results;
    },
  };

  const view = await readTransaction(tx.envelopeXdr, {
    networkPassphrase: MAINNET.networkPassphrase,
    resolver: spyResolver,
    descriptors,
  });

  const described = view.operations
    .map((op) => op.invocation)
    .find((inv) => {
      if (!inv || !inv.described) return false;
      const targetHash = contractWasmById.get(inv.contract);
      return targetHash !== undefined && descriptorFiles.has(targetHash);
    });

  if (!described || !described.described) {
    throw new Error(`No described call to a labelled contract found in transaction ${hash}.`);
  }

  const targetWasmHash = contractWasmById.get(described.contract);
  if (!targetWasmHash) throw new Error(`Could not determine Wasm hash for contract ${described.contract}.`);

  const sentence = toSentence(described, english);
  const fields = described.fields.map(({ label, value }) => ({ label, value }));

  const recording: Recording = {
    transaction_hash: hash,
    wasm_hash: targetWasmHash,
    function: described.functionName,
    ledger: tx.ledger,
    envelope: tx.envelopeXdr,
    contracts: [...contracts.values()].sort((a, b) => a.id.localeCompare(b.id)),
    tokens: [...tokens.values()].sort((a, b) => a.contract.localeCompare(b.contract)),
    expected: { sentence, fields },
    compared: compared.trim(),
  };

  // Verify offline replay matches expected.sentence identically with no network.
  const specs = loadSpecs();
  const offlineView = await readTransaction(recording.envelope, {
    networkPassphrase: MAINNET.networkPassphrase,
    resolver: offlineResolver(recording, specs),
    descriptors,
  });
  const offlineInv = offlineView.operations
    .map((op) => op.invocation)
    .find((inv) => inv?.described && inv.contract === described.contract && inv.functionName === described.functionName);
  if (!offlineInv?.described) {
    throw new Error(`Offline replay did not produce a described call for ${hash}.`);
  }
  const offlineSentence = toSentence(offlineInv, english);
  if (offlineSentence !== recording.expected.sentence) {
    throw new Error(`Offline replay sentence mismatch for ${hash}: "${offlineSentence}" !== "${recording.expected.sentence}".`);
  }

  return recording;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const txHash = args[0];
  const comparedIdx = args.indexOf("--compared");
  const compared = comparedIdx >= 0 ? args[comparedIdx + 1] : undefined;
  if (!txHash || !compared) {
    console.error('Usage: node scripts/recordings.ts <64-char hex txHash> --compared "<comparison note>"');
    process.exitCode = 1;
    return;
  }
  const recording = await recordTransaction(txHash, compared);
  const dir = join(root, "recordings");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${recording.transaction_hash}.json`), `${JSON.stringify(recording, null, 2)}\n`);
  console.log(`Wrote recordings/${recording.transaction_hash}.json (${recording.wasm_hash.slice(0, 10)} ${recording.function})`);
  console.log(`Sentence: ${recording.expected.sentence}`);
}

if (process.argv[1] !== undefined && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  await main();
}
