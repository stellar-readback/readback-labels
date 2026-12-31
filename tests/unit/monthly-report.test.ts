// Tests scripts/monthly-report.ts.
import { describe, expect, it } from "vitest";
import { formatMonthlyReport, type SampleInput, summarizeSample } from "../../scripts/monthly-report.ts";

const HUMAN_A = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
const HUMAN_B = "GBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB2";
const HUMAN_C = "GCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC3";
const BOT_X = "GDAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD4";

const CONTRACT_1 = "CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD";
const CONTRACT_2 = "CAG5LRYQ5JVEUI5TEID72EYOVX44TTUJT5BQR2J6J77FH65PCCFAJDDH";
const CONTRACT_KALE = "CDL74RF5BLYR2YBLCCI7F5FB6TPSCLKEJUBSD2RSVWZ4YHF3VMFAIGWA";

const SAMPLE: SampleInput = {
  network: "mainnet",
  generatedAt: "2026-12-31T00:00:00.000Z",
  ledgers: [100, 200, 300],
  transactionsScanned: 10,
  calls: [
    // Human signers on CONTRACT_1 (labelled) and CONTRACT_2 (unlabelled)
    { ledger: 100, txHash: "a".repeat(64), signers: [HUMAN_A], contract: CONTRACT_1, wasmHash: "1".repeat(64), builtIn: false, functionName: "submit", described: true, full: true, reason: null, isKale: false },
    { ledger: 200, txHash: "b".repeat(64), signers: [HUMAN_B], contract: CONTRACT_1, wasmHash: "1".repeat(64), builtIn: false, functionName: "submit", described: true, full: false, reason: null, isKale: false },
    { ledger: 200, txHash: "c".repeat(64), signers: [HUMAN_C], contract: CONTRACT_2, wasmHash: "2".repeat(64), builtIn: false, functionName: "swap", described: false, full: false, reason: "no_descriptor", isKale: false },
    // Automatic account signing in 3 distinct sampled ledgers (hits minDistinctLedgers = 3)
    { ledger: 100, txHash: "d".repeat(64), signers: [BOT_X], contract: CONTRACT_2, wasmHash: "2".repeat(64), builtIn: false, functionName: "swap", described: false, full: false, reason: "no_descriptor", isKale: false },
    { ledger: 200, txHash: "e".repeat(64), signers: [BOT_X], contract: CONTRACT_2, wasmHash: "2".repeat(64), builtIn: false, functionName: "swap", described: false, full: false, reason: "no_descriptor", isKale: false },
    { ledger: 300, txHash: "f".repeat(64), signers: [BOT_X], contract: CONTRACT_KALE, wasmHash: "3".repeat(64), builtIn: false, functionName: "plant", described: true, full: true, reason: null, isKale: true },
  ],
};

describe("monthly-report", () => {
  it("gives byte-identical JSON and Markdown on two runs with the same ledgers", () => {
    const names = new Map([["1".repeat(64), "Blend lending pool v2"]]);
    const first = summarizeSample(SAMPLE, names);
    const second = summarizeSample(SAMPLE, names);
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
    expect(formatMonthlyReport(first)).toBe(formatMonthlyReport(second));
  });

  it("separates KALE and automatic accounts and computes 50% and 80% signer coverage", () => {
    const names = new Map([["1".repeat(64), "Blend lending pool v2"]]);
    const report = summarizeSample(SAMPLE, names);

    expect(report.all.calls).toBe(6);
    expect(report.all.uniqueSigners).toBe(4);
    expect(report.all.otherSigners).toBe(3);
    expect(report.all.automaticSigners).toBe(1);

    expect(report.withoutKale.calls).toBe(5);
    expect(report.withoutKale.full).toBe(1);
    expect(report.withoutKale.partial).toBe(1);
    expect(report.withoutKale.notExplained).toBe(3);

    expect(report.onlyKale.calls).toBe(1);
    expect(report.onlyKale.full).toBe(1);

    // CONTRACT_1 has 2 human signers (HUMAN_A, HUMAN_B) > CONTRACT_2 (1 human signer HUMAN_C + 1 bot)
    expect(report.topContractsWithoutKale[0]?.contract).toBe(CONTRACT_1);
    expect(report.topContractsWithoutKale[0]?.labelName).toBe("Blend lending pool v2");
    expect(report.signerCoverageWithoutKale.signers).toBe(3);
    expect(report.signerCoverageWithoutKale.codesFor50Pct).toBe(1);
    expect(report.signerCoverageWithoutKale.codesFor80Pct).toBe(2);
  });

  it("puts contracts with the same code in one row, and does not count a relayer as the signer", () => {
    const first = SAMPLE.calls[0];
    if (!first) throw new Error("no call");
    const other = { ...first, contract: CONTRACT_2, signers: [HUMAN_B] };
    const { topContractsWithoutKale: rows } = summarizeSample({ ...SAMPLE, calls: [first, other] });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ contracts: 2, otherSigners: 2, calls: 2 });
  });

  it("makes no conclusion from a small sample", () => {
    const text = formatMonthlyReport(summarizeSample(SAMPLE));
    expect(text).toContain("too small for a conclusion");
    expect(text).not.toContain("80%");
    expect(text).not.toMatch(/human/i);
  });

  it("never publishes any account address in the report output", () => {
    const report = summarizeSample(SAMPLE);
    const markdown = formatMonthlyReport(report);
    const json = JSON.stringify(report);
    for (const account of [HUMAN_A, HUMAN_B, HUMAN_C, BOT_X]) {
      expect(markdown).not.toContain(account);
      expect(json).not.toContain(account);
    }
    expect(markdown).not.toMatch(/\b[GM][A-Z2-7]{55}\b/);
  });
});
