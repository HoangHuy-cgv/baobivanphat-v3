import type { CSSProperties, RefObject } from "react";

import type { ProductRow } from "../../model/product.ts";
import { ACCESSORY_STEP_LABEL, LABEL, PRODUCT_GROUP_LABEL, TERM } from "../labels.ts";

export function ProductTable({
  products,
  total,
  start,
  wrapRef,
  padY,
  onSelect,
}: {
  products: ProductRow[];
  total: number;
  start: number;
  wrapRef: RefObject<HTMLDivElement | null>;
  padY: number;
  onSelect: (product: ProductRow) => void;
}) {
  return (
    <div
      className="catalog-table-wrap"
      ref={wrapRef}
      style={{ "--row-pad": `${padY}px` } as CSSProperties}
    >
      <table className="catalog-table" data-testid="product-list">
        <thead>
          <tr>
            <th style={{ width: "56px", textAlign: "center" }}>STT</th>
            <th>{LABEL.product}</th>
            <th>{TERM.product_group}</th>
            <th style={{ width: "100px", textAlign: "center" }}>Lanes</th>
            <th style={{ width: "220px" }}>Bước phụ kiện</th>
          </tr>
        </thead>
        <tbody>
          {total === 0 ? (
            <tr>
              <td colSpan={5} className="catalog-table__empty">
                Không có dữ liệu phù hợp
              </td>
            </tr>
          ) : (
            products.map((product, index) => (
              <tr
                key={product.id}
                className="catalog-table__row"
                data-testid="product-row"
                data-product-code={product.code}
                data-product-id={product.id}
                data-product-group={product.productGroup}
                data-lanes={product.lanes ?? ""}
                data-accessory-steps={product.accessorySteps.join(",")}
                onClick={() => onSelect(product)}
              >
                <td style={{ textAlign: "center", color: "var(--text-muted)" }}>
                  {start + index + 1}
                </td>
                <td>
                  <span className="partner-table__name">{product.name}</span>
                </td>
                <td>{PRODUCT_GROUP_LABEL[product.productGroup]}</td>
                <td style={{ textAlign: "center" }}>
                  <span data-testid="product-lanes">{product.lanes ?? "—"}</span>
                </td>
                <td>
                  <span data-testid="product-accessory-steps">
                    {product.accessorySteps.length === 0
                      ? "—"
                      : product.accessorySteps
                          .map((step) => ACCESSORY_STEP_LABEL[step])
                          .join(", ")}
                  </span>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
