// Tests for scripts/upgrades.ts (LABELS-16 / readback-labels issue #31).
import { specFromWasm, wasmHash } from "stellar-readback";
import { describe, expect, it } from "vitest";
import { fnSpec } from "../../../readback-core/tests/helpers/build.ts";
import { wasmWithSpec } from "../../../readback-core/tests/helpers/fake-ledger.ts";
import type { Review, Spec } from "../../scripts/data.ts";
import { checkUpgrades } from "../../scripts/upgrades.ts";

const CONTRACT = "CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD";

function sampleFixture(): { wasm: Uint8Array; hash: string; spec: Spec; reviews: Map<string, Review> } {
  const wasm = wasmWithSpec([fnSpec("go", [["from", "address"]])]);
  const hash = wasmHash(wasm);
  const entries = (specFromWasm(wasm) ?? []).map((e) => e.toXdr("base64"));
  const spec: Spec = { wasm_hash: hash, entries };
  const review: Review = {
    wasm_hash: hash,
    name: "Sample",
    network: "mainnet",
    contracts: [CONTRACT],
    status: "draft",
    reviewers: [],
    date: "2027-01-01",
    source: { url: null, evidence: { kind: "no_public_source", url: null, note: "test" } },
    auth_notes: {},
    no_auth_note: "test",
    notes: [],
  };
  return { wasm, hash, spec, reviews: new Map([[hash, review]]) };
}

describe("contract upgrades", () => {
  it("a contract with new code is a difference", async () => {
    const { wasm, hash, spec, reviews } = sampleFixture();
    const newHash = "ff".repeat(32);
    const report = await checkUpgrades(reviews, {
      fetchWasm: async () => wasm,
      contract: async () => ({ kind: "wasm", wasmHash: newHash, spec: null }),
      readSpec: () => spec,
    });
    expect(report.failed_requests).toBe(0);
    expect(report.differences).toEqual([
      { kind: "upgraded", contract: CONTRACT, reviewed_wasm_hash: hash, live_wasm_hash: newHash },
    ]);
  });

  it("a contract with the same code gives no difference", async () => {
    const { wasm, hash, spec, reviews } = sampleFixture();
    const report = await checkUpgrades(reviews, {
      fetchWasm: async () => wasm,
      contract: async () => ({ kind: "wasm", wasmHash: hash, spec: null }),
      readSpec: () => spec,
    });
    expect(report.failed_requests).toBe(0);
    expect(report.differences).toEqual([]);
  });

  it("a failed request is not \"no upgrades\"", async () => {
    const { wasm, spec, reviews } = sampleFixture();
    const report = await checkUpgrades(reviews, {
      fetchWasm: async () => wasm,
      contract: async () => { throw new Error("RPC timeout"); },
      readSpec: () => spec,
    });
    expect(report.failed_requests).toBe(1);
    expect(report.differences).toEqual([]);
  });

  it.todo("a difference makes the scheduled run visible");
});
