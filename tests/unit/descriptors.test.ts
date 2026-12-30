// PRD R24, R25, S1, S11: descriptors, reviews and tokens
import { existsSync } from "node:fs";
import { join } from "node:path";
import { StrKey } from "@stellar/stellar-sdk";
import { parseDescriptor } from "stellar-readback";
import { describe, expect, it } from "vitest";
import { json, jsonFiles, ROOT, text } from "../helpers/repo.ts";

type Json = Record<string, unknown>;
const files = jsonFiles("descriptors");
const FORBIDDEN = /\bsafe(ly)?\b|\btrusted\b|\bverified contract\b/i;

it("has one descriptor or more", () => {
  expect(files.length).toBeGreaterThan(0);
});

describe.each(files)("descriptors/%s", (name) => {
  const hash = name.replace(/\.json$/, "");

  it("is a correct SEP document for the hash in its name", () => {
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    const result = parseDescriptor(text("descriptors", name));
    if (!result.ok) throw new Error(JSON.stringify(result.errors));
    expect(result.document.wasm_hashes).toContain(hash);
  });

  it("has a review file", () => {
    expect(existsSync(join(ROOT, "reviews", name))).toBe(true);
  });

  it("does not say safe, trusted or verified contract", () => {
    expect(text("descriptors", name)).not.toMatch(FORBIDDEN);
  });

  it("sets auth only if the review links the source (PRD R24, S11)", () => {
    const { functions } = json("descriptors", name) as { functions: Record<string, Json> };
    const withAuth = Object.keys(functions).filter((fn) => Object.hasOwn(functions[fn] ?? {}, "auth"));
    if (withAuth.length === 0) return;
    const review = text("reviews", name);
    expect(review).toMatch(/"https:\/\/[^"]+"/);
    for (const fn of withAuth) expect(review, `the review must have a note for auth of ${fn}`).toContain(fn);
  });
});

describe.each(jsonFiles("reviews"))("reviews/%s", (name) => {
  const review = json("reviews", name) as Json;

  it("belongs to a descriptor", () => {
    expect(files).toContain(name);
  });

  it("has a permitted status, and only a person can set reviewed", () => {
    expect(["draft", "reviewed"]).toContain(review["status"]);
    const reviewers = review["reviewers"];
    expect(Array.isArray(reviewers)).toBe(true);
    if (review["status"] === "reviewed") expect((reviewers as unknown[]).length).toBeGreaterThan(0);
  });
});

describe("tokens.json", () => {
  const data = json("tokens.json") as Json | Json[];
  const list = (Array.isArray(data) ? data : Object.values(data).find(Array.isArray)) as Json[] | undefined;

  it("is a list of tokens", () => {
    expect(list?.length).toBeGreaterThan(0);
  });

  it("gives a contract, a scale, a printable symbol and a source for each token", () => {
    for (const token of list ?? []) {
      expect(StrKey.isValidContract(String(token["contract"]))).toBe(true);
      expect(Number.isInteger(token["decimals"]) && Number(token["decimals"]) >= 0 && Number(token["decimals"]) <= 38).toBe(true);
      expect(token["symbol"]).toMatch(/^[\x20-\x7e]{1,32}$/);
      expect(token["source"]).toMatch(/^https:\/\//);
    }
    expect(new Set((list ?? []).map((token) => token["contract"])).size).toBe(list?.length);
  });
});
