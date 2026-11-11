import { describe, expect, it } from "vitest";

import { CASH_ACCOUNT_ORDER } from "./cash-account.ts";

describe("cash account order", () => {
  it("keeps the shared display order Sacombank, ACB, Vietcombank, cash", () => {
    expect([...CASH_ACCOUNT_ORDER]).toEqual(["sacom", "acb", "vietcom", "cash"]);
  });
});
