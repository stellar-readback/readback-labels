// PRD R24, R25, S11: `npm run check` finds each type of error, and `npm run bundle` makes one file
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { copyRepo, json, jsonFiles, ROOT, run } from "../helpers/repo.ts";

const FIRST = jsonFiles("descriptors")[0] ?? "";
type Json = Record<string, unknown>;

function edit(file: string, change: (value: Json) => void): (root: string) => void {
  return (root) => {
    const value = JSON.parse(readFileSync(join(root, file), "utf8")) as Json;
    change(value);
    writeFileSync(join(root, file), JSON.stringify(value, null, 2));
  };
}
const firstFunction = (value: Json): Json => Object.values(value["functions"] as Record<string, Json>)[0] as Json;

it("the online check fails when the RPC server does not answer", () => {
  const result = spawnSync(process.execPath, ["scripts/check.ts", "--online"], {
    cwd: ROOT, encoding: "utf8", timeout: 25_000, env: { ...process.env, READBACK_RPC_URL: "http://127.0.0.1:1" },
  });
  expect(result.status).toBe(1);
  expect(result.stderr).toMatch(/requests to the RPC server failed/);
  expect(result.stdout).not.toMatch(/are correct/);
});

it("the repo passes its own check", () => {
  expect(run("check", copyRepo())).toMatchObject({ code: 0 });
});

describe("the check fails for", () => {
  it.each<[string, (root: string) => void]>([
    ["a duplicate key in a descriptor", (root) => {
      const file = join(root, "descriptors", FIRST);
      writeFileSync(file, readFileSync(file, "utf8").replace("{", '{"version":1,'));
    }],
    ["an unknown key in a function", edit(`descriptors/${FIRST}`, (value) => { firstFunction(value)["note"] = "x"; })],
    ["an input that the contract does not have", edit(`descriptors/${FIRST}`, (value) => {
      firstFunction(value)["fields"] = [{ path: ["no_such_input_name"], label: "X" }];
    })],
    ["two fields with the same label in one function", edit(`descriptors/${FIRST}`, (value) => {
      const fields = firstFunction(value)["fields"] as Json[];
      if (fields[0] && fields[1]) fields[1]["label"] = fields[0]["label"];
    })],
    ["a file name that is not in wasm_hashes", edit(`descriptors/${FIRST}`, (value) => { value["wasm_hashes"] = ["ab".repeat(32)]; })],
    ["a status that is not permitted", edit(`reviews/${FIRST}`, (value) => { value["status"] = "approved"; })],
    ["reviewed with no reviewer", edit(`reviews/${FIRST}`, (value) => { value["status"] = "reviewed"; value["reviewers"] = []; })],
    ["a descriptor with no review", (root) => { writeFileSync(join(root, "descriptors", `${"ab".repeat(32)}.json`), '{"version":1,"wasm_hashes":["' + "ab".repeat(32) + '"],"functions":{}}'); }],
    ["a phrase pack with a missing label", edit("phrases/es.json", (value) => { const labels = value["labels"] as Json; Reflect.deleteProperty(labels, Object.keys(labels)[0] ?? ""); })],
    ["a phrase pack with another placeholder", edit("phrases/fr.json", (value) => {
      const intents = value["intents"] as Record<string, Json>;
      const phrase = Object.values(intents).find((item) => typeof item["sentence"] === "string");
      if (phrase) phrase["sentence"] = "Envoyer {Montant}";
    })],
    ["a token with no source", edit("tokens.json", (value) => {
      const list = (Array.isArray(value) ? value : Object.values(value).find(Array.isArray)) as Json[];
      Reflect.deleteProperty(list[0] ?? {}, "source");
    })],
  ])("%s", (_name, damage) => {
    const root = copyRepo();
    damage(root);
    const result = run("check", root);
    expect(result.code).not.toBe(0);
    expect(result.output.trim()).not.toBe("");
  });
});

describe("auth needs source code that was read (PRD R24, S11)", () => {
  const withAuth = jsonFiles("descriptors").find((name) =>
    Object.values((json("descriptors", name) as { functions: Record<string, object> }).functions).some((rule) => "auth" in rule)) ?? "";
  const evidence = (kind: string) => edit(`reviews/${withAuth}`, (value) => { ((value["source"] as Json)["evidence"] as Json)["kind"] = kind; });

  it("the file for these tests has a link to its source", () => {
    expect((json("reviews", withAuth) as { source: { url: unknown } }).source.url).toMatch(/^https:/);
  });

  it.each<[string, (root: string) => void, RegExp]>([
    ["nothing shows that the Wasm comes from the source", evidence("not_proven"), /sets auth.*proof/],
    ["the source is not public", evidence("no_public_source"), /auth|source/],
    ["the review has no link", edit(`reviews/${withAuth}`, (value) => { (value["source"] as Json)["url"] = null; }), /sets auth.*link/],
    ["the review does not explain it", edit(`reviews/${withAuth}`, (value) => { value["auth_notes"] = {}; }), /sets auth.*auth_notes/],
  ])("the check fails when %s", (_name, damage, message) => {
    const root = copyRepo();
    damage(root);
    const result = run("check", root);
    expect(result.code).not.toBe(0);
    expect(result.output).toMatch(message);
  });

  describe("a build that a person can repeat (D30)", () => {
    const built = jsonFiles("reviews").find((name) =>
      (json("reviews", name) as { source: { evidence: { kind: string } } }).source.evidence.kind === "reproduced_build") ?? "";
    const change = (edits: (evidence: Json) => void) => edit(`reviews/${built}`, (value) => { edits((value["source"] as Json)["evidence"] as Json); });

    it.each<[string, (root: string) => void, RegExp]>([
      ["has no facts about the build", change((value) => { Reflect.deleteProperty(value, "build"); }), /build/],
      ["gives another hash", change((value) => { (value["build"] as Json)["wasm_hash"] = "ab".repeat(32); }), /another Wasm hash/],
      ["is of another commit than the source link", change((value) => { (value["build"] as Json)["commit"] = "ab".repeat(20); }), /commit of the build/],
      ["is beside another evidence kind", change((value) => { value["kind"] = "listed_by_project"; }), /build/],
    ])("the check fails when it %s", (_name, damage, message) => {
      const root = copyRepo();
      damage(root);
      const result = run("check", root);
      expect(result.code).not.toBe(0);
      expect(result.output).toMatch(message);
    });
  });

  it("no file of this repo sets auth without proof", () => {
    const names = jsonFiles("descriptors").filter((name) => {
      const { source } = json("reviews", name) as { source: { evidence: { kind: string } } };
      const { functions } = json("descriptors", name) as { functions: Record<string, object> };
      return ["not_proven", "no_public_source"].includes(source.evidence.kind) && Object.values(functions).some((rule) => "auth" in rule);
    });
    expect(names).toEqual([]);
  });
});

it("the bundle has each descriptor and each phrase pack", () => {
  const root = copyRepo();
  expect(run("bundle", root)).toMatchObject({ code: 0 });
  const bundle = readFileSync(join(root, "dist", "bundle.json"), "utf8");
  for (const name of jsonFiles("descriptors")) expect(bundle).toContain(name.replace(".json", ""));
  const spanish = json("phrases", "es.json") as { reasons: Record<string, string> };
  expect(bundle).toContain(JSON.stringify(spanish.reasons["no_descriptor"]).slice(1, -1));
  expect(readdirSync(join(root, "dist"))).toContain("bundle.json");
});
