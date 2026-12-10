import { describe, expect, it } from "vitest";

import { labelFor } from "../../../labels/index.ts";
import {
  resolveInventoryGroup,
  resolveInventoryView,
  VAN_PHAT_STOCK_TABS,
} from "./inventory.ts";

describe("warehouse five tabs", () => {
  it("shows all five stock tabs including scrap", () => {
    expect(VAN_PHAT_STOCK_TABS).toEqual([
      "printed_film",
      "plain_film",
      "supplies",
      "pouch_ngcs",
      "scrap",
    ]);
  });

  it("labels supplies as Vật tư tiêu hao", () => {
    expect(labelFor("stock_group", "supplies")).toBe("Vật tư tiêu hao");
    expect(labelFor("stock_group", "scrap")).toBe("Phế liệu");
  });

  it("resolves ?view=scrap to the scrap view", () => {
    const params = new URLSearchParams("view=scrap");
    expect(resolveInventoryView(params)).toBe("scrap");
    expect(resolveInventoryView(new URLSearchParams())).toBe("stock");
    expect(resolveInventoryView(new URLSearchParams("view=other"))).toBe(
      "stock",
    );
  });

  it("resolves ?group=scrap without view to the scrap view", () => {
    expect(resolveInventoryView(new URLSearchParams("group=scrap"))).toBe(
      "scrap",
    );
    expect(
      resolveInventoryGroup(
        new URLSearchParams("group=scrap"),
        "van_phat",
        resolveInventoryView(new URLSearchParams("group=scrap")),
      ),
    ).toBe("scrap");
  });

  it("resolves the scrap group on the van_phat scrap view and stock tabs by group", () => {
    expect(
      resolveInventoryGroup(
        new URLSearchParams("view=scrap"),
        "van_phat",
        "scrap",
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
      resolveInventoryGroup(
        new URLSearchParams("group=scrap"),
        "van_phat",
        "stock",
      ),
    ).toBe("scrap");
    expect(
      resolveInventoryGroup(new URLSearchParams(), "van_phat", "stock"),
    ).toBe("printed_film");
  });
});
