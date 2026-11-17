import type { RefObject } from "react";

import type { ProductRow } from "../../model/product.ts";
import { CatalogTable } from "../../../platform/public.ts";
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
    <CatalogTable
      testId="product-list"
      wrapRef={wrapRef}
      padY={padY}
      total={total}
      headers={[
        <th key="product">{LABEL.product}</th>,
        <th key="product-group">{TERM.product_group}</th>,
        <th key="lanes" style={{ width: "100px", textAlign: "center" }}>
          Lanes
        </th>,
        <th key="accessory-step" style={{ width: "220px" }}>
          Bước phụ kiện
        </th>,
      ]}
    >
      {products.map((product, index) => (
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
      ))}
    </CatalogTable>
  );
}
