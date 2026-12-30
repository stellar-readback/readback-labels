# Project structure: readback-labels

This repo is data with scripts that check it. It is not an npm package for others (`private: true`). `<hash>` is a Wasm hash: 64 hex characters. For the task of each source file, see [ARCHITECTURE.md](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#2-components).

## Tree

```text
.
├── .github/
│   ├── ISSUE_TEMPLATE/        Forms for a problem and an idea
│   ├── pull_request_template.md
│   └── workflows/ci.yml       Builds core, then bundle, types, lint, tests and check
├── .editorconfig              Text format: UTF-8, LF, two spaces
├── .gitignore                 Files that git ignores
├── AGENTS.md                  Instructions for coding agents
├── CHANGELOG.md               Changes that users can see
├── CLAUDE.md                  Imports AGENTS.md
├── CODE_OF_CONDUCT.md         Rules for the community
├── CONTRIBUTING.md            How to help
├── LICENSE                    Apache-2.0
├── NOTICE                     Copyright, and the license of words from the public test cases
├── README.md                  What a label means, and what is in the repo
├── ROADMAP.md                 Remaining tasks. Every contribution updates it
├── SECURITY.md                How to report a security problem
├── descriptors/<hash>.json    14 label files, in the form of the SEP
├── docs/
│   ├── Constraints.md         What an agent must not touch in this repo
│   └── project_structure.md   This file
├── eslint.config.js           Lint rules
├── package.json
├── package-lock.json
├── phrases/
│   ├── en.json                English sentences, labels and reasons. The other packs follow it
│   ├── es.json                Spanish. No person has reviewed it
│   └── fr.json                French. No person has reviewed it
├── reviews/<hash>.json        14 review files: contract IDs, source, evidence, status
├── recordings/                Scaffold: recorded mainnet transactions for tests
├── schema/                    One JSON Schema for each of the five kinds of file
│   ├── descriptor.schema.json
│   ├── phrases.schema.json
│   ├── review.schema.json
│   ├── spec.schema.json
│   ├── tokens.schema.json
│   ├── recording.schema.json  Scaffold: form of a recorded transaction
│   └── drafts/                Scaffold: proposals for a change of a schema
├── scripts/
│   ├── bundle.ts              Makes dist/bundle.json
│   ├── check.ts               Checks all files. --online also uses mainnet
│   ├── data.ts                Types of the data, and file helpers
│   ├── make-spec.ts           Scaffold: makes a file in specs/
│   ├── recordings.ts          Scaffold: types of a recorded transaction
│   └── upgrades.ts            Scaffold: looks for contract upgrades
├── specs/<hash>.json          14 contract interfaces from mainnet
├── tests/
│   ├── helpers/
│   │   ├── repo.ts            Copy of the repo that a test can damage
│   │   └── sample.ts          Sample arguments for each function
│   ├── integration/           core.test.ts: core explains each function in each language
│   └── unit/                  Rules for the check, the label files and the phrases
├── tokens.json                6 known mainnet tokens, with a source for each
├── tsconfig.json              Types for scripts and tests
└── vitest.config.ts           Two test projects: unit and integration
```

## Files that a command makes

Do not edit these by hand.

| Path | Made by | In git |
|---|---|---|
| `dist/bundle.json` | `npm run bundle` or `npm run build` | No. `readback-web` has a copy in git |
| `node_modules/` | `npm ci` | No |
| `package-lock.json` | `npm install` | Yes |
| `specs/<hash>.json` | Copied from the Wasm on mainnet. There is no script for this yet | Yes |

## Where new things go

| New thing | Place |
|---|---|
| A contract, or a new version of one | Three files with the same name: `descriptors/`, `reviews/` and `specs/`. See [CONTRIBUTING.md](../CONTRIBUTING.md#add-a-contract) |
| A new intent or label | `phrases/en.json`, `es.json` and `fr.json` |
| A language | `phrases/<locale>.json`. The web app also needs its own texts for it |
| A known token | `tokens.json`, with a public source |
| A rule for the data | `scripts/check.ts`, with a case in `tests/unit/check.test.ts` |
| A field in a review file | `schema/review.schema.json` and `scripts/data.ts`. Ask first |

The three files of a contract must have the same name. `npm run check` finds a missing file.

## Planned

A scaffold file shows where planned work goes. It has draft types and open questions, but no behavior, and no working file imports it. The tests for it are only `it.todo` lines.

Use these steps to start such a task:

1. Read the open questions in the file. A person must answer them, and must agree to each change of a type that core exports.
2. Write the code and the tests. Replace each `it.todo` line with a real test.
3. Remove the "Scaffold" comment, the row in this table and the "Scaffold" line in `ROADMAP.md`.

| Path | Task | State |
|---|---|---|
| `scripts/recordings.ts`, `schema/recording.schema.json`, `recordings/`, `tests/integration/recordings.test.ts` | LABELS-11 | scaffold |
| `scripts/upgrades.ts`, `tests/unit/upgrades.test.ts` | LABELS-16 | scaffold |
| `tests/unit/schema.test.ts` | LABELS-20 | scaffold |
| `scripts/make-spec.ts`, `tests/unit/make-spec.test.ts` | LABELS-22 | scaffold |
| `schema/drafts/` | LABELS-6, LABELS-7 | scaffold |

### Tasks with no new file

These tasks change files that exist, so there is no scaffold for them.

| Task | File |
|---|---|
| LABELS-1, LABELS-2 | `phrases/` |
| LABELS-15 | `scripts/check.ts`, `tests/unit/check.test.ts` |
| LABELS-16 | `.github/workflows/`: a new workflow. There is no draft, because GitHub would start it |
| LABELS-18 | `tokens.json`, `schema/tokens.schema.json`, `scripts/data.ts` |
| LABELS-3 to LABELS-9, LABELS-12 to LABELS-14 | The data files. A person does the reviews |

The other tasks in [ROADMAP.md](../ROADMAP.md) are documents, settings, releases or decisions of a person.
