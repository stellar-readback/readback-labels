// Checks whether mainnet contracts in reviews/ still match their stored Wasm hashes and interfaces.
import { specFromWasm, wasmHash } from "stellar-readback";
import type { ContractInfo } from "stellar-readback";
import type { Review, Spec } from "./data.ts";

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
 */
export interface UpgradeReport {
  differences: Difference[];
  failed_requests: number;
}

export interface UpgradeSources {
  fetchWasm: (hash: string) => Promise<Uint8Array | null>;
  contract: (id: string) => Promise<ContractInfo>;
  readSpec: (hash: string) => Spec;
}

/**
 * Compares each review file's stored Wasm hash, interface, and contract IDs against live network state.
 * Failed network requests are counted in `failed_requests` and never reported as "no upgrade".
 */
export async function checkUpgrades(
  reviews: ReadonlyMap<string, Review>,
  sources: UpgradeSources,
): Promise<UpgradeReport> {
  const differences: Difference[] = [];
  let failed_requests = 0;

  for (const [hash, review] of reviews) {
    let code: Uint8Array | null;
    try {
      code = await sources.fetchWasm(hash);
    } catch {
      failed_requests++;
      continue;
    }
    if (!code) {
      differences.push({ kind: "wasm_not_found", reviewed_wasm_hash: hash });
      continue;
    }
    const stored = sources.readSpec(hash);
    const live = specFromWasm(code)?.map((entry) => entry.toXdr("base64"));
    if (wasmHash(code) !== hash || JSON.stringify(live) !== JSON.stringify(stored.entries)) {
      differences.push({ kind: "interface_changed", reviewed_wasm_hash: hash });
    }
    for (const id of review.contracts) {
      let info: ContractInfo;
      try {
        info = await sources.contract(id);
      } catch {
        failed_requests++;
        continue;
      }
      if (info.kind === "wasm" && info.wasmHash === hash) continue;
      if (info.kind === "wasm") {
        differences.push({ kind: "upgraded", contract: id, reviewed_wasm_hash: hash, live_wasm_hash: info.wasmHash });
      } else {
        differences.push({ kind: "contract_not_found", contract: id, reviewed_wasm_hash: hash });
      }
    }
  }

  return { differences, failed_requests };
}
