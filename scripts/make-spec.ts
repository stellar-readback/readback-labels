// Scaffold for LABELS-22. Not connected. No behaviour yet.
// Task: https://github.com/stellar-readback/readback-labels/blob/main/ROADMAP.md#m5-later
// What belongs here: the script that makes `specs/<wasm hash>.json` from the Wasm on mainnet.
// It uses `fetchWasm` and `specFromWasm` of core, and the type `Spec` in `scripts/data.ts`.

import type { Spec } from "./data.ts";

/** Mainnet can have no Wasm for a hash, because its storage time ended. Then the script must not change the file. */
export type SpecResult = { found: true; spec: Spec } | { found: false; wasm_hash: string };

/** Planned function. */
export type MakeSpec = (wasmHash: string) => Promise<SpecResult>;
