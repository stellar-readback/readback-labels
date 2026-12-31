// Exports only label files that a person reviewed. It refuses drafts.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import * as xdr from "@stellar/stellar-sdk/xdr";
import { parseDescriptor, validateDescriptor } from "stellar-readback";
import type { Review, Spec } from "./data.ts";

export interface ReviewedEntry {
  wasm_hash: string;
  descriptor: object;
  review: Review;
  spec: string[];
}

export interface ReviewedFeed {
  version: 1;
  count: number;
  labels: Record<string, ReviewedEntry>;
}

/**
 * Collects reviewed label files from `repoRoot`.
 * - When `requestedHashes` is provided, throws if any requested file is a draft, missing, or invalid.
 * - When omitted, skips drafts and includes only valid `status === "reviewed"` entries with reviewers.
 */
export function exportReviewed(repoRoot: string, requestedHashes?: readonly string[]): ReviewedFeed {
  const descriptorsDir = join(repoRoot, "descriptors");
  const allHashes = readdirSync(descriptorsDir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.replace(/\.json$/, ""))
    .sort();

  const targets = requestedHashes ? [...requestedHashes] : allHashes;
  const labels: Record<string, ReviewedEntry> = {};

  for (const hash of targets) {
    const descriptorPath = join(repoRoot, "descriptors", `${hash}.json`);
    const reviewPath = join(repoRoot, "reviews", `${hash}.json`);
    const specPath = join(repoRoot, "specs", `${hash}.json`);

    let descriptorText: string;
    let review: Review;
    let spec: Spec;
    try {
      descriptorText = readFileSync(descriptorPath, "utf8");
      review = JSON.parse(readFileSync(reviewPath, "utf8")) as Review;
      spec = JSON.parse(readFileSync(specPath, "utf8")) as Spec;
    } catch {
      throw new Error(`Missing descriptor, review, or spec file for ${hash}.`);
    }

    if (review.status !== "reviewed") {
      if (requestedHashes !== undefined) {
        throw new Error(`Refused draft label file ${hash}: status is "${review.status}", not "reviewed".`);
      }
      continue;
    }
    if (!Array.isArray(review.reviewers) || review.reviewers.length === 0) {
      throw new Error(`Refused label file ${hash}: status is "reviewed" but reviewers list is empty.`);
    }

    const parsed = parseDescriptor(descriptorText);
    if (!parsed.ok) {
      throw new Error(`Refused invalid descriptor ${hash}: ${parsed.errors[0]?.message ?? "parse error"}`);
    }
    if (review.wasm_hash !== hash || !parsed.document.wasm_hashes.includes(hash)) {
      throw new Error(`Refused ${hash}: the review or the descriptor is for a different Wasm.`);
    }
    const entries = spec.entries.map((e) => xdr.ScSpecEntry.fromXdr(e, "base64") as xdr.ScSpecEntry);
    const validated = validateDescriptor(parsed.document, entries);
    const badFn = Object.keys(validated.invalid)[0];
    if (badFn !== undefined) {
      throw new Error(`Refused descriptor ${hash}: function "${badFn}" does not match spec.`);
    }

    labels[hash] = {
      wasm_hash: hash,
      descriptor: parsed.document,
      review,
      spec: spec.entries,
    };
  }

  return {
    version: 1,
    count: Object.keys(labels).length,
    labels,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      out: { type: "string" },
      hashes: { type: "string" },
      root: { type: "string" },
    },
  });
  const requested = values.hashes ? values.hashes.split(",").map((h) => h.trim()).filter(Boolean) : undefined;
  const feed = exportReviewed(resolve(values.root ?? process.cwd()), requested);
  const text = `${JSON.stringify(feed, null, 2)}\n`;
  if (values.out) {
    mkdirSync(dirname(resolve(values.out)), { recursive: true });
    writeFileSync(resolve(values.out), text);
    console.log(`Exported ${feed.count} reviewed label file(s) to ${values.out}.`);
  } else {
    process.stdout.write(text);
  }
}
