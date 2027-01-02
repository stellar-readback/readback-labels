# readback-labels

[![CI](https://github.com/stellar-readback/readback-labels/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/stellar-readback/readback-labels/actions/workflows/ci.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/stellar-readback/readback-labels/badge)](https://scorecard.dev/viewer/?uri=github.com/stellar-readback/readback-labels)
[![Docs](https://img.shields.io/badge/docs-readback--docs-0f172a.svg)](https://stellar-readback.github.io/readback-docs/)
[![Open the page](https://img.shields.io/badge/open-the_page-17529c.svg)](https://stellar-readback.vercel.app)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

`readback-labels` is the open, evidence-backed dictionary of **Contract Display Descriptors** for Stellar and Soroban contracts. Each descriptor maps one exact contract Wasm hash to plain-language labels so `readback-core`, `readback-cli`, `readback-web`, and Stellar wallets can turn opaque calls into clear sentences.

Without a label file:

```text
swap_exact_tokens_for_tokens(1000000000, 240000000, ["CAS3J7GY…", "CCW67TSZ…"], …)
```

With a label file:

```text
Swap 100 XLM for at least 24 USDC
```

You can contribute without writing code by improving labels, reviewing source evidence, or checking Spanish and French translations. Full schema reference: <https://stellar-readback.github.io/readback-docs/#/descriptor-spec>.

---

## What a label means (and does not mean)

- A label is a statement by its author describing what a contract's parameters mean. It is **not** a security audit, endorsement, or guarantee that a contract is honest.
- Every label file has a companion review file documenting contract IDs, source URL, build evidence, and status (`draft` or `reviewed`).
- **All 28 label files and all translations are currently drafts (0 reviewed).** Only an independent human reviewer may change `status` to `"reviewed"` or `reviewed` to `true` (see [REVIEW_POLICY.md](REVIEW_POLICY.md)).

---

## Repository structure

| Path | Contents |
|---|---|
| `descriptors/<wasm-hash>.json` | 28 draft Contract Display Descriptors (one per 64-hex SHA-256 Wasm hash) |
| `reviews/<wasm-hash>.json` | Companion review records: contract IDs, source link, evidence kind, `auth_notes`, and review status |
| `specs/<wasm-hash>.json` | Public `contractspecv0` interfaces fetched from mainnet for offline validation |
| `recordings/` | 30 real mainnet transactions replayed offline in integration tests |
| `phrases/{en,es,fr}.json` | Phrase packs (intents, field labels, and reason codes) in English, Spanish, and French |
| `tokens.json` | 6 known mainnet Stellar asset tokens with contract IDs, decimals, and public sources |
| `schema/` | JSON Schemas for descriptors, reviews, specs, phrases, and tokens |
| `reports/` | Draft monthly signing reports (totals only, zero account addresses) |
| `REVIEW_POLICY.md` | Rules for human reviews, `auth` verification, revocation, and reviewed-only exports |

### Evidence breakdown across the 28 draft files

Automated checks refuse `auth` on any function unless `source.evidence.kind` links the mainnet Wasm to public source code:

| `source.evidence.kind` | Permits `auth`? | Current count | Notes |
|---|---|---|---|
| `attestation` | Yes | 5 | GitHub build attestation |
| `reproduced_build` | Yes | 2 | Reproducible build steps recorded (e.g., KALE) |
| `listed_by_project` | Yes | 4 | Hash published by the project (2 of 4 set `auth`) |
| `not_proven` | No | 4 | Public source exists, no build proof yet |
| `no_public_source` | No | 13 | No public source located |

In total, 9 of the 28 files set `auth` on verified functions; the other 19 keep authorization entries raw.

---

## Validation and maintenance scripts

| Command | What it does |
|---|---|
| `npm run check` | Validates all descriptors, reviews, specs, phrase parity across EN/ES/FR, and review policy rules offline |
| `npm run check -- --online` | Also compares every spec against live mainnet RPC and detects upgraded contracts |
| `npm run build` | Builds `dist/bundle.json` consumed by `readback-web` |
| `npm run typecheck` | Runs `tsc --noEmit` |
| `npm run lint` | Runs ESLint |
| `npm test` | Runs all 344 unit and integration tests (including mainnet recordings) |
| `node scripts/upgrades.ts` | Checks mainnet contracts for upgraded Wasm hashes |
| `node scripts/monthly-report.ts` | Samples mainnet ledgers and prints a totals-only signing report |
| `node scripts/export-reviewed.ts` | Exports only `status === "reviewed"` descriptors (skips drafts and refuses draft hashes) |

### Optional environment variables

Offline checks and builds need no environment variables. Online scripts (`check --online`, `make-spec.ts`, `recordings.ts`, `monthly-report.ts`) optionally read `READBACK_RPC_URL` and `READBACK_HORIZON_URL` (documented in [.env.example](.env.example)):

```sh
READBACK_RPC_URL=https://mainnet.sorobanrpc.com npm run check -- --online
```

---

## Local setup

Requirements: Node `22.18+`. This repo links to `readback-core` via `file:../readback-core`, so keep both repositories in one parent folder:

```sh
cd readback-core && npm ci && npm run build && cd ..
cd readback-labels && npm ci && npm run check && npm run build && npm test
```

More documents: [Docs site](https://stellar-readback.github.io/readback-docs/#/descriptor-spec), [architecture](docs/ARCHITECTURE.md), [review policy](REVIEW_POLICY.md), [roadmap](ROADMAP.md), [project structure](docs/project_structure.md), and [constraints for AI agents](docs/Constraints.md).

## Status

Version `0.1.0` following the draft Stellar proposal "Contract Display Descriptors" at commit `19e64bc5f3f48b5ee204181e1745c24640f58653`. Not yet audited outside the project.

## Help and security

| Maintainer | Questions & Issues | Security |
|---|---|---|
| [@Teescom](https://github.com/Teescom) | [Open an issue](https://github.com/stellar-readback/readback-labels/issues/new/choose) | [Report privately](https://github.com/stellar-readback/readback-labels/security/advisories/new) |

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## The five repos

| Repo | What it is |
|---|---|
| [`readback-core`](https://github.com/stellar-readback/readback-core) | The library that reads a call and explains it |
| [`readback-cli`](https://github.com/stellar-readback/readback-cli) | The command-line tool to write, check, and use label files |
| [`readback-labels`](https://github.com/stellar-readback/readback-labels) | The label files, with the evidence for each one |
| [`readback-web`](https://github.com/stellar-readback/readback-web) | The web page for everybody |
| [`readback-docs`](https://github.com/stellar-readback/readback-docs) | The technical documentation site |

## License

Apache-2.0. See [LICENSE](LICENSE). See also [NOTICE](NOTICE).
