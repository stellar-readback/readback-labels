// Makes dist/bundle.json, the one file that the web app uses.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { list, type Pack, read, type Review, root, type Spec, type TokenList } from "./data.ts";

const parse = <T>(...path: string[]): T => JSON.parse(read(...path)) as T;

const labels = Object.fromEntries(list("descriptors").map((name) => [name.replace(/\.json$/, ""), {
  descriptor: parse<object>("descriptors", name),
  review: parse<Review>("reviews", name),
  spec: parse<Spec>("specs", name).entries,
}]));
const phrases = Object.fromEntries(list("phrases").map((name) => [name.replace(/\.json$/, ""), parse<Pack>("phrases", name)]));

mkdirSync(join(root, "dist"), { recursive: true });
writeFileSync(join(root, "dist", "bundle.json"), `${JSON.stringify({ version: 1, labels, phrases, tokens: parse<TokenList>("tokens.json").tokens })}\n`);
console.log(`dist/bundle.json: ${Object.keys(labels).length} label files, ${Object.keys(phrases).length} languages.`);
