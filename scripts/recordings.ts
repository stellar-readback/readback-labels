// Scaffold for LABELS-11. Not connected. No behaviour yet.
// Task: https://github.com/stellar-readback/readback-labels/blob/main/ROADMAP.md#m3-reviews-quality-and-browsers
// What belongs here: the types of a recorded transaction, and later the script that records one.
// `schema/recording.schema.json` has the same keys. Change both together.

/** The state of a contract at the ledger of the transaction. */
export type RecordedContract =
  /** The interface is in `specs/<wasm_hash>.json`, if we have a label file for it. */
  | { id: string; kind: "wasm"; wasm_hash: string }
  | { id: string; kind: "stellar_asset"; asset: string };

/** What the token contract said about itself. Null means that it gave no correct value. */
export interface RecordedToken {
  contract: string;
  decimals: number | null;
  symbol: string | null;
}

/** One file: `recordings/<transaction hash>.json`. All data is public on mainnet. */
export interface Recording {
  transaction_hash: string;
  /** The label file that this case tests. */
  wasm_hash: string;
  function: string;
  /** The ledger that has the transaction. */
  ledger: number;
  /** Base64 XDR of the TransactionEnvelope. */
  envelope: string;
  contracts: RecordedContract[];
  tokens: RecordedToken[];
  expected: {
    /** The sentence in English. */
    sentence: string;
    /**
     * Open question: a sentence does not show each field. Is a list of all fields necessary, or does it make the
     * case hard to change?
     */
    fields?: { label: string; value: string }[];
  };
  /** Does the sentence agree with what the transaction did? A person writes how they compared them. */
  compared: string;
}
