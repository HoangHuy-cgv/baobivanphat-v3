import type { MaterialRow } from "../../model/material.ts";
import type { PartnerRow } from "../../model/partner.ts";
import type { ProductRow } from "../../model/product.ts";
import { labelFor } from "../../../../labels/index.ts";
import {
  ACCESSORY_STEP_LABEL,
  LABEL,
  POUCH_STYLE_LABEL,
  PRINT_TYPE_LABEL,
  PRODUCT_GROUP_LABEL,
  TERM,
} from "../labels.ts";
import { BomPanel } from "./BomPanel.tsx";

export function ProductViewDrawer({
  product,
  materials,
  partners = [],
  canEditProduct,
  onEdit,
}: {
  product: ProductRow;
  materials: MaterialRow[];
  partners?: readonly PartnerRow[];
  canEditProduct: boolean;
  onEdit: () => void;
}) {
  const owner = product.customerId
    ? partners.find((entry) => entry.id === product.customerId)
    : undefined;
  return (
    <div className="drawer-view">
      <div className="drawer-view__body">
        <dl className="catalog-spec-grid">
          <div className="catalog-spec-item">
            <dt>{TERM.product_group}</dt>
            <dd>{PRODUCT_GROUP_LABEL[product.productGroup]}</dd>
          </div>
          <div className="catalog-spec-item">
            <dt>{TERM.print_type}</dt>
            <dd>{PRINT_TYPE_LABEL[product.printType]}</dd>
          </div>
          <div className="catalog-spec-item">
            <dt>{TERM.pouch_style}</dt>
            <dd>
              {product.pouchStyle ? POUCH_STYLE_LABEL[product.pouchStyle] : "—"}
            </dd>
          </div>
          <div className="catalog-spec-item">
            <dt>{TERM.selling_price}</dt>
            <dd className="num">
              {product.sellingPrice !== null &&
              product.sellingPrice !== undefined
                ? `${product.sellingPrice.toLocaleString("vi-VN")} đ`
                : "—"}
            </dd>
          </div>
          {product.customerId ? (
            <div className="catalog-spec-item">
              <dt>{LABEL.customer}</dt>
              <dd>{owner ? owner.name : product.customerId}</dd>
            </div>
          ) : null}
          {product.lanes !== null && product.lanes !== undefined ? (
            <div className="catalog-spec-item">
              <dt>{labelFor("field", "lanes")}</dt>
              <dd className="num">{product.lanes}</dd>
            </div>
          ) : null}
          {product.webWidthMm !== null || product.finishedWidthMm !== null ? (
            <div className="catalog-spec-item">
              <dt>Khổ màng / TP</dt>
              <dd className="num">
                {product.webWidthMm ?? "—"} / {product.finishedWidthMm ?? "—"}{" "}
                mm
              </dd>
            </div>
          ) : null}
          {product.accessorySteps.length > 0 ? (
            <div className="catalog-spec-item catalog-spec-item--full">
              <dt>Bước phụ kiện</dt>
              <dd>
                {product.accessorySteps
                  .map((step) => ACCESSORY_STEP_LABEL[step])
                  .join(", ")}
              </dd>
            </div>
          ) : null}
          {product.materialSpec && product.bom.length === 0 ? (
            <div className="catalog-spec-item catalog-spec-item--full">
              <dt>{TERM.material_spec_product_ref}</dt>
              <dd>{product.materialSpec}</dd>
            </div>
          ) : null}
          {product.pendingPlateFee > 0 ? (
            <div className="catalog-spec-item catalog-spec-item--full">
              <dt>Phí khuôn in chờ thu</dt>
              <dd className="num">{`${product.pendingPlateFee.toLocaleString("vi-VN")} đ`}</dd>
            </div>
          ) : null}
        </dl>

        <BomPanel
          product={product}
          materials={materials}
          canEditProduct={canEditProduct}
        />
      </div>

      {canEditProduct ? (
        <div className="drawer-footer">
          <button
            type="button"
            className="button button--primary"
            onClick={onEdit}
          >
            Sửa thông số
          </button>
        </div>
      ) : null}
    </div>
  );
}
