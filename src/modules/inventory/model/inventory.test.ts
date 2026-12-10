import { describe, expect, it } from "vitest";

import { LABELS } from "../../../labels/labels.ts";
import {
  VAN_PHAT_STOCK_TABS,
  resolveInventoryGroup,
  resolveInventoryView,
} from "./inventory.ts";

describe("warehouse five tabs", () => {
  it("shows all five stock tabs for every scrap-sale permission", () => {
    expect(VAN_PHAT_STOCK_TABS).toEqual([
      "printed_film",
      "plain_film",
      "supplies",
      "pouch_ngcs",
      "scrap",
    ]);
    expect(VAN_PHAT_STOCK_TABS).toHaveLength(5);
  });

  it("resolves ?view=scrap to the scrap view with or without scrap-sale permission", () => {
    const params = new URLSearchParams("view=scrap");
    expect(resolveInventoryView(params, true)).toBe("scrap");
    expect(resolveInventoryView(params, false)).toBe("scrap");
    expect(resolveInventoryView(new URLSearchParams())).toBe("stock");
    expect(resolveInventoryView(new URLSearchParams("view=stock"), false)).toBe(
      "stock",
    );
  });

  it("resolves the scrap group for the scrap view and group=scrap for every role", () => {
    expect(
      resolveInventoryGroup(
        new URLSearchParams("view=scrap"),
        "van_phat",
        resolveInventoryView(new URLSearchParams("view=scrap"), false),
      ),
    ).toBe("scrap");
    expect(
      resolveInventoryGroup(
        new URLSearchParams("group=scrap"),
        "van_phat",
        "stock",
      ),
    ).toBe("scrap");
    expect(
      resolveInventoryGroup(
        new URLSearchParams("group=supplies"),
        "van_phat",
        "stock",
      ),
    ).toBe("supplies");
    expect(
      resolveInventoryGroup(new URLSearchParams(), "van_phat", "stock"),
    ).toBe("printed_film");
  });

  it("labels the supplies stock group Vat tu tieu hao", () => {
    expect(LABELS.stock_group.supplies).toBe("Vật tư tiêu hao");
    expect(LABELS.stock_group.scrap).toBe("Phế liệu");
  });
});
