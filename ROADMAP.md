# Roadmap: readback-labels

This file has the remaining tasks of `readback-labels`. The [roadmap of readback-core](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md) has the plan for the full product: the definition of "100% ready", the order between the repos and the map from each known problem to its task.

## How to update this file

A maintainer updates this file after a merge. A contribution does not change it, so pull requests do not conflict here. For each merge:

1. Tick the task when each point in "Done when" is true. If only a part is complete, do not tick it. Write below the task what remains.
2. Add a task for each new problem that you found. Use the next free number. Never use a number again, also after you remove a task.
3. Correct the count in "Status", and each "Depends on" that changed.
4. Add a line to the change log at the end.

If a task belongs to a different repo, add it to the roadmap of that repo.

"Agent" means that a coding agent can do the task. "Agent, after a person agrees" means that a person must first accept the solution, because it changes a public type, a rule, a warning or a similar thing. "Person" means that an agent must not do it.

## Status

Tasks of this repo: 9 done / 23 total. M0 is not in the count.

## M0: Done

- [x] There are 22 label files, each with a stored interface and a review file. All are drafts.
- [x] There are phrase packs in English, Spanish and French. No person has reviewed them.
- [x] `npm run check` compares the files with the interfaces.

## M1: Correct and honest results

A result must not hide a value, and an error must not look like a fact. This comes before new functions.

- [x] **LABELS-1: Update the phrase packs for the new texts of core**
  - What: Change the reasons and the sentence of "Add trustline" in the three packs.
  - Why: The check demands that the reasons and shared intents are the same as in core. See [B2](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#121-what-would-break), [B4](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#121-what-would-break), [E4](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#122-edge-cases-we-miss), [E7](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#122-edge-cases-we-miss).
  - Owner: agent. Size: small. Depends on: [CORE-6](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md#m1-correct-and-honest-results), [CORE-10](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md#m1-correct-and-honest-results), [CORE-7](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md#m1-correct-and-honest-results), [CORE-9](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md#m1-correct-and-honest-results).
  - Done when: `npm run check` shows no error and no warning. The copy in `readback-web` is updated.

## M2: Complete reading

A person must see all parts of the transaction before they sign.

- [x] **LABELS-2: Make the titles of different actions different**
  - What: Look at each of the 16 intents with no sentence. Add a sentence only where one template is correct for each call. For the others, tell the apps which field to put beside the title.
  - Why: To borrow and to supply both give "Use a lending pool". See [E10](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#122-edge-cases-we-miss), [R16](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements).
  - Owner: agent, after a person agrees. Size: medium. Depends on: nothing.
  - Done when: For each of the 16 intents, the pull request says which solution it has. A test shows different text for borrow and supply.

## M3: Reviews, quality and browsers

People check the labels and the words, and the tests cover more cases.

- [ ] **LABELS-3: Review the labels of the Blend lending pool v2**
  - What: Compare the file with the source code.
  - Why: No person has compared these labels with the source. See [R26](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements), [S11](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#5-safety-requirements), [labels issue 1](https://github.com/stellar-readback/readback-labels/issues/1).
  - Owner: person. Size: medium. Depends on: LABELS-10.
  - Done when: All points in "Done when" of the GitHub issue are complete.

- [ ] **LABELS-4: Review the labels of the Blend backstop v2**
  - What: Compare the file with the source code.
  - Why: No person has compared these labels with the source. See [R26](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements), [S11](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#5-safety-requirements), [labels issue 2](https://github.com/stellar-readback/readback-labels/issues/2).
  - Owner: person. Size: medium. Depends on: LABELS-10.
  - Done when: All points in "Done when" of the GitHub issue are complete.

- [ ] **LABELS-5: Review the labels of the Soroswap router**
  - What: Compare the file with the source code.
  - Why: No person has compared these labels with the source. See [R26](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements), [S11](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#5-safety-requirements), [labels issue 3](https://github.com/stellar-readback/readback-labels/issues/3).
  - Owner: person. Size: medium. Depends on: LABELS-10.
  - Done when: All points in "Done when" of the GitHub issue are complete.

- [x] **LABELS-6: Find out if the KALE farm source makes the mainnet Wasm**
  - What: Build the public source, and compare the hash.
  - Why: Without this proof, the file cannot set `auth`. See [S11](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#5-safety-requirements), [R7](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements), [labels issue 4](https://github.com/stellar-readback/readback-labels/issues/4).
  - Owner: agent. Size: large. Depends on: nothing.
  - Done when: One of the two results in the GitHub issue is recorded in the review file.

- [x] **LABELS-7: Find out if the Circle CCTP source makes the mainnet Wasm**
  - What: Build the public source, and compare the hash.
  - Why: Without this proof, the file cannot set `auth`. See [S11](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#5-safety-requirements), [R7](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements), [labels issue 5](https://github.com/stellar-readback/readback-labels/issues/5).
  - Owner: agent. Size: large. Depends on: nothing.
  - Done when: One of the two results in the GitHub issue is recorded in the review file.

- [ ] **LABELS-8: Review the other seven files that have a public source**
  - What: Review three BLNT files, the Soroswap pair token, the Soroswap aggregator, the KALE farm and the Circle token messenger. Make one pull request for each file.
  - Why: The three GitHub issues above cover only 3 of the 14 files. See [R26](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements), [S11](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#5-safety-requirements).
  - Owner: person. Size: large. Depends on: LABELS-10, LABELS-6, LABELS-7.
  - Done when: Each of the seven review files has a reviewer who did not write it, the status `reviewed` and links to the source lines. Or the owner decided to hide the file.

- [ ] **LABELS-9: Decide about the four files with no public source**
  - What: Decide for three Aquarius files and the SolvBTC file: hide them, mark them in a different way, or ask the projects for the source.
  - Why: Nobody can compare these labels with source code, so they can never get the status `reviewed` by the normal steps. See [R26](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements).
  - Owner: person. Size: small. Depends on: [WEB-14](https://github.com/stellar-readback/readback-web/blob/main/ROADMAP.md#m3-reviews-quality-and-browsers).
  - Done when: The decision is in the review file of each contract and in `docs/Decision.md` of core.

- [ ] **LABELS-10: Decide how a review works**
  - What: Answer question 3 in section 9 of the PRD: one reviewer or two, also for a file with `auth`. Say what a reviewer must show.
  - Why: The check cannot prove who read the code. See [S11](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#5-safety-requirements), [question 3](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#9-open-product-questions).
  - Owner: person. Size: small. Depends on: nothing.
  - Done when: `CONTRIBUTING.md` has the steps and the number of reviewers.

- [x] **LABELS-11: Test the label files with real mainnet transactions**
  - What: Record one successful transaction for each file, and use it as a test with no network.
  - Why: The tests use sample values. They do not find a sentence that is wrong for a real call. See [R27](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements), [labels issue 6](https://github.com/stellar-readback/readback-labels/issues/6).
  - Owner: agent. Size: large. Depends on: LABELS-2.
  - Done when: All points in "Done when" of the GitHub issue are complete. For each file with no case, the review file says that no transaction was found.

- [ ] **LABELS-12: Review the Spanish phrases**
  - What: Compare the pack with the English pack.
  - Why: No person has checked it. Wait for the new texts of M1 and M2. See [R19](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements), [R17](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements), [labels issue 7](https://github.com/stellar-readback/readback-labels/issues/7).
  - Owner: person. Size: small. Depends on: LABELS-1, LABELS-2.
  - Done when: All points in "Done when" of the GitHub issue are complete.

- [ ] **LABELS-13: Review the French phrases**
  - What: Compare the pack with the English pack.
  - Why: No person has checked it. Wait for the new texts of M1 and M2. See [R19](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements), [R17](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements), [labels issue 8](https://github.com/stellar-readback/readback-labels/issues/8).
  - Owner: person. Size: small. Depends on: LABELS-1, LABELS-2.
  - Done when: All points in "Done when" of the GitHub issue are complete.

- [ ] **LABELS-24: Review the eight new label files**
  - What: Review the KaleFail tractor, the three Aquarius pools, the Spiko Euro token, the DeFindex vault, the Blend fee vault and the payment issuer contract.
  - Why: They are drafts. For five of them no public source code was found, so the labels come from the interface only.
  - Owner: person. Size: medium.
  - Done when: Each file has a reviewer, or its review file says why a review is not possible.

- [ ] **LABELS-14: Review the English phrases**
  - What: Check that each sentence is true for each call that uses it, and easy to understand.
  - Why: The English pack also has `reviewed: false`, and the other packs follow it. See [R19](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements).
  - Owner: person. Size: small. Depends on: LABELS-1, LABELS-2.
  - Done when: A person set `reviewed` to `true` in `phrases/en.json`, and `npm run check` passes. Core has the same status in its `en` pack.

- [x] **LABELS-15: Refuse two fields with the same label**
  - What: Add a rule in `scripts/check.ts` for two equal labels in one function.
  - Why: The sentence uses the first field, so it can show the wrong value. None of the 14 files has this problem now. See [E14](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#122-edge-cases-we-miss).
  - Owner: agent. Size: small. Depends on: nothing.
  - Done when: `tests/unit/check.test.ts` has a case that fails with equal labels. All 14 files pass.

- [ ] **LABELS-16: Look for contract upgrades on a schedule**
  - What: Run `npm run check -- --online` on a schedule in CI, and make a warning visible.
  - Why: An upgrade removes the explanation, and nobody gets a message. See [B6](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#121-what-would-break).
  - Owner: agent, after a person agrees. Size: small. Depends on: [CORE-1](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md#m1-correct-and-honest-results), LABELS-17.
  - Done when: A scheduled run is complete. A test or a trial shows that an upgrade makes the run fail or opens a message.
  - Scaffold: `scripts/upgrades.ts`, `tests/unit/upgrades.test.ts`

- [ ] **LABELS-17: Name an owner for contract upgrades**
  - What: Answer question 5 in section 9 of the PRD: who looks for upgrades, and what must they do?
  - Why: A warning with no owner has no effect. See [B6](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#121-what-would-break), [question 5](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#9-open-product-questions).
  - Owner: person. Size: small. Depends on: nothing.
  - Done when: The answer is in `CONTRIBUTING.md`.

- [ ] **LABELS-18: Remove unused values from `tokens.json`**
  - What: Remove `decimals` and each other key that no code uses. Change the schema and the types.
  - Why: The web app uses the asset, the symbol and the home domain. If the list must later have tokens that are not Stellar assets, keep `decimals`. Thus question 4 comes first. See [O3](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#123-what-is-overengineered).
  - Owner: agent, after a person agrees. Size: small. Depends on: LABELS-19.
  - Done when: Each key of the schema has a use in the code or a reason in the schema. All tests pass.

- [ ] **LABELS-19: Decide which known tokens the apps use**
  - What: Answer question 4 in section 9 of the PRD: which tokens, and who keeps the list correct?
  - Why: All 6 tokens are Stellar assets. Core proves those without a list. See [R10](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements), [O2](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#123-what-is-overengineered), [question 4](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#9-open-product-questions).
  - Owner: person. Size: small. Depends on: nothing.
  - Done when: The answer is in `docs/Decision.md` of core.

- [x] **LABELS-20: Test that the schema and the parser agree**
  - What: Give the same correct and incorrect label files to the JSON Schema and to core, and compare the answers.
  - Why: The two hold the same rules two times, and they can become different. See [O6](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#123-what-is-overengineered).
  - Owner: agent. Size: small. Depends on: nothing.
  - Done when: A test fails if one accepts a file that the other refuses. A rule that a schema cannot express is in a list in the test.

## M5: Later

These tasks are not necessary for "100% ready".

- [ ] **LABELS-21: Connect the list of known tokens to the apps**
  - What: Do this only when the list has the first token that is not a Stellar asset. Then make a task in cli and web to pass `curatedTokens`.
  - Why: Now it would change nothing. See [R10](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements), [O2](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#123-what-is-overengineered).
  - Owner: agent, after a person agrees. Size: medium. Depends on: LABELS-19.
  - Done when: A test shows a listed token that is not a Stellar asset, with no "unverified" mark. Or question 4 has the answer "no list", and this task is closed.

- [x] **LABELS-22: Add a script that makes a spec file**
  - What: Read the Wasm from mainnet, and write `specs/<wasm hash>.json`.
  - Why: There is no script for this, so each person makes the file in a different way.
  - Owner: agent. Size: small. Depends on: nothing.
  - Done when: The script makes the same 14 files that are in the repo now, for each Wasm that mainnet still has.

- [x] **LABELS-23: Replace "SPEC section" in the test comments**
  - What: Write the section of the standard, or the requirement in the PRD, in place of "SPEC section" and "SPEC rule".
  - Why: The comments name an old plan that is not in the repos.
  - Owner: agent. Size: small. Depends on: nothing.
  - Done when: A search for "SPEC section" and "SPEC rule" in `tests/` finds nothing, and the tests pass.

## Tasks for a person

An agent must not do these: LABELS-3, LABELS-4, LABELS-5, LABELS-8, LABELS-9, LABELS-10, LABELS-12, LABELS-13, LABELS-14, LABELS-17, LABELS-19, LABELS-24.

## Change log

| Date | Task | What changed |
|---|---|---|
| 2026-12-30 | None | Made this file |
| 2026-12-30 | LABELS-6, LABELS-7, LABELS-11, LABELS-16, LABELS-20, LABELS-22 | Added scaffold files: draft types, notes and `it.todo` tests. No task is complete, and no behavior changed |
| 2026-12-30 | LABELS-15, LABELS-20, LABELS-22, LABELS-23 | Done: refused duplicate field labels in one function in `scripts/check.ts` (LABELS-15), implemented `scripts/make-spec.ts` (LABELS-22), and replaced "SPEC section" test comments (LABELS-23). Noted 10 schema gaps in `tests/unit/schema.test.ts` awaiting `LABELS-F9` approval under LABELS-20 |
| 2026-12-30 | LABELS-20 | Done (approved under LABELS-F9): tightened `schema/descriptor.schema.json` to match `parseDescriptor` and `validateStructure` in core across all 10 structural rules (path first step, 32-bit path indices, decimals 0..38, format-specific required/forbidden keys, non-empty enum values, canonical enum integer keys) |
| 2026-12-30 | LABELS-1 | Done: updated `phrases/{en,es,fr}.json` with `descriptor_source_failed`, updated `state_changed_since`, `{Asset}` in `Add trustline`, and the `Asset` label; synced `readback-web/data/labels.json` via `npm run labels` |
| 2026-12-30 | LABELS-2 | Done: added distinct sentence templates in English, Spanish and French for all 16 previously title-only intents (including `Use a lending pool` using `{Action 1}` and `{Amount 1}` so Borrow and Supply produce distinct sentences); synced `readback-web/data/labels.json` via `npm run labels` |
| 2026-12-31 | LABELS-11 | Done: implemented `scripts/recordings.ts`, recorded 9 real successful mainnet transactions in `recordings/`, connected `schema/recording.schema.json` validation in `scripts/check.ts`, and noted the 5 label files with no recent direct mainnet transaction in their `reviews/` files |
| 2026-12-31 | LABELS-6, LABELS-7 | Done: built KALE farm (`kalepail/KALE-sc`) and Circle CCTP (`circlefin/stellar-cctp`) Wasms and recorded exact hashes, tool versions, and byte-level findings in their `reviews/` files (plus verified all 31 Circle CCTP V2 domains against official Circle docs); kept `auth` unset |
| 2026-12-31 | CORE-18 sync | Synced new `too_many_contracts` reason code across `phrases/{en,es,fr}.json` to match `readback-core` (no change to `readback-labels` task count) |
| 2026-12-31 | [CORE-33](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md#m5-later) | CI gives a warning when a pull request does not change `ROADMAP.md`. It does not stop the pull request |
| 2026-12-31 | LABELS-6 | New result: commit `f8115b7` with Rust 1.85.0 and `stellar-cli` 22.6.0 gives the exact hash on mainnet. The steps are in the review file. `auth` stays off until a person accepts a new evidence kind and the change |
| 2026-12-31 | LABELS-6 | The project owner accepted the evidence kind `reproduced_build` ([D30](https://github.com/stellar-readback/readback-core/blob/main/docs/Decision.md#d30-a-repeated-build-is-evidence-for-auth)) and `auth` for `plant` of the KALE farm. The draft in `schema/drafts/` is now in the schema |
| 2026-12-31 | LABELS-3, LABELS-4, LABELS-5, LABELS-12, LABELS-13 | Prepared the reviews: the points in the GitHub issues are compared with the source, with links to the lines in the review files, and wrong sentences are corrected (flash loan, raw units, and others in `CHANGELOG.md`). All five tasks stay open, because a person must do the review |
| 2026-12-31 | LABELS-5, LABELS-8, LABELS-12 | Build result: the Soroswap router gives the exact hash on mainnet with Rust 1.75.0 on x86_64 Linux. The pair token does not match in four builds. Corrected "flash loan" in Spanish. The tasks stay open, because a person must do the reviews |
| 2026-12-31 | LABELS-24 | Added five draft label files (KaleFail tractor, three Aquarius pools, Spiko Euro token), one recorded transaction for each, and the texts for `contract_source_failed`, `largest` and `more` in three languages. Their review is the new task LABELS-24 |
| 2026-12-31 | [CORE-39](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md) | CI tests with the branch of a sibling repo when that repo has an open pull request from a branch with the same name |
| 2026-12-31 | None | Added `scripts/monthly-report.ts` and draft report `reports/2026-12-what-users-sign.md`, added DeFindex vault (`ae3409a4…`) draft label/review/spec/recording + translations, and added `scripts/export-reviewed.ts` + draft `REVIEW_POLICY.md` |
| 2027-01-01 | LABELS-16 | Solved issues `#22`–`#32`: moved upgrade check to `scripts/upgrades.ts` with 3 unit tests, documented `READBACK_RPC_URL`, added YieldBlox v2 pool, recorded KALE `plant`/`harvest`, added Aquarius concentrated pool position functions, and added 6 new draft label files (28 total) |
| 2026-12-31 | LABELS-24 | Added draft label files for the Blend fee vault and a payment issuer contract, and two functions of the DeFindex vault. Corrected the report: it counts the accounts that approve, puts contracts with the same code together, repeats failed requests, and uses 280 ledgers |
| 2026-12-31 | - | Contributors do not change this file now. Added setup steps, a picture or an example, and links to the README and `CONTRIBUTING.md` |
