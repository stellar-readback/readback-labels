# How to help

Thank you for your interest. Small changes are welcome, and corrections of words are as useful as code.

1. Look at [ROADMAP.md](ROADMAP.md) and the open issues, or open one. For a large change, open an issue before you start.
2. Make your change on a branch.
3. Run the checks below.
4. Update [ROADMAP.md](ROADMAP.md) in the same pull request. Tick the task, add new tasks that you found, correct the status and add a line to the change log. If there is no effect on the roadmap, say so in the pull request.
5. Open a pull request. Say what you changed and how you checked it.

For the place of each file, see [project structure](docs/project_structure.md). If you use an AI agent, it must follow [AGENTS.md](AGENTS.md) and [Constraints.md](docs/Constraints.md).

## Checks

```sh
npm run build
npm run typecheck
npm run lint
npm test
```

This repo uses `readback-core` through `file:../readback-core`. Put the two repos in one parent folder. CI does the same: it checks out `readback-core` from the same GitHub owner into a folder beside this one.

## Add a contract

1. Make a draft: `readback init --contract <id>` (in `readback-cli`), or use the label editor in `readback-web`.
2. Save it as `descriptors/<wasm hash>.json`.
3. Add `specs/<wasm hash>.json` and `reviews/<wasm hash>.json`. Copy the form of an existing file. The status is `draft`.
4. Add each new intent and label to all files in `phrases/`.
5. Run `npm run check -- --online`.
6. Add a task for the review of the new file to [ROADMAP.md](ROADMAP.md).

## Set `auth`

`auth` states that a function asks one address to approve, with its own arguments, and asks no other address. Read the source code. Link the exact commit in the review file, and write what you saw in `auth_notes`. If two addresses can need to approve, do not set `auth`. If you have no proof that the Wasm on the network was made from that source, do not set `auth`. The check refuses it.

## Review a label file

A reviewer is a person who did not write the file. Read the source code, compare it with the labels, and look for proof that the code on the network comes from that source. Then add your public name to `reviewers` and change the status to `reviewed`. Tick the review task in [ROADMAP.md](ROADMAP.md).

## Words

- Use short, common words. Say what the function does, not how good it is.
- Do not write "safe", "trusted" or "verified contract".
- Labels are in English, with printable ASCII characters only. Translations are in `phrases/`.

Add a test when you change behavior. Add a line to `CHANGELOG.md` when users can see the change. Your contribution has the Apache-2.0 license.
