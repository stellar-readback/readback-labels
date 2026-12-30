// LABELS-22: scripts/make-spec.ts creates specs/<wasm hash>.json from Wasm on RPC (offline test with local fake RPC)
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import * as xdr from "@stellar/stellar-sdk/xdr";
import { describe, expect, it, onTestFinished } from "vitest";
import { copyRepo, json, jsonFiles, text } from "../helpers/repo.ts";

function wasmWithSpec(entries: xdr.ScSpecEntry[]): Uint8Array {
  const leb = (n: number): number[] => (n < 128 ? [n] : [(n & 127) | 128, ...leb(n >>> 7)]);
  const name = new TextEncoder().encode("contractspecv0");
  const payload = entries.flatMap((entry) => [...entry.toXdr()]);
  const section = [0, ...leb(1 + name.length + payload.length), name.length, ...name, ...payload];
  return new Uint8Array([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0, ...section]);
}

async function fakeRpc(wasms: Record<string, Uint8Array>): Promise<string> {
  const entries = new Map<string, string>();
  for (const [hash, wasm] of Object.entries(wasms)) {
    const key = xdr.LedgerKey.contractCode(new xdr.LedgerKeyContractCode({ hash: xdr.Hash.fromXdr(hash, "hex") as xdr.Hash })).toXdr("base64");
    const data = xdr.LedgerEntryData.fromJson({
      contract_code: { ext: "v0", hash, code: Buffer.from(wasm).toString("hex") },
    }).toXdr("base64");
    entries.set(key, data);
  }
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk: Buffer) => { body += chunk.toString(); });
    req.on("end", () => {
      const { id, method, params } = JSON.parse(body) as { id: unknown; method: string; params?: { keys?: string[] } };
      res.setHeader("Content-Type", "application/json");
      if (method === "getLedgerEntries") {
        const found = (params?.keys ?? []).flatMap((key) => {
          const data = entries.get(key);
          return data ? [{ key, xdr: data, lastModifiedLedgerSeq: 50 }] : [];
        });
        res.end(JSON.stringify({ jsonrpc: "2.0", id, result: { entries: found, latestLedger: 1000 } }));
        return;
      }
      res.end(JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32601, message: `unknown method ${method}` } }));
    });
  });
  await new Promise<void>((resolve) => { server.listen(0, "127.0.0.1", resolve); });
  onTestFinished(() => new Promise<void>((resolve) => { server.closeAllConnections(); server.close(() => { resolve(); }); }));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

function runMakeSpec(cwd: string, rpcUrl: string, args: string[]): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["scripts/make-spec.ts", ...args], {
      cwd,
      env: { ...process.env, READBACK_RPC_URL: rpcUrl },
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 25_000,
    });
    let output = "";
    child.stdout.on("data", (chunk: Buffer) => { output += chunk.toString(); });
    child.stderr.on("data", (chunk: Buffer) => { output += chunk.toString(); });
    child.on("error", reject);
    child.on("close", (code) => { resolve({ code, output }); });
  });
}

describe("a spec file", () => {
  it("the script makes the same content as a file in the repo from the same Wasm", async () => {
    const first = jsonFiles("specs")[0] ?? "";
    const existing = json("specs", first) as { wasm_hash: string; entries: string[] };
    const decoded = existing.entries.map((entry) => xdr.ScSpecEntry.fromXdr(entry, "base64") as xdr.ScSpecEntry);
    const wasm = wasmWithSpec(decoded);
    const hash = createHash("sha256").update(wasm).digest("hex");

    const url = await fakeRpc({ [hash]: wasm });
    const cwd = copyRepo();
    const result = await runMakeSpec(cwd, url, [hash]);
    expect(result.code).toBe(0);

    const outPath = join(cwd, "specs", `${hash}.json`);
    expect(existsSync(outPath)).toBe(true);
    expect(readFileSync(outPath, "utf8")).toBe(`${JSON.stringify({ wasm_hash: hash, entries: existing.entries }, null, 2)}\n`);
  });

  it("a Wasm that mainnet does not have changes no file", async () => {
    const first = jsonFiles("specs")[0] ?? "";
    const existingHash = first.replace(/\.json$/, "");
    const before = text("specs", first);
    const missingHash = "ff".repeat(32);

    const url = await fakeRpc({});
    const cwd = copyRepo();

    await runMakeSpec(cwd, url, [existingHash]);
    expect(readFileSync(join(cwd, "specs", first), "utf8")).toBe(before);

    await runMakeSpec(cwd, url, [missingHash]);
    expect(existsSync(join(cwd, "specs", `${missingHash}.json`))).toBe(false);
  });
});
