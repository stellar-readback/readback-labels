// The bundle of this repo in readback-core: each label file must describe a call to its own contract (PRD R3, R16, R25)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as xdr from "@stellar/stellar-sdk/xdr";
import { type PhrasePack, readInvocation, toSentence, validateDescriptor, parseDescriptor } from "stellar-readback";
import { afterAll, describe, expect, it } from "vitest";
import { copyRepo, jsonFiles, run } from "../helpers/repo.ts";
import { sampleArgs } from "../helpers/sample.ts";

interface Bundle { labels: Record<string, { descriptor: { functions: Record<string, { intent: string; fields?: { label: string }[] }> }; review: { contracts: string[] }; spec: string[] }>; phrases: Record<string, PhrasePack> }
const root = copyRepo(afterAll);
const made = run("bundle", root);
if (made.code !== 0) throw new Error(made.output);
const bundle = JSON.parse(readFileSync(join(root, "dist", "bundle.json"), "utf8")) as Bundle;

const FILES = jsonFiles("descriptors").map((name) => name.replace(".json", ""));

describe.each(FILES)("%s", (hash) => {
  const file = () => {
    const found = bundle.labels[hash];
    if (!found) throw new Error("the bundle does not have this file");
    return { ...found, entries: found.spec.map((entry) => xdr.ScSpecEntry.fromXdr(entry, "base64") as xdr.ScSpecEntry) };
  };

  it("core accepts each function", () => {
    const { descriptor, entries } = file();
    const parsed = parseDescriptor(JSON.stringify(descriptor));
    if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
    const { valid, invalid } = validateDescriptor(parsed.document, entries);
    expect(invalid).toEqual({});
    expect([...valid].sort()).toEqual(Object.keys(descriptor.functions).sort());
  });

  it("core describes a call of each function in each language", async () => {
    const { descriptor, review, entries } = file();
    const contract = review.contracts[0] ?? "";
    for (const [functionName, rule] of Object.entries(descriptor.functions)) {
      const view = await readInvocation({ contract, functionName, args: sampleArgs(entries, functionName) }, {
        networkPassphrase: "Public Global Stellar Network ; September 2015",
        resolver: {
          contract: async () => ({ kind: "wasm", wasmHash: hash, spec: entries }),
          token: async () => [{ decimals: 7, symbol: "TEST", source: "curated" }],
        },
        descriptors: { find: async (wanted) => (wanted === hash ? JSON.stringify(descriptor) : null) },
      });
      if (!view.described) throw new Error(`${functionName}: ${view.reason}`);
      expect(view.intent).toBe(rule.intent);
      const labels = (rule.fields ?? []).map(({ label }) => label);
      for (const { label } of view.fields) expect(labels).toContain(label);
      for (const pack of Object.values(bundle.phrases)) {
        const sentence = toSentence(view, pack);
        expect(sentence.trim()).not.toBe("");
        expect(sentence).not.toMatch(/[{}]|undefined|null/);
      }
    }
  });
});

describe("LABELS-2: lending pool borrow and supply give different sentences", () => {
  const BLEND_HASH = "a41fc53d6753b6c04eb15b021c55052366a4c8e0e21bc72700f461264ec1350e";

  it("Blend lending pool v2 produces distinct sentences for Supply and Borrow in en, es, fr", async () => {
    const found = bundle.labels[BLEND_HASH];
    if (!found) throw new Error("Blend lending pool v2 is missing from the bundle");
    const entries = found.spec.map((entry) => xdr.ScSpecEntry.fromXdr(entry, "base64") as xdr.ScSpecEntry);
    const contract = found.review.contracts[0] ?? "";
    const account = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
    const makeCall = (requestType: number) => {
      const request = xdr.ScVal.fromJson({
        map: [
          { key: { symbol: "address" }, val: { address: contract } },
          { key: { symbol: "amount" }, val: { i128: "100000000" } },
          { key: { symbol: "request_type" }, val: { u32: requestType } },
        ],
      }) as xdr.ScVal;
      const args = [
        xdr.ScVal.fromJson({ address: account }) as xdr.ScVal,
        xdr.ScVal.fromJson({ address: account }) as xdr.ScVal,
        xdr.ScVal.fromJson({ address: account }) as xdr.ScVal,
        xdr.ScVal.scvVec([request]),
      ];
      return readInvocation({ contract, functionName: "submit", args }, {
        networkPassphrase: "Public Global Stellar Network ; September 2015",
        resolver: {
          contract: async () => ({ kind: "wasm", wasmHash: BLEND_HASH, spec: entries }),
          token: async () => [{ decimals: 7, symbol: "USDC", source: "curated" }],
        },
        descriptors: { find: async (wanted) => (wanted === BLEND_HASH ? JSON.stringify(found.descriptor) : null) },
      });
    };

    const supply = await makeCall(0);
    const borrow = await makeCall(4);
    if (!supply.described || !borrow.described) throw new Error("expected described calls");
    for (const locale of ["en", "es", "fr"] as const) {
      const pack = bundle.phrases[locale];
      if (!pack) throw new Error(`missing pack ${locale}`);
      const supplyText = toSentence(supply, pack);
      const borrowText = toSentence(borrow, pack);
      expect(supplyText, locale).not.toBe(borrowText);
      expect(supplyText, locale).toContain("10 USDC");
      expect(borrowText, locale).toContain("10 USDC");
    }
  });
});
