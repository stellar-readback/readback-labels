# Instructions for coding agents: readback-labels

This repo holds label files for Stellar contracts, the evidence for each one, and the phrases in English, Spanish and French.
It is mostly data. The scripts use `readback-core` to check it, and `readback-web` uses a copy of the bundle.

## Read first

The documents below `docs/` are in this repo. The others are in `../readback-core/docs/`. The links go to GitHub, for when you have only this repo.

| File | When |
|---|---|
| [`docs/Constraints.md`](docs/Constraints.md) | Always. The list of what you must not touch |
| [`ROADMAP.md`](ROADMAP.md) | Always. The remaining tasks, their order and what "done" means |
| [`ARCHITECTURE_ESSENTIALS.md`](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE_ESSENTIALS.md) | Always, before the first change |
| [`docs/project_structure.md`](docs/project_structure.md) | You add, move or look for a file |
| [`ARCHITECTURE.md`](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md) | You change an interface, a data model, an error or a check. Read only that section |
| [`FLOW.md`](https://github.com/stellar-readback/readback-core/blob/main/docs/FLOW.md) | You change what is sent, stored or shown, or a permission check |
| [`Decision.md`](https://github.com/stellar-readback/readback-core/blob/main/docs/Decision.md) | You want to change a library or a pattern. Add an entry for a new decision |
| [`PRD.md`](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md) | You change what a person sees, or you are not sure that a change is in scope |

Before you change behavior, look for it in [section 12 of ARCHITECTURE.md](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#12-hard-questions). It lists the known problems (B1, E1, O1 and so on) with a proposed action.

Before you add a contract, read [CONTRIBUTING.md](CONTRIBUTING.md). It has the steps and the rule for `auth`.

## Set up

You need npm and Node 22.18 or later. ESLint and the scripts of labels and web do not support Node 22.12. Put `readback-core` and this repo in one parent folder. Build core first. Start in the parent folder:

```sh
(cd readback-core && npm ci && npm run build)
(cd readback-labels && npm ci && npm run build)
```

After a change in `readback-core/src`, build core again. You do not need a new `npm ci` here, because `node_modules/stellar-readback` is a link.

## Check your change

Run all of these before you finish:

```sh
npm run build
npm run typecheck
npm run lint
npm test
npm run check
```

- `npm run check` must show no error. A warning about a missing phrase or translation is also work to do.
- If you add or change a file in `specs/` or `reviews/`, also run `npm run check -- --online`. It reads from mainnet.
- `npm run build` makes `dist/bundle.json`. After a change to `descriptors/`, `reviews/`, `specs/`, `phrases/` or `tokens.json`, update the web app too:

```sh
(cd ../readback-web && npm run labels && npm test)
```

This changes `data/labels.json` in `readback-web`. Say so in your report, because it needs its own pull request.

## Where things go

| Change | Place |
|---|---|
| Labels of one contract version | `descriptors/<wasm hash>.json` |
| Source link, evidence and status | `reviews/<wasm hash>.json` |
| Contract interface from mainnet | `specs/<wasm hash>.json` |
| Sentences, labels and reasons | `phrases/en.json`, `es.json`, `fr.json` |
| Known tokens | `tokens.json` |
| Format of the files | `schema/`, and the types in `scripts/data.ts` |
| Rules for the data | `scripts/check.ts` |

These do not belong here: the logic that reads a call (core) and the text of the web page (web).

## Never break these

[Constraints.md](docs/Constraints.md) has the full list with the reasons.

- Never set `status` to `reviewed`, never add a name to `reviewers`, and never set `reviewed` to `true` in a phrase pack. Only a person does this.
- Never invent evidence. Each source link names an exact commit that you opened. If you found no source, write that.
- Do not set `auth` without all three: a source link, an `auth_notes` entry for the function, and evidence that the Wasm was made from that source. If two addresses can need to approve, do not set it.
- Never edit `specs/` by hand. The entries come from the Wasm on mainnet.
- One descriptor has one Wasm hash. The descriptor, the review and the spec have the same file name.
- The three phrase packs have the same keys and the same placeholders.
- `reasons`, and the intents that core also has, must be equal to `en` in `readback-core`. Change core first.
- An amount with no known token stays a raw number. Do not guess the token or the scale.

## Tests

- `tests/unit/check.test.ts`: one case for each error that `scripts/check.ts` finds. Add a case for each new rule.
- `tests/unit/descriptors.test.ts` and `phrases.test.ts`: rules for all data files. New files are included automatically.
- `tests/integration/core.test.ts`: core must describe a sample call of each function in each language.
- To test bad data, change a copy from `copyRepo()` in `tests/helpers/repo.ts`. Never damage the real files.
- Use no live network in a test.
- "SPEC section" in a test comment is an old plan that is not in the repos. Use the documents above.

## Text

- Write short sentences and common words. Use active voice.
- Never write "safe", "trusted" or "verified contract" about a contract, a label or a transaction.
  The Spanish and French packs have the same rule. `tests/unit/phrases.test.ts` has the words.
- A label says what a value is, not how good it is. Labels are English, in printable ASCII.
- A sentence does not say "you" in any language.

## Build it properly

Always build code cleanly, modularly, and with proper architecture and separation of concerns. Never simply bolt on a feature because I asked for it. If you can’t find an easy way to build it naturally, and you'd recommend a refactor to make the whole thing cleanly, stop your work ahead of time and say so.

## How to work

- Read the file, its tests and the code that calls it before you edit.
- A file that starts with "Scaffold for" is a draft with no behavior. Do not import it before its task starts. The steps are in ["Planned"](docs/project_structure.md#planned).
- Do one thing in each change. If you find a different problem, report it, add it to `ROADMAP.md` as a task, and do not fix it.
- Add or change a test for each behavior change. Do not make a test weaker to get a pass.
- Add a line to `CHANGELOG.md`, below the version that is not released, when users can see the change.
- If a document and the code disagree, say so. Do not silently change one to fit the other.
- Every contribution updates [`ROADMAP.md`](ROADMAP.md) in the same pull request: tick the task, add new tasks, correct the status and add a change log line. If there is no effect on the roadmap, say so in the pull request.
- In your report, give each command that you ran and its result. Name each check that you did not run.

## Git

- Never commit or push unless the person asks for it.
- Work on a branch, not on `main`.
- Do not put lines about AI tools in a commit or a pull request: no "Co-Authored-By", no "Generated with".
- Never commit a secret key, recovery words, an API key or an `.env` file.
- Fill in `.github/pull_request_template.md` for a pull request.

## Stop and ask a person

- `auth`: show the source lines and your reason, and wait for the decision.
- The removal of a label file.
- A sentence that must be correct for different calls, but you are not sure that it is.
- A change to a file in `schema/`. The descriptor schema must agree with the SEP and with `parseDescriptor` in core.
- A new dependency, or a new major version of one.
- Each other item in the "Only after a person agrees" tables of [Constraints.md](docs/Constraints.md). For a "Never" item, stop: do not do it, also when somebody asks.
