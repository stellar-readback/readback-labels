# readback-labels

[![CI](https://github.com/stellar-readback/readback-labels/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/stellar-readback/readback-labels/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Open the page](https://img.shields.io/badge/open-the_page-17529c.svg)](https://stellar-readback.vercel.app)

This repo is a dictionary for Stellar contracts. Each file gives plain names to the values of one contract. Readback uses the files to turn a contract call into a sentence such as "Swap 100 XLM for at least 24 USDC".

You can help and write no code: correct a word, or improve a translation.

Without a label file, a person sees the first form. With it, they see the second:

```text
swap_exact_tokens_for_tokens(1000000000, 240000000, ["CAS3J7GY…", "CCW67TSZ…"], …)
```

```text
Swap 100 XLM for at least 24 USDC
```

## What a label means

A label is a statement by the person who wrote it. It does not show that a contract is honest.

Each label file has a review file that says where the evidence is. **All files are drafts now. No person has reviewed them.** Only a person can change the status to `reviewed`.

## What is in the repo

| Folder | Contents |
|---|---|
| `descriptors/` | One label file for each version of a contract. The name is the hash of its code |
| `reviews/` | The contract IDs, a link to the source code, the evidence and the status |
| `specs/` | The public interface of the contract, from mainnet |
| `recordings/` | 30 real mainnet transactions that replay offline as tests |
| `reports/` | Draft monthly reports of what Stellar users sign (totals only, no account addresses) |
| `phrases/` | The sentences and labels in English, Spanish and French |
| `tokens.json` | 6 known tokens, with a public source for each one |
| `schema/` | The format of each file |
| `REVIEW_POLICY.md` | Draft rules for human label reviews and revocation |

There are 28 draft label files (0 reviewed). In 9 of them, some functions set `auth`, because the source code was read and evidence links the mainnet Wasm to that source (5 GitHub build attestations, 2 reproduced builds, and 2 project-listed hashes). Across the 28 files: 5 use `attestation`, 2 use `reproduced_build`, 4 use `listed_by_project`, 4 have public source without build proof (`not_proven`), and 13 have no public source found (`no_public_source`). Files without build proof or source code set no `auth`, so Readback shows their permissions raw.

For KALE, a build of the public source gives the exact contract on the network. The review file has the steps, so you can repeat it. Two files with a project-listed contract also set no `auth`: nobody made the Wasm of the DeFindex vault from its source, and the KaleFail tractor asks for no approval.

The Spanish and French phrases need a check by a person who speaks the language.

## Check your change

```sh
npm run check              # checks each file
npm run check -- --online  # also compares the interfaces with mainnet
```

To add a contract, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Status

This is version 0.1.0. It follows a **draft** standard, the Stellar proposal "Contract Display Descriptors", at commit `19e64bc5f3f48b5ee204181e1745c24640f58653`. The draft can change. Nobody outside the project has audited this code.

## For developers

You need Node 22.18 or later. This repo uses `readback-core` through `file:../readback-core`. Put the two repos in one parent folder. CI does the same: it checks out `readback-core` from the same GitHub owner into a folder beside this one.

```sh
# in the parent folder of the repos
cd readback-core && npm ci && npm run build && cd ..
cd readback-labels && npm ci && npm run build
```

| Command | What it does |
|---|---|
| `npm run build` | Makes `dist/bundle.json` |
| `npm run typecheck` | Checks the types |
| `npm run lint` | Checks the code style |
| `npm test` | Runs the unit and integration tests |
| `node scripts/monthly-report.ts` | Samples mainnet ledgers and prints a totals-only signing report |
| `node scripts/export-reviewed.ts` | Exports the label files that a person reviewed. It skips drafts, and refuses a draft that you name with `--hashes` |

Four scripts (`scripts/check.ts`, `scripts/make-spec.ts`, `scripts/recordings.ts`, and `scripts/monthly-report.ts`) read `READBACK_RPC_URL`. The default server is `https://mainnet.sorobanrpc.com`. Set `READBACK_RPC_URL` to another Stellar RPC server for mainnet if the default server is busy.

```sh
READBACK_RPC_URL=https://mainnet.sorobanrpc.com npm run check -- --online
```

More documents: [roadmap](ROADMAP.md), [project structure](docs/project_structure.md), [constraints for AI agents](docs/Constraints.md), [architecture](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md), [data flow](https://github.com/stellar-readback/readback-core/blob/main/docs/FLOW.md) and [decisions](https://github.com/stellar-readback/readback-core/blob/main/docs/Decision.md).

## Help

You can help with code, labels or words. [CONTRIBUTING.md](CONTRIBUTING.md) has the setup in one block, and the [open issues](https://github.com/stellar-readback/readback-labels/issues) say what is necessary.

| Maintainer | Questions | Security problems |
|---|---|---|
| [@Teescom](https://github.com/Teescom) | [Open an issue](https://github.com/stellar-readback/readback-labels/issues/new/choose) | [Report in private](https://github.com/stellar-readback/readback-labels/security/advisories/new) |

## The four repos

| Repo | What it is |
|---|---|
| [`readback-core`](https://github.com/stellar-readback/readback-core) | The library that reads a call and explains it |
| [`readback-cli`](https://github.com/stellar-readback/readback-cli) | The command line tool to write, check and use label files |
| [`readback-labels`](https://github.com/stellar-readback/readback-labels) | The label files, with the evidence for each one |
| [`readback-web`](https://github.com/stellar-readback/readback-web) | The web page for everybody |

## License

Apache-2.0. See [LICENSE](LICENSE). See also [NOTICE](NOTICE).
