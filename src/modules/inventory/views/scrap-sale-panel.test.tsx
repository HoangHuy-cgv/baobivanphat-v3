import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { LABELS } from "../../../labels/labels.ts";
import { ScrapSalePanel } from "./ScrapSalePanel.tsx";
import type { ScrapSaleView } from "./shapes.ts";

function render(sales: ScrapSaleView[], canSell = false): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <ScrapSalePanel
        sales={sales}
        canSell={canSell}
        onChanged={async () => {}}
      />
    </MemoryRouter>,
  );
}

const SALE: ScrapSaleView = {
  id: "sale-1",
  materialId: "mat-1",
  materialCode: "PL-PHE",
  materialName: "Phế liệu màng",
  warehouse: "van_phat",
  quantity: 12,
  amount: 300000,
  note: null,
  state: "posted",
  stockCode: "KK-2612-001",
  voucherCode: "PT-2612-001",
  createdAt: "2026-12-01T08:00:00.000Z",
  cancelReason: null,
};

describe("ScrapSalePanel", () => {
  it("shows the standard empty row when there are no scrap sales", () => {
    const html = render([]);
    expect(html).toContain("catalog-table__empty");
    expect(html).toContain(LABELS.empty.list);
    expect(html).toContain('colSpan="8"');
    expect(html).not.toContain("inventory-scrap-row-");
  });

  it("renders rows instead of the empty message when sales exist", () => {
    const html = render([SALE]);
    expect(html).not.toContain("catalog-table__empty");
    expect(html).toContain("inventory-scrap-row-sale-1");
    expect(html).toContain("KK-2612-001");
    expect(html).toContain("PT-2612-001");
  });

  it("offers the scrap-sale action only to roles that can sell scrap", () => {
    expect(render([SALE], true)).toContain("inventory-scrap-open");
    expect(render([SALE], false)).not.toContain("inventory-scrap-open");
    expect(render([SALE], false)).toContain("inventory-scrap-row-sale-1");
  });

  it("expands the KK/PT headers and detail labels to full terms", () => {
    const html = render([SALE]);
    expect(html).toContain(LABELS.field.scrap_stock_code);
    expect(html).toContain(LABELS.field.scrap_voucher_code);
    expect(html).not.toContain("<th>KK</th>");
    expect(html).not.toContain("<th>PT</th>");
    expect(html).not.toContain("<dt>KK</dt>");
    expect(html).not.toContain("<dt>PT</dt>");
  });
});
