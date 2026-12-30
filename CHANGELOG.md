# Changes

## 0.1.0 (not released)

- 14 draft label files for mainnet contracts, with a review file for each one.
- Phrases in English, Spanish and French. No person has reviewed them.
- 6 known tokens.
- `npm run check` refuses two fields with the same label in one function.
- `scripts/make-spec.ts` reads a contract Wasm from RPC and writes `specs/<wasm hash>.json`.
- `schema/descriptor.schema.json` matches all structural rules of `parseDescriptor` and `validateStructure` in `stellar-readback`.
- Updated English, Spanish and French phrase packs for `descriptor_source_failed`, `state_changed_since`, and `{Asset}` in `Add trustline`.
