import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** The scripts read the folder where they run. `npm run` starts them in the root of the repo. */
export const root = process.cwd();
export const read = (...path: string[]): string => readFileSync(join(root, ...path), "utf8");
export const list = (folder: string): string[] => readdirSync(join(root, folder)).filter((name) => name.endsWith(".json")).sort();

export interface Phrase { title: string; sentence?: string; more?: string }
export interface Pack {
  locale: string;
  name: string;
  reviewed: boolean;
  intents: Record<string, Phrase>;
  labels: Record<string, string>;
  reasons: Record<string, string>;
}
/** The facts that another person needs to repeat a build. Only the evidence kind `reproduced_build` has them. */
export interface Build { commit: string; rust: string; stellar_cli: string; commands: string[]; wasm_hash: string }
export interface Review {
  wasm_hash: string;
  name: string;
  network: "mainnet" | "testnet";
  contracts: string[];
  status: "draft" | "reviewed";
  reviewers: string[];
  date: string;
  source: { url: string | null; evidence: { kind: string; url: string | null; note: string; build?: Build } };
  auth_notes: Record<string, string>;
  no_auth_note: string | null;
  notes: string[];
}
export interface Spec { wasm_hash: string; entries: string[] }
export interface Token {
  contract: string;
  symbol: string;
  decimals: number;
  asset?: string;
  home_domain?: string;
  source: string;
}
export interface TokenList { network: string; tokens: Token[] }
