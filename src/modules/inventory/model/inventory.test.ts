import { describe, expect, it } from "vitest";

import { LABELS } from "../../../labels/labels.ts";
import {
  VAN_PHAT_INVENTORY_TABS,
  VAN_PHAT_STOCK_TABS,
  resolveInventoryGroup,
  resolveInventoryView,
} from "./inventory.ts";

describe("Van Phat warehouse tabs", () => {
  it("shows all five tabs: the four stock groups plus scrap", () => {
    expect(VAN_PHAT_INVENTORY_TABS).toEqual([
      "printed_film",
      "plain_film",
      "supplies",
      "pouch_ngcs",
      "scrap",
    ]);
    expect(VAN_PHAT_INVENTORY_TABS).toHaveLength(5);
    expect(VAN_PHAT_STOCK_TABS).toEqual([
      "printed_film",
      "plain_film",
      "supplies",
      "pouch_ngcs",
    ]);
  });

  it("resolves ?view=scrap to the scrap view for every role", () => {
    const params = new URLSearchParams("view=scrap");
    expect(resolveInventoryView(params)).toBe("scrap");
    expect(resolveInventoryView(new URLSearchParams())).toBe("stock");
    expect(resolveInventoryView(new URLSearchParams("view=stock"))).toBe(
      "stock",
    );
    expect(resolveInventoryView(new URLSearchParams("view=other"))).toBe(
      "stock",
    );
  });

  it("resolves the scrap view to the scrap group, not a stock tab", () => {
    const params = new URLSearchParams("view=scrap&group=supplies");
    expect(
      resolveInventoryGroup(params, "van_phat", resolveInventoryView(params)),
    ).toBe("scrap");
    expect(
      resolveInventoryGroup(
        new URLSearchParams("group=supplies"),
        "van_phat",
        "stock",
      ),
    ).toBe("supplies");
  });

  it("names the supplies stock group Vật tư tiêu hao", () => {
    expect(LABELS.stock_group.supplies).toBe("Vật tư tiêu hao");
    expect(LABELS.stock_group.scrap).toBe("Phế liệu");
  });
});
