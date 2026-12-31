# Review policy for `readback-labels` (Draft)

Status: Draft for project owner approval ([LABELS-10](ROADMAP.md)).

## 1. Who can review

- A reviewer must be a person who did **not** write the label file.
- An automated tool or AI agent never sets `status` to `"reviewed"` and never adds a name to `reviewers`.
- For files without `auth`: **1 independent reviewer** is required.
- For files that set `auth` on any function: **2 independent reviewers** are recommended (1 minimum for initial release if approved by the project owner), and every reviewer must verify the `auth` source lines independently.

## 2. What a reviewer checks

Before changing `status` from `"draft"` to `"reviewed"` and adding their public name to `reviewers`, the reviewer checks all of the following:

1. **Source & build evidence:**
   - Open the exact commit URL in `source.url`.
   - Confirm `source.evidence.kind` matches the real proof (`attestation`, `reproduced_build`, `listed_by_project`, `not_proven`, or `no_public_source`).
   - Confirm `auth` is set **only** when `source.evidence.kind` proves the mainnet Wasm matches the source (`attestation`, `reproduced_build` or `listed_by_project`). `npm run check` refuses `auth` for the other two kinds.
2. **Every labelled function and field:**
   - Compare every `intent`, `path`, `label`, `format`, `token`, `decimals`, `values`, `true`/`false` against the contract source.
   - Verify minimum vs maximum labels, token path references, and timestamp/duration units.
   - Confirm no label uses forbidden trust claims (`"safe"`, `"trusted"`, `"verified contract"`).
3. **`auth` checks (when present):**
   - Confirm the function calls `require_auth()` (or `require_auth_for_args()`) on **only** the single address at `auth`, using the function's own arguments.
   - Confirm `auth_notes` links the exact source lines for every function setting `auth`.
4. **Offline and online checks:**
   - Run `npm run check -- --online` and `npm test`.
   - Check the recorded mainnet transaction in `recordings/` (when present) and verify the English sentence matches what moved on-chain.

## 3. How a review is revoked

A label file's `status` returns to `"draft"` (or the file is replaced) when:

- A contract upgrades to a new Wasm hash (the old hash stays valid only for the old Wasm; the new Wasm needs a new label file and fresh review).
- A defect report shows a misleading label, wrong token reference, or wrong `auth` claim.
- A reviewer withdraws their review.

## 4. Exporting reviewed files

Use `scripts/export-reviewed.ts` to produce a feed containing only `status === "reviewed"` entries:

```sh
node scripts/export-reviewed.ts --out dist/reviewed.json
```

The exporter strictly refuses any `draft` file requested by hash and omits all drafts from full exports.
