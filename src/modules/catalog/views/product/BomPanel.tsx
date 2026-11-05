import { useState } from "react";
import { Form } from "react-router";

import type { MaterialRow } from "../../model/material.ts";
import { bomUnits, type BomVersionRow } from "../../model/bom.ts";
import type { ProductRow } from "../../model/product.ts";
import { BOM_UNIT_LABEL, LABEL, TERM } from "../labels.ts";

type BomDraft = { materialId: string; quantity: string };

function latestBomDraft(versions: BomVersionRow[]): BomDraft[] {
  const latest = versions[0];
  if (!latest) return [{ materialId: "", quantity: "" }];
  return latest.lines.map((line) => ({
    materialId: line.materialId,
    quantity: line.quantity,
  }));
}

function bomUnitText(group: ProductRow["productGroup"]): string {
  const units = bomUnits(group);
  return `${BOM_UNIT_LABEL[units.quantity]}/${BOM_UNIT_LABEL[units.per]}`;
}

function savedAtText(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour12: false,
  });
}

function BomVersionList({ product }: { product: ProductRow }) {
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

function BomEditor({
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

export function BomPanel({
  product,
  materials,
  canEditProduct,
}: {
  product: ProductRow;
  materials: MaterialRow[];
  canEditProduct: boolean;
}) {
  return (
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
  );
}
