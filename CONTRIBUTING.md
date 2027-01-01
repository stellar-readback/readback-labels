# How to help

Thank you for your interest. Small changes are welcome, and corrections of words are as useful as code.

1. Choose an open issue, and write a comment that you want to do it. A maintainer gives it to you. For a small correction, no issue is necessary. For a large change with no issue, open one before you start.
2. Fork this repo, and make your change on a branch.
3. Run the checks below.
4. Open a pull request. Say what you changed and how you checked it.

A [malware check](https://github.com/stellar-readback/readback-core/blob/main/security/README.md) reads each pull request. If it says that a maintainer must look at a place, you do not need to do anything.

You do not need to change `ROADMAP.md`. A maintainer updates it after the merge, so pull requests do not conflict there. If you find a different problem, open an issue for it.

If something is not clear, ask in the issue.

For the place of each file, see [project structure](docs/project_structure.md). If you use an AI agent, it must follow [AGENTS.md](AGENTS.md) and [Constraints.md](docs/Constraints.md).

## Set up

You need Node 22.18 or later. This repo uses `readback-core`, and the two folders must be in the same parent folder. If `readback-core` is not there, you see `Cannot find module 'stellar-readback'`.

```sh
git clone https://github.com/stellar-readback/readback-core
git clone https://github.com/<your name>/readback-labels
cd readback-core && npm ci && npm run build && cd ..
cd readback-labels && npm ci
```

## Checks

```sh
npm run build
npm run typecheck
npm run lint
npm test
```

## Add a contract

1. Make a draft: `readback init --contract <id>` (in `readback-cli`), or use the label editor in `readback-web`.
2. Save it as `descriptors/<wasm hash>.json`.
3. Add `specs/<wasm hash>.json` and `reviews/<wasm hash>.json`. Copy the form of an existing file. The status is `draft`.
4. Add each new intent and label to all files in `phrases/`.
5. Run `npm run check -- --online`.

## Set `auth`

`auth` states that a function asks one address to approve, with its own arguments, and asks no other address. Read the source code. Link the exact commit in the review file, and write what you saw in `auth_notes`. If two addresses can need to approve, do not set `auth`. If you have no proof that the Wasm on the network was made from that source, do not set `auth`. The check refuses it.

## Review a label file

A reviewer is a person who did not write the file. Read the source code, compare it with the labels, and look for proof that the code on the network comes from that source. Then add your public name to `reviewers` and change the status to `reviewed`.

## Words

- Use short, common words. Say what the function does, not how good it is.
- Do not write "safe", "trusted" or "verified contract".
- Labels are in English, with printable ASCII characters only. Translations are in `phrases/`.

Add a test when you change behavior. Add a line to `CHANGELOG.md` when users can see the change. Your contribution has the Apache-2.0 license.
