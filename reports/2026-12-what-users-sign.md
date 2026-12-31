# What Stellar users sign (2026-12-31)

Draft report. Publishes totals only; no account addresses are included.

## Method and sample

- Network: mainnet
- Sampled ledgers (14): `66170273, 66178913, 66187553, 66196193, 66204833, 66213473, 66222113, 66230753, 66239393, 66248033, 66256673, 66265313, 66273953, 66282593`
- Transactions scanned: 3210
- Automatic-account rule: an account is grouped as automatic if it signs calls in at least 3 sampled ledgers or signs at least 10 calls in the sample.
- Limits: sampled ledgers only; RPC gives current contract state (pre-sign mode, no `asOfLedger`); account classification is a heuristic, not proof of identity.

## Summary totals

| Group | Calls | Unique signers | Human signers | Automatic signers | Full | Partial | Not explained |
|---|---:|---:|---:|---:|---:|---:|---:|
| All contract calls | 1106 | 946 | 928 | 18 | 328 (29.7%) | 712 (64.4%) | 66 (6.0%) |
| Without KALE | 42 | 32 | 28 | 4 | 15 (35.7%) | 3 (7.1%) | 24 (57.1%) |
| Only KALE | 1064 | 914 | 900 | 14 | 313 (29.4%) | 709 (66.6%) | 42 (3.9%) |

## Signer concentration (without KALE)

- Unique signers: 32
- Distinct contracts called: 24
- Contracts covering 50% of unique signers: **5**
- Contracts covering 80% of unique signers: **16**

## Top contracts by unique non-automatic signers (without KALE)

| Rank | Contract | Wasm hash | Label | Human signers | All signers | Calls | Explained | Top functions |
|---:|---|---|---|---:|---:|---:|---:|---|
| 1 | `CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75` | `n/a` | None | 7 | 7 | 7 | 7 | `transfer`, `approve` |
| 2 | `CBQDHNBFBZYE4MKPWBSJOPIYLW4SFSXAXUTSXJN76GNKYVYPCKWC6QUK` | `b369fb31aea7…` | Aquarius router | 3 | 3 | 3 | 3 | `swap_chained`, `swap_split` |
| 3 | `CA2CFAV4US5TF3MMO6OE3BFTVYNV4G7PIQDCU43CENAGTY36MEQEPHTI` | `e07b80980ad8…` | None | 2 | 2 | 3 | 0 | `set_prices` |
| 4 | `CBBMQBNHB2FYVZYV7VNHOJHUMTFJLR4PUMRVQYNW6RHIKZO2NQMIBUCV` | `ea1bcc8e68fd…` | Aquarius concentrated pool | 2 | 2 | 2 | 2 | `swap` |
| 5 | `CD5D72H4BGH5UNXUOPGCTK4WK5OJFJIK5UQLE4L3JLAPRUQYOACNFAVG` | `d7bd58e8ced0…` | None | 2 | 2 | 2 | 0 | `t` |
| 6 | `CAQODUH4XNX2NTFVACRMO4UR7MA5RLSZA5ZQTHILQYGYYCFQ3LUATIGM` | `ba2e2579b70b…` | Aquarius pool | 1 | 1 | 1 | 1 | `swap` |
| 7 | `CASCOPETQOWD345ZXVCIM5MCH5KOX4COKTZQIRGMISR5DHCV5SW5SLMQ` | `54eabcc15174…` | None | 1 | 1 | 1 | 0 | `push_pyth_lazer` |
| 8 | `CAYEDQP77XRVCJU47XYI23W5JQSHI72Q2SNAO3HVLY7OKB36JQRM2HQ2` | `3078e41dcd71…` | None | 1 | 1 | 1 | 0 | `transfer_to_destination` |
| 9 | `CBEHSPSGKAEPEDBWW47G3WWU3PGNCWKUXBU47ZVO6Q3G57WCTUZI6L6S` | `f71b356c4800…` | None | 1 | 1 | 1 | 0 | `revoke_signer` |
| 10 | `CBOOCGZSVRSZFRE4U2NWR2B4RXYVJWRCBTGOUD2JPI2TDJPWMTJX7FZP` | `83bf0a7fbe15…` | Spiko Euro token (eurSAFO) | 1 | 1 | 1 | 1 | `safe_transfer` |
| 11 | `CBVLXQ7PP5CCZ6DK2IY6FQFHYXGTR5J3CY74COIZ5VNMRDZLIYDZWBMT` | `ea176d513db5…` | None | 1 | 1 | 1 | 0 | `log_execution` |
| 12 | `CCEO3LOPBEOXSDFTOG4XF3WW46DA35CVF3NIVXQRQI7SKJDVLV75UG4Q` | `2a32a9cb32f4…` | None | 1 | 1 | 1 | 0 | `gswap` |
| 13 | `CCM23MFAJHDWUMF3IM3UPUI4ZUFFKX6OWJNJRUKO2W6MUTQNQWWFH7DC` | `7a4e2b964aca…` | None | 1 | 1 | 1 | 0 | `exec` |
| 14 | `CCNXGPE4AQCSNEBZO3XJDKKDI3CRLYMVS6UWBBTVDLALLWMJEXBORQ2A` | `616d95d8dd8f…` | Aquarius stable pool | 1 | 1 | 1 | 1 | `swap` |
| 15 | `CCUZC3HC5TH2VCYZFUG57E6IGKPL45YUN2SI3UEYQUBA7RCYHUIZBSFV` | `ae3409a4090b…` | DeFindex vault | 1 | 1 | 1 | 1 | `distribute_fees` |
| 16 | `CDRF6L5VUMRXCAGJJ2OCE33JKUNCMXJGBJLH5GSKVBX7VQLRJOGFYSEZ` | `ba3dd4aa6e20…` | None | 1 | 1 | 1 | 0 | `push_prices` |
| 17 | `CDUQGX32UCWCRBCV3F2VPRUCV4ATMSZ5VME6JYIDVEUVBCOVJDQIS7FT` | `c4c0d4750e24…` | None | 1 | 1 | 1 | 0 | `report` |
| 18 | `CDW44DSP5EQBFC2IC5ZIRFC5WIZDMKL34IUFI6FZ6TIE446C6YAT5YTS` | `05a168e4cd48…` | None | 1 | 1 | 1 | 0 | `set_price` |
| 19 | `CA526Y2NQWGWVVQ7RFFPGAZMU66PSYJ3UC2MTVAV4ZU7OM5BOPHDXUSG` | `f0ccdffc2993…` | None | 0 | 1 | 3 | 0 | `write_prices` |
| 20 | `CBOQCQTVJARKLART4MQ3GXCA5TVLBD24MIK2KIXQQHURX5AKYGWX6W7U` | `e9fb63faab03…` | None | 0 | 1 | 3 | 0 | `update` |
| 21 | `CDEXKHTLZ24O7OIKNCUMA6I4KFINHOQQAHZ3RNYUH3THVKAFDLOGAXIS` | `d6cfa312819a…` | None | 0 | 1 | 3 | 0 | `update`, `trade` |
| 22 | `CASYAKK3SHDN6S2E6IUOBVRXT3KKPVQCVQO4GNBDTVE6XZQQMW4UMIHE` | `d735c3395f59…` | None | 0 | 1 | 1 | 0 | `swap_exact_amount_in` |
| 23 | `CD65EROVLTDU2DWM4ZUJF4NHK4A46DX2UAOGCV7YDFPCSLFYNH57KGIY` | `ba2e2579b70b…` | Aquarius pool | 0 | 1 | 1 | 1 | `swap` |
| 24 | `CD74JDJIRBMCKPI5LV5C4A7L4NIPCLJ3VOVYILFFXF3TSTALPOLY7CHC` | `ea1bcc8e68fd…` | Aquarius concentrated pool | 0 | 1 | 1 | 1 | `swap` |
