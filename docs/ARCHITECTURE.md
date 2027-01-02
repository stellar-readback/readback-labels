# readback-labels: architecture

This file describes the structure and data flow of `readback-labels`. For the four-repo system overview, see [readback-core/docs/ARCHITECTURE.md](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md).

## Data layout

| Path | Responsibility |
|---|---|
| `descriptors/<wasm hash>.json` | Contract Display Descriptor for one Wasm code hash |
| `reviews/<wasm hash>.json` | Evidence, source link, contract IDs, and review status (`draft` or `reviewed`) |
| `specs/<wasm hash>.json` | Base64 XDR `ScSpecEntry` list fetched from mainnet for offline validation |
| `phrases/{en,es,fr}.json` | Localized phrase packs (intents, labels, and reason codes) |
| `tokens.json` | Known mainnet Stellar asset tokens with contract IDs, decimals, and sources |
| `schema/` | JSON Schemas for descriptors, reviews, specs, phrases, and tokens |
| `recordings/` | Real mainnet transaction recordings used to test descriptors end to end |

## Scripts and data flow

| Script | Responsibility |
|---|---|
| [`scripts/check.ts`](../scripts/check.ts) | Validates all JSON files against schemas, `readback-core`, phrase parity, and (with `--online`) live mainnet specs |
| [`scripts/bundle.ts`](../scripts/bundle.ts) | Builds `dist/bundle.json` consumed by `readback-web` |
| [`scripts/upgrades.ts`](../scripts/upgrades.ts) | Checks mainnet contracts for Wasm hash upgrades |
| [`scripts/monthly-report.ts`](../scripts/monthly-report.ts) | Generates monthly label coverage and upgrade reports |
| [`scripts/export-reviewed.ts`](../scripts/export-reviewed.ts) | Exports reviewed descriptors for downstream consumers |

1. Contributors add or update a descriptor, its review file, and its spec file.
2. `npm run check` validates format, schema, `readback-core` interface compatibility, and `REVIEW_POLICY.md` rules.
3. `npm run bundle` builds `dist/bundle.json`, which `readback-web` copies into `data/labels.json` and `data/interfaces.json`.
