# Changes

## 0.1.0 (not released)

- 22 draft label files for mainnet contracts, with a review file for each one.
- Phrases in English, Spanish and French. No person has reviewed them.
- 6 known tokens.
- `npm run check` refuses two fields with the same label in one function.
- `scripts/make-spec.ts` reads a contract Wasm from RPC and writes `specs/<wasm hash>.json`.
- `schema/descriptor.schema.json` matches all structural rules of `parseDescriptor` and `validateStructure` in `stellar-readback`.
- Updated English, Spanish and French phrase packs for `descriptor_source_failed`, `state_changed_since`, and `{Asset}` in `Add trustline`.
- Added distinct sentence templates in English, Spanish and French for all 16 previously title-only intents, including `{Action 1}` and `{Amount 1}` for lending pool calls.
- Recorded 9 real successful mainnet transactions in `recordings/`, implemented `scripts/recordings.ts`, and validated recordings against `schema/recording.schema.json` in `scripts/check.ts` (noting the 5 label files with no recent direct mainnet transaction in their `reviews/` files).
- Recorded Wasm build reproducibility findings for KALE farm (`LABELS-6`) and Circle CCTP token messenger (`LABELS-7`), plus Circle CCTP V2 destination domain verification, in their `reviews/` files.
- Added `too_many_contracts` reason text to `phrases/en.json`, `phrases/es.json`, and `phrases/fr.json` matching `stellar-readback` (`CORE-18`).
- A permission for `plant` of the KALE farm now has labels. A build of the public source gives the exact hash on mainnet, and the review file has the steps.
- New evidence kind `reproduced_build`, for a build that another person can repeat. `npm run check` compares its hash and its commit.
- Corrected the sentence for `flash_loan` of the Blend lending pool in three languages. It said "for one transaction", but the part that is not repaid stays as a debt.
- The sentence for a lending pool now says that it shows action 1. The reward sentence of the Blend backstop now says that the rewards go into the backstop.
- Nine sentences in each language now say "raw units" beside a raw amount. Before, 88176386464658 raw units looked like that number of shares.
- Corrected "Spender" in French, and a missing "backstop" in one Spanish and one French sentence.
- The Soroswap router has the evidence kind `reproduced_build`: a build on x86_64 Linux gives the exact hash on mainnet. The build of the Soroswap pair token does not match yet.
- Spanish now says "préstamo flash" for a flash loan. "Préstamo instantáneo" is a common name for a fast personal loan.
- Five new draft label files: KaleFail tractor, three Aquarius pools and the Spiko Euro token, each with a recorded mainnet transaction.
- The sentence of a lending pool call shows all actions. `npm run check` compares the repeated text between languages.
- Added `scripts/monthly-report.ts` and the first draft report (`reports/2026-12-what-users-sign.md`) from 280 mainnet ledgers. It has totals only, and no account addresses.
- Added a draft label file, review file, spec, phrase translations, and recorded mainnet transaction for the DeFindex vault (`ae3409a4…`), with the functions `report` and `lock_fees`.
- Added `scripts/export-reviewed.ts` (strictly refuses drafts) and draft `REVIEW_POLICY.md`.
- Two new draft label files: Blend fee vault, and a payment issuer contract whose name is not known.
- Simpler rules for contributors: one block of setup commands, and no change of `ROADMAP.md` in a pull request.
- Solved issues `#22`–`#32`: added YieldBlox v2 pool to Blend v2 review (`#22`), added draft labels/reviews/specs/translations for Comet BLND:USDC pool (`#23`), Blend v1 pools (`#24`), SoroCredit coordinator (`#25`), tipping contract (`#26`), prepaid recurring-charge account (`#27`), and deposit contract with receiver IDs (`#28`); added position functions to Aquarius concentrated pool (`#29`); recorded real mainnet calls including KALE `plant`/`harvest` (`#30`); moved upgrade checks to `scripts/upgrades.ts` with unit tests (`#31`); documented `READBACK_RPC_URL` in `README.md` (`#32`).
