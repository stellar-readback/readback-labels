// Makes one value of each type, so that a test can call any function of a real interface
import { Address, StrKey } from "@stellar/stellar-sdk";
import * as xdr from "@stellar/stellar-sdk/xdr";

type TypeJson = string | {
  option?: { value_type: TypeJson }; vec?: { element_type: TypeJson }; map?: { key_type: TypeJson; value_type: TypeJson };
  tuple?: { value_types: TypeJson[] }; bytes_n?: { n: number }; udt?: { name: string };
};
interface Member { name: string; type: TypeJson }
interface Entry {
  function_v0?: { name: string; inputs: Member[] }; udt_struct_v0?: { name: string; fields: Member[] };
  udt_union_v0?: { name: string; cases: { void_v0?: { name: string }; tuple_v0?: { name: string; type: TypeJson[] } }[] };
  udt_enum_v0?: { name: string; cases: { value: number }[] };
}

const ACCOUNT = StrKey.encodeEd25519PublicKey(Buffer.alloc(32, 1));
const CONTRACT = StrKey.encodeContract(Buffer.alloc(32, 7));
const SIMPLE: Record<string, () => unknown> = {
  bool: () => ({ bool: true }), u32: () => ({ u32: 1 }), i32: () => ({ i32: 1 }), u64: () => ({ u64: "1" }), i64: () => ({ i64: "1" }),
  u128: () => ({ u128: "10000000" }), i128: () => ({ i128: "10000000" }), u256: () => ({ u256: "1" }), i256: () => ({ i256: "1" }),
  timepoint: () => ({ timepoint: "1" }), duration: () => ({ duration: "1" }), bytes: () => ({ bytes: "00" }),
  string: () => ({ string: "x" }), symbol: () => ({ symbol: "x" }), void: () => "void",
  address: () => ({ address: CONTRACT }), muxed_address: () => ({ address: ACCOUNT }), val: () => ({ u32: 1 }),
};

export function sampleArgs(spec: xdr.ScSpecEntry[], name: string): xdr.ScVal[] {
  const entries = spec.map((entry) => entry.toJson() as Entry);
  const make = (type: TypeJson): unknown => {
    if (typeof type === "string") {
      const simple = SIMPLE[type];
      if (!simple) throw new Error(`no sample for ${type}`);
      return simple();
    }
    if (type.option) return make(type.option.value_type);
    if (type.vec) return { vec: Array.from({ length: 1 }, () => make(type.vec?.element_type ?? "void")) };
    if (type.map) return { map: [{ key: make(type.map.key_type), val: make(type.map.value_type) }] };
    if (type.tuple) return { vec: type.tuple.value_types.map(make) };
    if (type.bytes_n) return { bytes: "00".repeat(type.bytes_n.n) };
    const udt = type.udt?.name;
    for (const { udt_struct_v0: struct, udt_union_v0: union, udt_enum_v0: numbers } of entries) {
      if (struct?.name === udt && struct) {
        if (struct.fields.every((field, index) => field.name === String(index))) return { vec: struct.fields.map((field) => make(field.type)) };
        return { map: [...struct.fields].sort((a, b) => (a.name < b.name ? -1 : 1)).map((field) => ({ key: { symbol: field.name }, val: make(field.type) })) };
      }
      if (numbers?.name === udt && numbers) return { u32: numbers.cases[0]?.value ?? 0 };
      if (union?.name === udt && union) {
        const first = union.cases[0];
        return { vec: [{ symbol: first?.void_v0?.name ?? first?.tuple_v0?.name ?? "" }, ...(first?.tuple_v0?.type.map(make) ?? [])] };
      }
    }
    throw new Error(`no sample for ${JSON.stringify(type)}`);
  };
  const found = entries.find((entry) => entry.function_v0?.name === name)?.function_v0;
  if (!found) throw new Error(`no function ${name}`);
  expectAddress(CONTRACT);
  return found.inputs.map((input) => xdr.ScVal.fromJson(make(input.type) as Parameters<typeof xdr.ScVal.fromJson>[0]) as xdr.ScVal);
}

function expectAddress(id: string): void {
  if (new Address(id).toString() !== id) throw new Error("the sample address is not correct");
}
