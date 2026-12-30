# Drafts of schema changes

Scaffold for LABELS-6 and LABELS-7. Task: [ROADMAP.md](../../ROADMAP.md#m3-reviews-quality-and-browsers).

What belongs here: proposals for a change of a schema. A person must agree before the real schema changes.

## A build that a person repeated

`source.evidence.kind` in `review.schema.json` has four values: `attestation`, `listed_by_project`, `not_proven` and `no_public_source`. None of them says that a person built the source and got the same Wasm hash.

Draft: a new value `reproduced_build`. These facts are then necessary for another person to repeat the build:

| Fact | Example of the form |
|---|---|
| Repository and commit | A link that has the full commit hash |
| Build command | One line |
| Versions of the compiler and the build tool | Text |
| Hash of the result | It must be the same as `wasm_hash` |

Open questions:

- Are these facts new keys, or text in `note`?
- `scripts/check.ts` permits `auth` only with sufficient evidence. Is `reproduced_build` sufficient?
- Who repeats the build: one person, or two?
