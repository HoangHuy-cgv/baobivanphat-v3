import { describe, expect, it } from "vitest";

import { DecodeError, count, flag, listOf, maybe, nullable, obj, oneOf, text } from "./decode.ts";

type Line = { id: string; quantity: number };
type Order = { code: string; paid: boolean; state: "draft" | "sale"; note: string | null; lines: Line[] };

const line = obj<Line>({ id: text, quantity: count });
const order = obj<Order>({
  code: text,
  paid: flag,
  state: oneOf(["draft", "sale"] as const),
  note: nullable(text),
  lines: listOf(line),
});

const valid = { code: "DH-2611-001", paid: true, state: "sale", note: null, lines: [{ id: "l1", quantity: 2 }] };

describe("decode combinators", () => {
  it("accepts a payload that matches the declared shape", () => {
    expect(order(valid)).toEqual(valid);
  });

  it("refuses a payload that is not an object", () => {
    expect(() => order(null)).toThrow(DecodeError);
    expect(() => order([valid])).toThrow("payload must be an object");
  });

  it("refuses a missing key instead of leaving it undefined", () => {
    const { paid: _paid, ...missing } = valid;
    expect(() => order(missing)).toThrow("paid.payload must be true or false");
  });

  it("refuses a wrong primitive and names the field", () => {
    expect(() => order({ ...valid, code: 7 })).toThrow("code.payload must be text");
  });

  it("refuses a value outside a closed union", () => {
    expect(() => order({ ...valid, state: "cancelled" })).toThrow("state.payload must be draft or sale");
  });

  it("names the failing index inside a list", () => {
    expect(() => order({ ...valid, lines: [{ id: "l1", quantity: 2 }, { id: "l2" }] })).toThrow(
      "lines.[1].quantity.payload must be a number",
    );
  });

  it("accepts null only where the field is declared nullable", () => {
    expect(order({ ...valid, note: null }).note).toBeNull();
    expect(() => order({ ...valid, note: "x" })).not.toThrow();
    expect(() => order({ ...valid, note: 3 })).toThrow(DecodeError);
  });

  it("treats an absent key as undefined only where the field is declared optional", () => {
    const optional = obj<{ history?: string[] }>({ history: maybe(listOf(text)) });
    expect(optional({}).history).toBeUndefined();
    expect(() => optional({ history: [1] })).toThrow(DecodeError);
  });
});
