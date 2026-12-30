# Recorded mainnet transactions

Scaffold for LABELS-11. There is nothing here yet. Task: [ROADMAP.md](../ROADMAP.md#m3-reviews-quality-and-browsers).

What belongs here: one file for each recorded transaction, with the name `<transaction hash>.json`. [`schema/recording.schema.json`](../schema/recording.schema.json) has the draft of the format. The tests use these files with no network.

| Key | Meaning |
|---|---|
| `transaction_hash` | The hash of a successful mainnet transaction |
| `wasm_hash`, `function` | The label file and the function that the case tests |
| `ledger` | The ledger that has the transaction |
| `envelope` | The transaction as base64 XDR |
| `contracts` | The code of each contract in the call, at that ledger |
| `tokens` | The decimals and the symbol of each token in the call |
| `expected` | The sentence that a person must see, and optionally the fields |
| `compared` | How a person compared the sentence with what the transaction did |

Rules:

- Do not write a file by hand and do not make up a value. All data comes from mainnet.
- Look at the sentence and at the result of the transaction before you write `expected`. Do not copy the output of the program with no comparison.
- For a label file with no case, write in its review file that no transaction was found.
