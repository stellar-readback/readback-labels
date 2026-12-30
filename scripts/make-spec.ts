// Reads the Wasm of a contract from RPC and writes specs/<wasm hash>.json.
import { mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { specFromWasm } from "stellar-readback";
import { fetchWasm } from "stellar-readback/rpc";
import { root, type Spec } from "./data.ts";

const MAINNET = {
  rpcUrl: process.env["READBACK_RPC_URL"] ?? "https://mainnet.sorobanrpc.com",
  networkPassphrase: "Public Global Stellar Network ; September 2015",
};

/** Mainnet can have no Wasm for a hash, because its storage time ended. Then the script must not change the file. */
export type SpecResult = { found: true; spec: Spec } | { found: false; wasm_hash: string };

/** Fetches the Wasm for `hash` from RPC and extracts its contract spec entries. */
export async function makeSpec(hash: string): Promise<SpecResult> {
  const normalized = hash.toLowerCase();
  const code = await fetchWasm(MAINNET, normalized);
  if (!code) return { found: false, wasm_hash: normalized };
  const entries = specFromWasm(code);
  if (!entries) return { found: false, wasm_hash: normalized };
  return {
    found: true,
    spec: { wasm_hash: normalized, entries: entries.map((entry) => entry.toXdr("base64")) },
  };
}

async function main(): Promise<void> {
  const [arg, ...extra] = process.argv.slice(2);
  if (arg === undefined || extra.length > 0 || !/^[0-9a-f]{64}$/i.test(arg)) {
    console.error("Usage: node scripts/make-spec.ts <64-char hex wasmHash>");
    process.exitCode = 1;
    return;
  }
  const hash = arg.toLowerCase();
  const result = await makeSpec(hash);
  if (!result.found) {
    console.error(`No readable Wasm interface found on RPC for ${hash}.`);
    process.exitCode = 1;
    return;
  }
  const dir = join(root, "specs");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${hash}.json`), `${JSON.stringify(result.spec, null, 2)}\n`);
  console.log(`Wrote specs/${hash}.json`);
}

if (process.argv[1] !== undefined && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  await main();
}
