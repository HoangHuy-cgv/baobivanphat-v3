import { useState } from "react";
import { Form } from "react-router";

import type { MaterialRow } from "../model/material.ts";
import { bomUnits, type BomVersionRow } from "../model/bom.ts";
import {
  CLOSURES,
  COLOURS,
  FEATURES,
  HANDLE_TYPES,
  PRINT_TYPES,
  PRODUCT_GROUPS,
  POUCH_STYLES,
  SEAL_TYPES,
  SIZE_CLASSES,
  type ProductRow,
} from "../model/product.ts";
import {
  ACCESSORY_STEP_LABEL,
  BOM_UNIT_LABEL,
  CLOSURE_LABEL,
  COLOUR_LABEL,
  FEATURE_LABEL,
  HANDLE_TYPE_LABEL,
  LABEL,
  PRINT_TYPE_LABEL,
  PRODUCT_GROUP_LABEL,
  POUCH_STYLE_LABEL,
  SEAL_TYPE_LABEL,
  SIZE_CLASS_LABEL,
  TERM,
} from "./labels.ts";

export type BomDraft = { materialId: string; quantity: string };

export function latestBomDraft(versions: BomVersionRow[]): BomDraft[] {
  const latest = versions[0];
  if (!latest) return [{ materialId: "", quantity: "" }];
  return latest.lines.map((line) => ({
    materialId: line.materialId,
    quantity: line.quantity,
  }));
}

export function bomUnitText(group: ProductRow["productGroup"]): string {
  const units = bomUnits(group);
  return `${BOM_UNIT_LABEL[units.quantity]}/${BOM_UNIT_LABEL[units.per]}`;
}

export function savedAtText(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour12: false,
  });
}

export function ProductFields({
  scope,
  product,
}: {
  scope: string;
  product: ProductRow | null;
}) {
  return (
    <>
      <div className="guideline-input">
        <label className="guideline-input__label" htmlFor={`${scope}-name`}>
          {TERM.product_name}
        </label>
        <input
          className="guideline-input__field"
          id={`${scope}-name`}
          name="name"
          defaultValue={product?.name ?? ""}
          placeholder="Nhập tên sản phẩm..."
          required
          maxLength={200}
          data-testid={`${scope}-name`}
        />
      </div>

      <div className="partner-form__row">
        <label className="field">
          <span className="field__label">{TERM.product_group}</span>
          <select
            className="field__input"
            name="productGroup"
            defaultValue={product?.productGroup ?? ""}
            data-testid={`${scope}-product-group`}
          >
            <option value="">—</option>
            {PRODUCT_GROUPS.map((group) => (
              <option key={group} value={group}>
                {PRODUCT_GROUP_LABEL[group]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">{TERM.print_type}</span>
          <select
            className="field__input"
            name="printType"
            defaultValue={product?.printType ?? ""}
            data-testid={`${scope}-print-type`}
          >
            <option value="">—</option>
            {PRINT_TYPES.map((printType) => (
              <option key={printType} value={printType}>
                {PRINT_TYPE_LABEL[printType]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">{TERM.pouch_style}</span>
          <select
            className="field__input"
            name="pouchStyle"
            defaultValue={product?.pouchStyle ?? ""}
            data-testid={`${scope}-pouch-style`}
          >
            <option value="">—</option>
            {POUCH_STYLES.map((style) => (
              <option key={style} value={style}>
                {POUCH_STYLE_LABEL[style]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">{TERM.seal_type}</span>
          <select
            className="field__input"
            name="sealType"
            defaultValue={product?.sealType ?? ""}
            data-testid={`${scope}-seal-type`}
          >
            <option value="">—</option>
            {SEAL_TYPES.map((sealType) => (
              <option key={sealType} value={sealType}>
                {SEAL_TYPE_LABEL[sealType]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">{TERM.closure}</span>
          <select
            className="field__input"
            name="closure"
            defaultValue={product?.closure ?? ""}
            data-testid={`${scope}-closure`}
          >
            <option value="">—</option>
            {CLOSURES.map((closure) => (
              <option key={closure} value={closure}>
                {CLOSURE_LABEL[closure]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">{TERM.handle_type}</span>
          <select
            className="field__input"
            name="handleType"
            defaultValue={product?.handleType ?? "none"}
            data-testid={`${scope}-handle-type`}
          >
            {HANDLE_TYPES.map((handleType) => (
              <option key={handleType} value={handleType}>
                {HANDLE_TYPE_LABEL[handleType]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <fieldset className="partner-form__roles" data-testid={`${scope}-features`}>
        <legend className="field__label">{TERM.features}</legend>
        {FEATURES.map((feature) => (
          <label className="partner-form__check" key={feature}>
            <input
              type="checkbox"
              name="features"
              value={feature}
              defaultChecked={product?.features.includes(feature) ?? false}
              data-testid={`${scope}-feature-${feature}`}
            />
            <span>{FEATURE_LABEL[feature]}</span>
          </label>
        ))}
      </fieldset>

      <div className="partner-form__row">
        <label className="field">
          <span className="field__label">{TERM.length}</span>
          <input
            className="field__input"
            type="number"
            name="lengthMm"
            defaultValue={product?.lengthMm ?? ""}
            data-testid={`${scope}-length`}
          />
        </label>
        <label className="field">
          <span className="field__label">{TERM.width}</span>
          <input
            className="field__input"
            type="number"
            name="widthMm"
            defaultValue={product?.widthMm ?? ""}
            data-testid={`${scope}-width`}
          />
        </label>
        <label className="field">
          <span className="field__label">{TERM.thickness}</span>
          <input
            className="field__input"
            type="number"
            name="thicknessMm"
            defaultValue={product?.thicknessMm ?? ""}
            data-testid={`${scope}-thickness`}
          />
        </label>
        <label className="field">
          <span className="field__label">{TERM.bottom_gusset}</span>
          <input
            className="field__input"
            type="number"
            name="bottomGussetMm"
            defaultValue={product?.bottomGussetMm ?? ""}
            data-testid={`${scope}-bottom-gusset`}
          />
        </label>
        <label className="field">
          <span className="field__label">{TERM.side_gusset}</span>
          <input
            className="field__input"
            type="number"
            name="sideGussetMm"
            defaultValue={product?.sideGussetMm ?? ""}
            data-testid={`${scope}-side-gusset`}
          />
        </label>
        <label className="field">
          <span className="field__label">{TERM.cut_pitch}</span>
          <input
            className="field__input"
            type="number"
            name="cutPitchMm"
            defaultValue={product?.cutPitchMm ?? ""}
            data-testid={`${scope}-cut-pitch`}
          />
        </label>
        <label className="field">
          <span className="field__label">{TERM.web_width}</span>
          <input
            className="field__input"
            type="number"
            name="webWidthMm"
            defaultValue={product?.webWidthMm ?? ""}
            data-testid={`${scope}-web-width`}
          />
        </label>
        <label className="field">
          <span className="field__label">{TERM.finished_width}</span>
          <input
            className="field__input"
            type="number"
            name="finishedWidthMm"
            defaultValue={product?.finishedWidthMm ?? ""}
            data-testid={`${scope}-finished-width`}
          />
        </label>
        <label className="field">
          <span className="field__label">{TERM.size_class}</span>
          <select
            className="field__input"
            name="sizeClass"
            defaultValue={product?.sizeClass ?? ""}
            data-testid={`${scope}-size-class`}
          >
            <option value="">—</option>
            {SIZE_CLASSES.map((sizeClass) => (
              <option key={sizeClass} value={sizeClass}>
                {SIZE_CLASS_LABEL[sizeClass]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">{TERM.colour}</span>
          <select
            className="field__input"
            name="colour"
            defaultValue={product?.colour ?? ""}
            data-testid={`${scope}-colour`}
          >
            <option value="">—</option>
            {COLOURS.map((colour) => (
              <option key={colour} value={colour}>
                {COLOUR_LABEL[colour]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">{TERM.selling_price}</span>
          <input
            className="field__input"
            type="number"
            name="sellingPrice"
            defaultValue={product?.sellingPrice ?? ""}
            data-testid={`${scope}-selling-price`}
          />
        </label>
      </div>
    </>
  );
}

export function ProductForm({
  scope,
  intent,
  product,
  onCancel,
}: {
  scope: string;
  intent: "create_product" | "update_product";
  product: ProductRow | null;
  onCancel?: () => void;
}) {
  const creating = product === null;
  return (
    <Form method="post" className="partner-drawer-form" data-testid={scope}>
      <input type="hidden" name="intent" value={intent} />
      {product === null ? null : <input type="hidden" name="id" value={product.id} />}
      <div className="drawer-form__body">
        <ProductFields scope={scope} product={product} />
      </div>
      <div className="drawer-footer">
        {onCancel ? (
          <button type="button" className="button button--ghost" onClick={onCancel}>
            Hủy
          </button>
        ) : null}
        <button
          className="button button--primary"
          type="submit"
          aria-label={creating ? TERM.create_product : TERM.save}
          title={creating ? TERM.create_product : TERM.save}
          data-testid={creating ? "create-product-submit" : "save-product"}
        >
          {creating ? TERM.create_product : TERM.save}
        </button>
      </div>
    </Form>
  );
}

export function BomVersionList({ product }: { product: ProductRow }) {
  const unit = bomUnitText(product.productGroup);
  if (product.bom.length === 0) {
    return (
      <p className="bom-empty" data-testid="bom-empty">
        {TERM.bom_empty}
      </p>
    );
  }
  return (
    <div className="bom-versions" data-testid="bom-versions">
      {product.bom.map((version) => (
        <div
          className="bom-version"
          key={version.version}
          data-testid="bom-version"
          data-version={version.version}
        >
          <div className="bom-version__head">
            <strong>
              {TERM.bom_version} {version.version}
            </strong>
            <span>
              {TERM.bom_saved_at}: {savedAtText(version.createdAt)}
            </span>
          </div>
          <ul className="bom-version__lines">
            {version.lines.map((line) => (
              <li
                className="bom-version__line"
                key={line.materialId}
                data-testid="bom-line"
                data-material-code={line.code}
                data-quantity={line.quantity}
              >
                <code className="code">{line.code}</code>
                <span>{line.name}</span>
                <span>
                  {line.quantity} {unit}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function BomEditor({
  product,
  materials,
}: {
  product: ProductRow;
  materials: MaterialRow[];
}) {
  const [lines, setLines] = useState<BomDraft[]>(() => latestBomDraft(product.bom));
  const unit = bomUnitText(product.productGroup);
  const update = (index: number, patch: Partial<BomDraft>) =>
    setLines((current) =>
      current.map((line, at) => (at === index ? { ...line, ...patch } : line)),
    );
  const stored = lines.filter((line) => line.materialId !== "");
  return (
    <Form method="post" className="bom-editor" data-testid="bom-editor">
      <input type="hidden" name="intent" value="save_bom" />
      <input type="hidden" name="id" value={product.id} />
      <input type="hidden" name="bom" value={JSON.stringify(stored)} />
      <div className="bom-editor__unit">
        {TERM.bom_unit}: <code className="code">{unit}</code>
      </div>
      {lines.map((line, index) => (
        <div className="bom-editor__row" key={index}>
          <select
            className="field__input"
            name={`material-${index}`}
            value={line.materialId}
            aria-label={LABEL.material}
            onChange={(event) => update(index, { materialId: event.target.value })}
            data-testid={`bom-material-${index}`}
          >
            <option value="">—</option>
            {materials.map((material) => (
              <option key={material.id} value={material.id}>
                {material.code} · {material.name}
              </option>
            ))}
          </select>
          <input
            className="field__input"
            name={`quantity-${index}`}
            value={line.quantity}
            inputMode="decimal"
            placeholder={TERM.bom_quantity}
            aria-label={TERM.bom_quantity}
            onChange={(event) => update(index, { quantity: event.target.value })}
            data-testid={`bom-quantity-${index}`}
          />
          <button
            className="button"
            type="button"
            aria-label={TERM.bom_remove_line}
            title={TERM.bom_remove_line}
            onClick={() =>
              setLines((current) =>
                current.length === 1
                  ? [{ materialId: "", quantity: "" }]
                  : current.filter((_, at) => at !== index),
              )
            }
            data-testid={`bom-remove-${index}`}
          >
            ×
          </button>
        </div>
      ))}
      <div className="partner-form__row">
        <button
          className="button"
          type="button"
          onClick={() =>
            setLines((current) => [...current, { materialId: "", quantity: "" }])
          }
          data-testid="bom-add-line"
        >
          {TERM.bom_add_line}
        </button>
        <button className="button button--primary" type="submit" data-testid="bom-save">
          {TERM.bom_save_version}
        </button>
      </div>
    </Form>
  );
}

export function ProductViewDrawer({
  product,
  materials,
  canEditProduct,
  onClose,
  onEdit,
}: {
  product: ProductRow;
  materials: MaterialRow[];
  canEditProduct: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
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
            <dt>Tên sản phẩm</dt>
            <dd className="property-item__name">{product.name}</dd>
          </div>
          <div className="property-item">
            <dt>Nhóm sản phẩm</dt>
            <dd>{PRODUCT_GROUP_LABEL[product.productGroup]}</dd>
          </div>
          <div className="property-item">
            <dt>Lanes</dt>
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
            <dt>Kiểu in</dt>
            <dd>{PRINT_TYPE_LABEL[product.printType]}</dd>
          </div>
          <div className="property-item">
            <dt>Kiểu túi</dt>
            <dd>{product.pouchStyle ? POUCH_STYLE_LABEL[product.pouchStyle] : "—"}</dd>
          </div>
          <div className="property-item">
            <dt>Khổ màng / Khổ TP</dt>
            <dd>{product.webWidthMm ?? "—"} mm / {product.finishedWidthMm ?? "—"} mm</dd>
          </div>
          <div className="property-item">
            <dt>Giá bán</dt>
            <dd>
              {product.sellingPrice !== null && product.sellingPrice !== undefined
                ? `${product.sellingPrice.toLocaleString("vi-VN")} đ`
                : "—"}
            </dd>
          </div>
        </dl>

        <div className="bom" data-testid="bom-panel" style={{ marginTop: "24px" }}>
          <h3 className="bom__title" style={{ marginBottom: "12px", fontSize: "15px", fontWeight: 600 }}>
            {TERM.bom}
          </h3>
          <BomVersionList product={product} />
          {canEditProduct ? (
            <div style={{ marginTop: "16px" }}>
              <BomEditor
                key={`${product.id}:${product.bom[0]?.version ?? 0}`}
                product={product}
                materials={materials}
              />
            </div>
          ) : null}
        </div>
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
