// LABELS-11 (PRD R27): offline replay of recorded mainnet transactions against label files
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { TransactionBuilder } from "@stellar/stellar-sdk";
import * as xdr from "@stellar/stellar-sdk/xdr";
import { Ajv2020 } from "ajv/dist/2020.js";
import {
  type AuthNodeView, type ContractInfo, type InvocationView, type PhrasePack, type ReadContext,
  readTransaction, type TokenMetadata, toSentence,
} from "stellar-readback";
import { describe, expect, it } from "vitest";
import type { Recording } from "../../scripts/recordings.ts";
import { json, jsonFiles, ROOT, text } from "../helpers/repo.ts";

const MAINNET = "Public Global Stellar Network ; September 2015";

interface SpecFile { wasm_hash: string; entries: string[] }
interface ReviewFile { wasm_hash: string; name: string; notes: string[] }

const ajv = new Ajv2020({ allErrors: true, allowUnionTypes: true, strictTuples: false });
const validateRecording = ajv.compile(json("schema", "recording.schema.json") as object);
const english = json("phrases", "en.json") as PhrasePack;

const descriptorHashes = jsonFiles("descriptors").map((name) => name.replace(/\.json$/, ""));
const recordingFiles = jsonFiles("recordings");
const recordings = recordingFiles.map((file) => ({
  file,
  data: json("recordings", file) as Recording,
}));

const specCache = new Map<string, xdr.ScSpecEntry[] | null>();
function loadSpec(wasmHash: string): xdr.ScSpecEntry[] | null {
  if (specCache.has(wasmHash)) return specCache.get(wasmHash) ?? null;
  const path = join(ROOT, "specs", `${wasmHash}.json`);
  if (!existsSync(path)) {
    specCache.set(wasmHash, null);
    return null;
  }
  const spec = JSON.parse(readFileSync(path, "utf8")) as SpecFile;
  const entries = spec.entries.map((entry) => xdr.ScSpecEntry.fromXdr(entry, "base64") as xdr.ScSpecEntry);
  specCache.set(wasmHash, entries);
  return entries;
}

function collectAuthInvocations(node: AuthNodeView, out: InvocationView[]): void {
  if (!("kind" in node.invocation)) out.push(node.invocation);
  for (const child of node.children) collectAuthInvocations(child, out);
}

async function replayTarget(rec: Recording): Promise<InvocationView | undefined> {
  const byId = new Map(rec.contracts.map((c) => [c.id, c]));
  const tokensById = new Map(rec.tokens.map((t) => [t.contract, t]));
  const ctx: ReadContext = {
    networkPassphrase: MAINNET,
    resolver: {
      contract: async (id): Promise<ContractInfo> => {
        const found = byId.get(id);
        if (!found) return { kind: "unresolved", reason: "contract_unresolved" };
        if (found.kind === "stellar_asset") return { kind: "stellar_asset", asset: found.asset };
        return { kind: "wasm", wasmHash: found.wasm_hash, spec: loadSpec(found.wasm_hash) };
      },
      token: async (id): Promise<TokenMetadata[]> => {
        const found = tokensById.get(id);
        if (!found || (found.decimals === null && found.symbol === null)) return [];
        return [{ decimals: found.decimals, symbol: found.symbol, source: "contract" }];
      },
    },
    descriptors: {
      find: async (wasmHash) => {
        const path = join(ROOT, "descriptors", `${wasmHash}.json`);
        return existsSync(path) ? readFileSync(path, "utf8") : null;
      },
    },
  };

  const originalFetch = globalThis.fetch;
  globalThis.fetch = () => Promise.reject(new Error("no network in recording tests"));
  try {
    const tx = await readTransaction(rec.envelope, ctx);
    const invocations: InvocationView[] = [];
    for (const op of tx.operations) {
      if (op.invocation) invocations.push(op.invocation);
      for (const auth of op.auth) collectAuthInvocations(auth.root, invocations);
    }
    const targetContracts = new Set(
      rec.contracts.filter((c) => c.kind === "wasm" && c.wasm_hash === rec.wasm_hash).map((c) => c.id),
    );
    return invocations.find((inv) => inv.functionName === rec.function && targetContracts.has(inv.contract));
  } finally {
    globalThis.fetch = originalFetch;
  }
}

describe("recorded transactions", () => {
  it("each file has the form of the schema", () => {
    expect(recordings.length).toBeGreaterThan(0);
    for (const { file, data } of recordings) {
      const ok = validateRecording(data);
      expect(ok, `${file}: ${JSON.stringify(validateRecording.errors)}`).toBe(true);
      expect(file, `${file} must be named <transaction_hash>.json`).toBe(`${data.transaction_hash}.json`);
      expect(descriptorHashes, `${file}: wasm_hash ${data.wasm_hash} must match a descriptor`).toContain(data.wasm_hash);
    }
  });

  it("the hash of the envelope is the transaction hash", () => {
    expect(recordings.length).toBeGreaterThan(0);
    for (const { file, data } of recordings) {
      const tx = TransactionBuilder.fromXDR(data.envelope, MAINNET);
      const computed = Buffer.from(tx.hash()).toString("hex");
      expect(computed, file).toBe(data.transaction_hash);
    }
  });

  it("each case is a described call", async () => {
    expect(recordings.length).toBeGreaterThan(0);
    for (const { file, data } of recordings) {
      const inv = await replayTarget(data);
      expect(inv, `${file}: invocation ${data.function} for ${data.wasm_hash} not found`).toBeDefined();
      if (!inv) continue;
      expect(inv.described, `${file}: ${inv.described ? "" : `${inv.reason} (${inv.reasonText})`}`).toBe(true);
    }
  });

  it("each case gives the expected English sentence with no network", async () => {
    expect(recordings.length).toBeGreaterThan(0);
    for (const { file, data } of recordings) {
      const inv = await replayTarget(data);
      if (!inv || !inv.described) throw new Error(`${file}: expected a described invocation for ${data.function}`);
      expect(toSentence(inv, english), file).toBe(data.expected.sentence);
      if (data.expected.fields !== undefined) {
        expect(inv.fields.map(({ label, value }) => ({ label, value })), file).toEqual(data.expected.fields);
      }
    }
  });

  it("8 contracts or more have a case", () => {
    const covered = new Set(recordings.map(({ data }) => data.wasm_hash).filter((hash) => descriptorHashes.includes(hash)));
    expect(covered.size).toBeGreaterThanOrEqual(8);
  });

  it("each label file with no case has a note in its review", () => {
    const covered = new Set(recordings.map(({ data }) => data.wasm_hash));
    for (const hash of descriptorHashes) {
      if (covered.has(hash)) continue;
      const review = JSON.parse(text("reviews", `${hash}.json`)) as ReviewFile;
      const hasNote = review.notes.some((note) =>
        /no\b.*transaction|transaction.*not found|no\b.*recording|no\b.*recorded|no\b.*case/i.test(note),
      );
      expect(hasNote, `reviews/${hash}.json (${review.name}) has no recording and no note explaining that no transaction was found`).toBe(true);
    }
  });
});
