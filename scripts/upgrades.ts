// Scaffold for LABELS-16. Not connected. No behaviour yet.
// Task: https://github.com/stellar-readback/readback-labels/blob/main/ROADMAP.md#m3-reviews-quality-and-browsers
// What belongs here: the comparison of the contracts in the reviews with mainnet, for a run on a schedule.
// Refactor first: `scripts/check.ts` does this now with `--online`, but it runs when it is imported. Move that part to this file, and let `check.ts` import it.
// There is no workflow file yet, because GitHub would start it.

/** One difference between a review file and mainnet. */
export type Difference =
  /** The contract has new code. The labels are not used for it, so its calls are raw. */
  | { kind: "upgraded"; contract: string; reviewed_wasm_hash: string; live_wasm_hash: string }
  | { kind: "contract_not_found"; contract: string; reviewed_wasm_hash: string }
  | { kind: "wasm_not_found"; reviewed_wasm_hash: string }
  | { kind: "interface_changed"; reviewed_wasm_hash: string };

/**
 * A failed request is not a difference. The run must show it separately, or a problem with the server looks
 * like "no upgrades".
 *
 * Open question: does a difference make the run fail, or does it open an issue? An issue needs write permission.
 */
export interface UpgradeReport {
  differences: Difference[];
  failed_requests: number;
}
