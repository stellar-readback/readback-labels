// Checks every file of this repo. With --online, it also compares the interface files with mainnet.
import { StrKey } from "@stellar/stellar-sdk";
import * as xdr from "@stellar/stellar-sdk/xdr";
import { Ajv2020 } from "ajv/dist/2020.js";
import { assetContractId, en, parseDescriptor, validateDescriptor } from "stellar-readback";
import { createRpcResolver, fetchWasm } from "stellar-readback/rpc";
import { list, type Pack, read, type Review, type Spec, type TokenList } from "./data.ts";
import { envelopeHash, type Recording } from "./recordings.ts";
import { checkUpgrades } from "./upgrades.ts";

const MAINNET = { rpcUrl: process.env["READBACK_RPC_URL"] ?? "https://mainnet.sorobanrpc.com", networkPassphrase: "Public Global Stellar Network ; September 2015" };
const FORBIDDEN = /\bsafe(ly)?\b|\btrusted\b|\bverified contract\b/i;

const errors: string[] = [];
const warnings: string[] = [];
const fail = (file: string, message: string): void => { errors.push(`${file}: ${message}`); };

const ajv = new Ajv2020({ allErrors: true, allowUnionTypes: true, strictTuples: false });
function load<T>(file: string, schema: string): T | null {
  let value: unknown;
  try {
    value = JSON.parse(read(file));
  } catch {
    fail(file, "the file is missing, or it is not JSON.");
    return null;
  }
  const id = `schema/${schema}.schema.json`;
  const validate = ajv.getSchema(id) ?? ajv.compile({ ...(JSON.parse(read(id)) as object), $id: id });
  if (validate(value)) return value as T;
  for (const error of validate.errors ?? []) fail(file, `${error.instancePath || "the file"} ${error.message ?? "is not correct"}`);
  return null;
}

const english = load<Pack>("phrases/en.json", "phrases");
const descriptors = list("descriptors");
const reviews = new Map<string, Review>();

for (const name of descriptors) {
  const file = `descriptors/${name}`;
  const hash = name.replace(/\.json$/, "");
  const text = read(file);
  const parsed = parseDescriptor(text);
  if (!parsed.ok) {
    for (const issue of parsed.errors) fail(file, `${issue.path.join(".")} ${issue.message}`.trim());
    continue;
  }
  const { document } = parsed;
  load(file, "descriptor");
  if (FORBIDDEN.test(text)) fail(file, 'a label must not say "safe", "trusted" or "verified contract".');
  if (!document.wasm_hashes.includes(hash)) fail(file, "the hash in the file name is not in wasm_hashes.");
  if (document.wasm_hashes.length !== 1) fail(file, "use one file for each Wasm hash.");

  const review = load<Review>(`reviews/${name}`, "review");
  if (review) {
    reviews.set(hash, review);
    if (review.wasm_hash !== hash) fail(`reviews/${name}`, "wasm_hash is not the hash in the file name.");
    if (review.status === "reviewed" && review.reviewers.length === 0) fail(`reviews/${name}`, "a reviewed file needs the name of a reviewer.");
    for (const id of review.contracts) if (!StrKey.isValidContract(id)) fail(`reviews/${name}`, `${id} is not a contract ID.`);
    const { build } = review.source.evidence;
    if (build && build.wasm_hash !== hash) fail(`reviews/${name}`, "the build gives another Wasm hash, so it is not evidence.");
    if (build && !review.source.url?.includes(`/${build.commit}/`)) fail(`reviews/${name}`, "source.url does not link to the commit of the build.");
    for (const [fn, rule] of Object.entries(document.functions)) {
      if (!Object.hasOwn(rule, "auth")) continue;
      if (review.source.url === null) fail(`reviews/${name}`, `${fn} sets auth, so the review needs a link to the source code.`);
      if (["not_proven", "no_public_source"].includes(review.source.evidence.kind)) fail(`reviews/${name}`, `${fn} sets auth, but there is no proof that the Wasm was made from this source.`);
      if (!Object.hasOwn(review.auth_notes, fn)) fail(`reviews/${name}`, `${fn} sets auth, so auth_notes must explain it.`);
    }
  }

  const spec = load<Spec>(`specs/${name}`, "spec");
  if (spec) {
    if (spec.wasm_hash !== hash) fail(`specs/${name}`, "wasm_hash is not the hash in the file name.");
    try {
      const entries = spec.entries.map((entry) => xdr.ScSpecEntry.fromXdr(entry, "base64") as xdr.ScSpecEntry);
      const result = validateDescriptor(document, entries);
      for (const [fn, issues] of Object.entries(result.invalid)) {
        for (const issue of issues) fail(file, `${fn}: ${issue.path.join(".")} ${issue.message}`);
      }
    } catch {
      fail(`specs/${name}`, "an interface entry is not correct.");
    }
  }
  for (const [fn, { intent, fields }] of Object.entries(document.functions)) {
    if (english && !Object.hasOwn(english.intents, intent)) warnings.push(`${file}: no phrase for the intent "${intent}".`);
    const seenLabels = new Set<string>();
    for (const { label } of fields ?? []) {
      if (seenLabels.has(label)) fail(file, `${fn}: two fields have the same label "${label}".`);
      seenLabels.add(label);
      if (english && !Object.hasOwn(english.labels, label)) warnings.push(`${file}: no translation for the label "${label}".`);
    }
  }
}
for (const folder of ["reviews", "specs"]) {
  for (const name of list(folder)) if (!descriptors.includes(name)) fail(`${folder}/${name}`, "no descriptor has this name.");
}

// Phrase packs
const placeholders = (sentence = ""): string => (sentence.match(/\{[^{}]*\}/g) ?? []).sort().join(" ");
const sameKeys = (file: string, part: string, own: object, expected: object): void => {
  for (const key of Object.keys(expected)) if (!Object.hasOwn(own, key)) fail(file, `${part} does not have "${key}".`);
  for (const key of Object.keys(own)) if (!Object.hasOwn(expected, key)) fail(file, `${part} has "${key}", but English does not.`);
};
for (const name of list("phrases")) {
  const file = `phrases/${name}`;
  const pack = load<Pack>(file, "phrases");
  if (!pack || !english) continue;
  if (`${pack.locale}.json` !== name) fail(file, "locale is not the file name.");
  sameKeys(file, "intents", pack.intents, english.intents);
  sameKeys(file, "labels", pack.labels, english.labels);
  sameKeys(file, "reasons", pack.reasons, en.reasons);
  for (const [intent, phrase] of Object.entries(english.intents)) {
    const own = pack.intents[intent];
    if (own && placeholders(own.sentence) !== placeholders(phrase.sentence)) {
      fail(file, `the sentence of "${intent}" must have the placeholders ${placeholders(phrase.sentence) || "of English (none)"}.`);
    }
    if (own && placeholders(own.more) !== placeholders(phrase.more)) {
      fail(file, `the "more" text of "${intent}" must have the placeholders ${placeholders(phrase.more) || "of English (none)"}.`);
    }
  }
}
if (english) {
  for (const [intent, phrase] of Object.entries(en.intents)) {
    if (JSON.stringify(english.intents[intent]) !== JSON.stringify(phrase)) fail("phrases/en.json", `"${intent}" is not the same as in stellar-readback.`);
  }
  for (const label of Object.values(english.intents).flatMap(({ sentence }) => sentence?.match(/(?<=\{)[^{}]*(?=\})/g) ?? [])) {
    if (!Object.hasOwn(english.labels, label)) fail("phrases/en.json", `a sentence uses {${label}}, but labels does not have it.`);
  }
}

// Tokens
const tokens = load<TokenList>("tokens.json", "tokens");
const seen = new Set<string>();
for (const token of tokens?.tokens ?? []) {
  if (seen.has(token.contract)) fail("tokens.json", `${token.contract} is in the list two times.`);
  seen.add(token.contract);
  if (!StrKey.isValidContract(token.contract)) fail("tokens.json", `${token.contract} is not a contract ID.`);
  if (token.asset !== undefined && assetContractId(token.asset, MAINNET.networkPassphrase) !== token.contract) {
    fail("tokens.json", `the asset ${token.asset} does not have the contract ID ${token.contract}.`);
  }
}

// Recordings
for (const name of list("recordings")) {
  const file = `recordings/${name}`;
  const hash = name.replace(/\.json$/, "");
  const recording = load<Recording>(file, "recording");
  if (!recording) continue;
  if (recording.transaction_hash !== hash) fail(file, "transaction_hash is not the hash in the file name.");
  if (!descriptors.includes(`${recording.wasm_hash}.json`)) fail(file, `no descriptor has wasm_hash ${recording.wasm_hash}.`);
  if (FORBIDDEN.test(recording.compared)) fail(file, 'compared must not say "safe", "trusted" or "verified contract".');
  try {
    if (envelopeHash(recording.envelope) !== recording.transaction_hash) {
      fail(file, "the envelope XDR does not hash to transaction_hash on mainnet.");
    }
  } catch {
    fail(file, "the envelope XDR could not be decoded.");
  }
}

if (process.argv.includes("--online")) {
  const resolver = createRpcResolver(MAINNET);
  const report = await checkUpgrades(reviews, {
    fetchWasm: (hash) => fetchWasm(MAINNET, hash),
    contract: (id) => resolver.contract(id),
    readSpec: (hash) => JSON.parse(read("specs", `${hash}.json`)) as Spec,
  });
  for (const diff of report.differences) {
    switch (diff.kind) {
      case "wasm_not_found":
        warnings.push(`reviews/${diff.reviewed_wasm_hash}.json: mainnet does not have this Wasm now.`);
        break;
      case "interface_changed":
        fail(`specs/${diff.reviewed_wasm_hash}.json`, "it is not the interface that mainnet has.");
        break;
      case "upgraded":
      case "contract_not_found":
        warnings.push(`reviews/${diff.reviewed_wasm_hash}.json: ${diff.contract} does not use this Wasm now. An upgrade is possible.`);
        break;
    }
  }
  if (report.failed_requests > 0) {
    errors.push(`${report.failed_requests} requests to the RPC server failed, so the comparison with mainnet is not complete.`);
  }
}

for (const warning of warnings) console.warn(`Warning: ${warning}`);
for (const error of errors) console.error(`Error: ${error}`);
if (errors.length > 0) {
  console.error(`${errors.length} errors.`);
  process.exitCode = 1;
} else {
  const drafts = [...reviews.values()].filter((review) => review.status === "draft").length;
  console.log(`${descriptors.length} label files are correct. ${drafts} are drafts that no person has reviewed.`);
}
