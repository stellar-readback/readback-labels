// Tests scripts/export-reviewed.ts.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Review } from "../../scripts/data.ts";
import { exportReviewed } from "../../scripts/export-reviewed.ts";
import { copyRepo, jsonFiles, ROOT } from "../helpers/repo.ts";

const FIRST = jsonFiles("descriptors")[0] ?? "";
const FIRST_HASH = FIRST.replace(/\.json$/, "");

describe("export-reviewed", () => {
  it("omits all drafts from the current repository (0 reviewed)", () => {
    const feed = exportReviewed(ROOT);
    expect(feed.version).toBe(1);
    expect(feed.count).toBe(0);
    expect(Object.keys(feed.labels)).toHaveLength(0);
  });

  it("strictly refuses a draft when requested explicitly by hash", () => {
    expect(() => exportReviewed(ROOT, [FIRST_HASH])).toThrow(/Refused draft label file/);
  });

  it("refuses a reviewed file whose reviewers list is empty", () => {
    const dir = copyRepo();
    const reviewPath = join(dir, "reviews", FIRST);
    const review = JSON.parse(readFileSync(reviewPath, "utf8")) as Review;
    review.status = "reviewed";
    review.reviewers = [];
    writeFileSync(reviewPath, JSON.stringify(review, null, 2));

    expect(() => exportReviewed(dir)).toThrow(/reviewers list is empty/);
  });

  it("refuses a review that is for a different Wasm", () => {
    const dir = copyRepo();
    const reviewPath = join(dir, "reviews", FIRST);
    const review = { ...JSON.parse(readFileSync(reviewPath, "utf8")) as Review, status: "reviewed", reviewers: ["alice-reviewer"], wasm_hash: "0".repeat(64) };
    writeFileSync(reviewPath, JSON.stringify(review));
    expect(() => exportReviewed(dir)).toThrow(/different Wasm/);
  });

  it("exports a valid reviewed file and still omits remaining drafts", () => {
    const dir = copyRepo();
    const reviewPath = join(dir, "reviews", FIRST);
    const review = JSON.parse(readFileSync(reviewPath, "utf8")) as Review;
    review.status = "reviewed";
    review.reviewers = ["alice-reviewer"];
    writeFileSync(reviewPath, JSON.stringify(review, null, 2));

    const feed = exportReviewed(dir);
    expect(feed.count).toBe(1);
    expect(Object.keys(feed.labels)).toEqual([FIRST_HASH]);
    expect(feed.labels[FIRST_HASH]?.review.reviewers).toEqual(["alice-reviewer"]);

    const targeted = exportReviewed(dir, [FIRST_HASH]);
    expect(targeted.count).toBe(1);
  });
});
