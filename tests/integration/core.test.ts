// The bundle of this repo in readback-core: each label file must describe a call to its own contract (PRD R3, R16, R25)
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as xdr from "@stellar/stellar-sdk/xdr";
import { type PhrasePack, readAuthPreimage, readInvocation, toSentence, validateDescriptor, parseDescriptor } from "stellar-readback";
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

describe("LABELS-6: a permission of the KALE farm", () => {
  const KALE_HASH = "db2c14290d4964e3805f2527dd132939ba5fb3fccac56b30bfab8fd091011627";
  const PASSPHRASE = "Public Global Stellar Network ; September 2015";
  const FARM = "CDL74RF5BLYR2YBLCCI7F5FB6TPSCLKEJUBSD2RSVWZ4YHF3VMFAIGWA";
  const TOKEN = "CB23WRDQWGSP6YPMY4UV5C4OW5CBTXKYN3XEATG7KJEZCXMJBYEHOUOV";
  const FARMER = "GA67XL6BKALWWXL6HKA2Q63C5IUJ4E4NQVMJ5NGMSVXQ2BBSCI3OQJ3U";
  const OTHER = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";

  const permission = async (signer: string, functionName: string, args: object[]) => {
    const found = bundle.labels[KALE_HASH];
    if (!found) throw new Error("the KALE farm is missing from the bundle");
    const spec = found.spec.map((entry) => xdr.ScSpecEntry.fromXdr(entry, "base64") as xdr.ScSpecEntry);
    const call = (contract: string, name: string, values: object[], children: object[]) => ({
      function: { contract_fn: { contract_address: contract, function_name: name, args: values } }, sub_invocations: children,
    });
    const preimage = xdr.HashIdPreimage.fromJson({
      soroban_authorization_with_address: {
        network_id: createHash("sha256").update(PASSPHRASE).digest("hex"), nonce: "8913952744489202997", signature_expiration_ledger: 65551358,
        address: signer, invocation: call(FARM, functionName, args, [call(TOKEN, "burn", [{ address: FARMER }, { i128: "6408734" }], [])]),
      },
    } as never);
    return readAuthPreimage(preimage.toXdr("base64"), {
      networkPassphrase: PASSPHRASE,
      resolver: {
        contract: async (id) => (id === FARM ? { kind: "wasm", wasmHash: KALE_HASH, spec } : { kind: "unresolved", reason: "no_descriptor" }),
        token: async () => [],
      },
      descriptors: { find: async (wanted) => (wanted === KALE_HASH ? JSON.stringify(found.descriptor) : null) },
    });
  };

  // The values of plant are from a real mainnet permission.
  it("plant has labels when the farmer signs", async () => {
    const { root: { invocation: call } } = await permission(FARMER, "plant", [{ address: FARMER }, { i128: "6408734" }]);
    if (!("intent" in call)) throw new Error("the call is raw");
    expect(call.intent).toBe("Stake tokens in a farm");
    expect(call.fields.map(({ label }) => label)).toEqual(["Stake (raw units)", "Farmer"]);
  });

  it("plant is raw when a different account signs", async () => {
    const { root: { invocation: call } } = await permission(OTHER, "plant", [{ address: FARMER }, { i128: "6408734" }]);
    expect(call).toMatchObject({ described: false });
  });

  it("harvest is raw, because the farm does not ask the farmer", async () => {
    const { root: { invocation: call } } = await permission(FARMER, "harvest", [{ address: FARMER }, { u32: 1 }]);
    expect(call).toMatchObject({ described: false, reason: "no_auth_path" });
  });
});
