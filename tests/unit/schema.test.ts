// LABELS-20: descriptor.schema.json and readback-core's parser/structure validator must agree
import { Ajv2020 } from "ajv/dist/2020.js";
import { parseDescriptor, validateStructure } from "stellar-readback";
import { describe, expect, it } from "vitest";
import { json, jsonFiles, text } from "../helpers/repo.ts";

const ajv = new Ajv2020({ allErrors: true, allowUnionTypes: true, strictTuples: false });
const validate = ajv.compile(json("schema", "descriptor.schema.json") as object);

const HASH = "ab".repeat(32);
const doc = (overrides: Record<string, unknown> = {}): string =>
  JSON.stringify({
    version: 1,
    wasm_hashes: [HASH],
    functions: {
      go: { intent: "Send tokens", fields: [{ path: ["to"], label: "Recipient" }] },
    },
    ...overrides,
  });

const fnDoc = (fn: unknown): string => doc({ functions: { go: fn } });
const fieldDoc = (field: unknown): string => fnDoc({ intent: "Send tokens", fields: [field] });

function schemaAccepts(raw: string): boolean {
  return Boolean(validate(JSON.parse(raw) as unknown));
}

function coreAccepts(raw: string): boolean {
  const parsed = parseDescriptor(raw);
  if (!parsed.ok) return false;
  return Object.keys(validateStructure(parsed.document).invalid).length === 0;
}

describe("the JSON Schema and the parser of core", () => {
  it("both accept each label file in the repo", () => {
    const files = jsonFiles("descriptors");
    expect(files.length).toBeGreaterThan(0);
    for (const name of files) {
      const raw = text("descriptors", name);
      expect(schemaAccepts(raw), `schema rejected ${name}`).toBe(true);
      expect(coreAccepts(raw), `core rejected ${name}`).toBe(true);
    }
  });

  it("both accept valid descriptors with every format and optional keys", () => {
    const valid = doc({
      extra_top_level: "allowed by SEP",
      functions: {
        all_formats: {
          intent: "Swap tokens",
          auth: ["from"],
          fields: [
            { path: ["amount_in"], label: "Amount in", format: "amount", token: { self: true } },
            { path: ["amount_out"], label: "Amount out", format: "amount", token: { path: ["token_out"] } },
            { path: ["deadline"], label: "Deadline", format: "timestamp" },
            { path: ["lock_time"], label: "Lock time", format: "duration" },
            { path: ["fee_bps"], label: "Fee", format: "percent", decimals: 2 },
            { path: ["enabled"], label: "Enabled", format: "bool", true: "Yes", false: "No" },
            { path: ["kind"], label: "Kind", format: "enum", values: { "0": "Supply", "-1": "Withdraw" } },
            { path: ["items", 0, "receiver"], label: "Receiver" },
          ],
        },
        no_fields: { intent: "Claim rewards" },
      },
    });
    expect(schemaAccepts(valid)).toBe(true);
    expect(coreAccepts(valid)).toBe(true);
  });

  it.each<[string, string]>([
    ["missing version", JSON.stringify({ wasm_hashes: [HASH], functions: {} })],
    ["wrong version", doc({ version: 2 })],
    ["empty wasm_hashes", doc({ wasm_hashes: [] })],
    ["short wasm hash", doc({ wasm_hashes: ["abcd"] })],
    ["uppercase wasm hash", doc({ wasm_hashes: [HASH.toUpperCase()] })],
    ["functions is an array", doc({ functions: [] })],
    ["function is not an object", fnDoc("not an object")],
    ["unknown key in function", fnDoc({ intent: "Go", note: "extra" })],
    ["missing intent", fnDoc({ fields: [{ path: ["a"], label: "A" }] })],
    ["empty intent", fnDoc({ intent: "" })],
    ["non-ASCII intent", fnDoc({ intent: "Envoyer €" })],
    ["empty auth path", fnDoc({ intent: "Go", auth: [] })],
    ["non-array fields", fnDoc({ intent: "Go", fields: {} })],
    ["missing field path", fieldDoc({ label: "A" })],
    ["empty field path", fieldDoc({ path: [], label: "A" })],
    ["float in path", fieldDoc({ path: ["items", 1.5], label: "A" })],
    ["missing label", fieldDoc({ path: ["a"] })],
    ["empty label", fieldDoc({ path: ["a"], label: "" })],
    ["non-ASCII label", fieldDoc({ path: ["a"], label: "Montant €" })],
    ["unknown format", fieldDoc({ path: ["a"], label: "A", format: "currency" })],
    ["unknown key in field", fieldDoc({ path: ["a"], label: "A", extra: 1 })],
    ["token self is false", fieldDoc({ path: ["a"], label: "A", format: "amount", token: { self: false } })],
    ["token path is empty", fieldDoc({ path: ["a"], label: "A", format: "amount", token: { path: [] } })],
    ["token has both self and path", fieldDoc({ path: ["a"], label: "A", format: "amount", token: { self: true, path: ["t"] } })],
    ["non-integer decimals", fieldDoc({ path: ["a"], label: "A", format: "percent", decimals: 1.5 })],
    ["non-ASCII bool phrase", fieldDoc({ path: ["a"], label: "A", format: "bool", true: "Oui ✓", false: "Non" })],
    ["non-ASCII enum value", fieldDoc({ path: ["a"], label: "A", format: "enum", values: { "0": "A → B" } })],
    ["integer as first step of path", fieldDoc({ path: [0], label: "A" })],
    ["decimals greater than 38", fieldDoc({ path: ["a"], label: "A", format: "percent", decimals: 39 })],
    ["negative decimals", fieldDoc({ path: ["a"], label: "A", format: "percent", decimals: -1 })],
    ["amount format missing token", fieldDoc({ path: ["a"], label: "A", format: "amount" })],
    ["token key without amount format", fieldDoc({ path: ["a"], label: "A", token: { self: true } })],
    ["percent format missing decimals", fieldDoc({ path: ["a"], label: "A", format: "percent" })],
    ["bool format missing false phrase", fieldDoc({ path: ["a"], label: "A", format: "bool", true: "Yes" })],
    ["enum format with empty values", fieldDoc({ path: ["a"], label: "A", format: "enum", values: {} })],
    ["enum key with leading zero", fieldDoc({ path: ["a"], label: "A", format: "enum", values: { "01": "One" } })],
    ["path index outside signed 32-bit integer", fieldDoc({ path: ["a", 3_000_000_000], label: "A" })],
  ])("both refuse: %s", (_name, raw) => {
    expect(coreAccepts(raw), "core should refuse").toBe(false);
    expect(schemaAccepts(raw), "schema should refuse").toBe(false);
  });

  // Rules that JSON Schema cannot express (because JSON.parse collapses duplicate keys, and JSON Schema has no
  // per-property uniqueness across array items without custom keywords). Core must refuse all of these.
  const SCHEMA_CANNOT_EXPRESS: [string, string][] = [
    ["duplicate key at top level", `{"version":1,"version":1,"wasm_hashes":["${HASH}"],"functions":{}}`],
    ["duplicate key in functions", `{"version":1,"wasm_hashes":["${HASH}"],"functions":{"go":{"intent":"A"},"go":{"intent":"B"}}}`],
    ["duplicate key in a function object", `{"version":1,"wasm_hashes":["${HASH}"],"functions":{"go":{"intent":"A","intent":"B"}}}`],
    ["duplicate field path in one function", fnDoc({ intent: "Go", fields: [{ path: ["a"], label: "First" }, { path: ["a"], label: "Second" }] })],
  ];

  it.each(SCHEMA_CANNOT_EXPRESS)("rule a schema cannot express: %s", (_name, raw) => {
    expect(schemaAccepts(raw)).toBe(true);
    expect(coreAccepts(raw)).toBe(false);
  });
});
