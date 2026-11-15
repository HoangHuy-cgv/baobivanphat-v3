import type { MaterialRow } from "../../model/material.ts";
import type { PartnerRow } from "../../model/partner.ts";
import type { ProductRow } from "../../model/product.ts";
import { labelFor } from "../../../../labels/index.ts";
import {
  ACCESSORY_STEP_LABEL,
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
        <dl className="property-list">
          <div className="property-item">
            <dt>Mã sản phẩm</dt>
            <dd>
              <code className="code">{product.code}</code>
            </dd>
          </div>
          <div className="property-item">
            <dt>{TERM.product_name}</dt>
            <dd className="property-item__name">{product.name}</dd>
          </div>
          <div className="property-item">
            <dt>{TERM.product_group}</dt>
            <dd>{PRODUCT_GROUP_LABEL[product.productGroup]}</dd>
          </div>
          {product.customerId ? (
            <div className="property-item">
              <dt>Khách hàng sở hữu</dt>
              <dd>{owner ? owner.name : product.customerId}</dd>
            </div>
          ) : null}
          <div className="property-item">
            <dt>{labelFor("field", "lanes")}</dt>
            <dd>{product.lanes ?? "—"}</dd>
          </div>
          <div className="property-item">
            <dt>Bước phụ kiện</dt>
            <dd>
              {product.accessorySteps.length === 0
                ? "—"
                : product.accessorySteps
                    .map((step) => ACCESSORY_STEP_LABEL[step])
                    .join(", ")}
            </dd>
          </div>
          <div className="property-item">
            <dt>{TERM.print_type}</dt>
            <dd>{PRINT_TYPE_LABEL[product.printType]}</dd>
          </div>
          <div className="property-item">
            <dt>{TERM.pouch_style}</dt>
            <dd>{product.pouchStyle ? POUCH_STYLE_LABEL[product.pouchStyle] : "—"}</dd>
          </div>
          {product.materialSpec && product.bom.length === 0 ? (
            <div className="property-item">
              <dt>{TERM.material_spec_product_ref}</dt>
              <dd>{product.materialSpec}</dd>
            </div>
          ) : null}
          <div className="property-item">
            <dt>Khổ màng / Khổ TP</dt>
            <dd>{product.webWidthMm ?? "—"} mm / {product.finishedWidthMm ?? "—"} mm</dd>
          </div>
          <div className="property-item">
            <dt>{TERM.selling_price}</dt>
            <dd>
              {product.sellingPrice !== null && product.sellingPrice !== undefined
                ? `${product.sellingPrice.toLocaleString("vi-VN")} đ`
                : "—"}
            </dd>
          </div>
          {product.pendingPlateFee > 0 ? (
            <div className="property-item">
              <dt>Phí khuôn in chờ thu</dt>
              <dd>{`${product.pendingPlateFee.toLocaleString("vi-VN")} đ`}</dd>
            </div>
          ) : null}
        </dl>

        <BomPanel product={product} materials={materials} canEditProduct={canEditProduct} />
      </div>

      <div className="drawer-footer drawer-footer--right">
        {canEditProduct ? (
          <button
            type="button"
            className="button button--primary"
            onClick={onEdit}
          >
            Sửa thông số
          </button>
        ) : null}
      </div>
    </div>
  );
}
