// PRD R16, R19, S1: phrase packs
import { en as coreEnglish } from "stellar-readback";
import { describe, expect, it } from "vitest";
import { json, jsonFiles } from "../helpers/repo.ts";

interface Pack {
  locale: string; name: string; reviewed: boolean;
  intents: Record<string, { title: string; sentence?: string; more?: string }>; labels: Record<string, string>; reasons: Record<string, string>;
}
const pack = (locale: string): Pack => json("phrases", `${locale}.json`) as Pack;
const keys = (value: object): string[] => Object.keys(value).sort();
const placeholders = (sentence = ""): string[] => (sentence.match(/\{[^{}]*\}/g) ?? []).sort();
const phrases = ({ intents }: Pack): string[] => Object.values(intents).flatMap(({ title, sentence, more }) => [title, sentence ?? "", more ?? ""]);
const visible = (p: Pack): string => phrases(p).join("\n").replace(/\{[^}]*\}/g, "");

const REASONS = [
  "no_descriptor", "invalid_descriptor", "descriptor_source_failed", "contract_unresolved", "contract_source_failed", "state_changed_since", "spec_missing",
  "argument_mismatch", "decimals_disagree", "bad_symbol", "bad_timestamp", "enum_unlisted", "asset_mismatch",
  "sac_function_not_covered", "no_auth_path", "not_authorizer", "legacy_root_not_described", "legacy_preimage",
  "unsupported_credentials", "too_many_contracts",
].sort();

// Words for safe, trusted and verified contract
const FORBIDDEN: Record<string, RegExp> = {
  en: /\bsafe(ly)?\b|\btrusted\b|\bverified contract\b/i,
  es: /\bsegur[oa]s?\b|\bde confianza\b|\bcontrato verificado\b/i,
  fr: /(?<!\p{L})sûre?s?(?!\p{L})|(?<!\p{L})de confiance(?!\p{L})|(?<!\p{L})contrat vérifié(?!\p{L})/iu,
};
// A sentence does not say "you"
const YOU: Record<string, RegExp> = {
  en: /\byou(r|rs)?\b/i,
  es: /(^|[^\p{L}])(usted|tú|tus?|ti)(?![\p{L}])/iu,
  fr: /(^|[^\p{L}])(vous|votre|vos|tu|ton|ta|tes)(?![\p{L}])/iu,
};

it("the word lists find the words, and only these words", () => {
  const found = (table: Record<string, RegExp>, locale: string, sample: string) => table[locale]?.test(sample);
  for (const [locale, sample] of [["en", "This is safe"], ["es", "Es seguro"], ["fr", "C’est sûr."], ["fr", "Un contrat vérifié"]] as const) {
    expect(found(FORBIDDEN, locale, sample), sample).toBe(true);
  }
  for (const [locale, sample] of [["es", "Usted paga"], ["es", "en tu cuenta"], ["fr", "Vous payez"]] as const) {
    expect(found(YOU, locale, sample), sample).toBe(true);
  }
  expect(found(FORBIDDEN, "fr", "Agir sur ce contrat, mesure")).toBe(false);
  expect(found(YOU, "es", "Enviar a todos")).toBe(false);
  expect(found(YOU, "fr", "Envoyer le total")).toBe(false);
});

it("has English, Spanish and French", () => {
  expect(jsonFiles("phrases")).toEqual(expect.arrayContaining(["en.json", "es.json", "fr.json"]));
});

describe.each(["en", "es", "fr"])("%s", (locale) => {
  const own = pack(locale);
  const en = pack("en");

  it("has its locale, a name and a text for each reason", () => {
    expect(own.locale).toBe(locale);
    expect(own.name.trim()).not.toBe("");
    expect(keys(own.reasons)).toEqual(REASONS);
  });

  it("has the same keys as English", () => {
    expect(keys(own.intents)).toEqual(keys(en.intents));
    expect(keys(own.labels)).toEqual(keys(en.labels));
  });

  it("has the same placeholders as English in each sentence", () => {
    for (const [intent, phrase] of Object.entries(en.intents)) {
      expect(placeholders(own.intents[intent]?.sentence), intent).toEqual(placeholders(phrase.sentence));
    }
  });

  it("has no empty text", () => {
    for (const value of [...Object.values(own.intents).map(({ title }) => title), ...Object.values(own.labels), ...Object.values(own.reasons)]) {
      expect(value.trim()).not.toBe("");
    }
  });

  it("has each placeholder in its labels", () => {
    for (const { sentence } of Object.values(own.intents)) {
      for (const placeholder of placeholders(sentence)) expect(Object.hasOwn(own.labels, placeholder.slice(1, -1)), placeholder).toBe(true);
    }
  });

  it("does not use a word that is not permitted, and does not say you", () => {
    expect([...phrases(own), ...Object.values(own.labels), ...Object.values(own.reasons)].join("\n")).not.toMatch(FORBIDDEN[locale] ?? /./);
    expect(visible(own)).not.toMatch(YOU[locale] ?? /./);
  });
});

it.each(["es", "fr"])("%s is not marked as reviewed: change this test only after a person reviews the pack", (locale) => {
  expect(pack(locale).reviewed).toBe(false);
});

it("English is the same as in stellar-readback", () => {
  const own = pack("en");
  expect(own.reasons).toEqual(coreEnglish.reasons);
  for (const [intent, phrase] of Object.entries(coreEnglish.intents)) expect(own.intents[intent]).toEqual(phrase);
});

it.each([["en", "raw units"], ["es", "unidades sin escala"], ["fr", "unités brutes"]])("in %s, each raw amount in a sentence says that it is in raw units", (locale, unit) => {
  const { intents } = json("phrases", `${locale}.json`) as { intents: Record<string, { sentence?: string }> };
  const raw = Object.values(intents).flatMap(({ sentence }) => [...(sentence ?? "").matchAll(/\(raw units\)\} (.*)/g)].map(([, after]) => after ?? ""));
  expect(raw.length).toBeGreaterThan(0);
  for (const after of raw) expect(after.startsWith(unit)).toBe(true);
});
