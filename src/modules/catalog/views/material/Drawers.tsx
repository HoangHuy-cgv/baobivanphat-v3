import { Form } from "react-router";

import {
  MATERIAL_GROUPS,
  MATERIAL_UNITS,
  SPEC_LIMIT,
  type MaterialRow,
} from "../../model/material.ts";
import { labelFor } from "../../../../labels/index.ts";
import { MATERIAL_GROUP_LABEL, MATERIAL_UNIT_LABEL, TERM } from "../labels.ts";

export function MaterialViewDrawer({
  material,
  canEdit,
  onEdit,
}: {
  material: MaterialRow;
  canEdit: boolean;
  onEdit: () => void;
}) {
  return (
    <div className="drawer-view">
      <div className="drawer-view__body">
        <dl className="property-list">
          <div className="property-item">
            <dt>Mã vật tư</dt>
            <dd>
              <code className="code">{material.code}</code>
            </dd>
          </div>
          <div className="property-item">
            <dt>{labelFor("field", "material_name")}</dt>
            <dd className="property-item__name">{material.name}</dd>
          </div>
          <div className="property-item">
            <dt>{TERM.material_group}</dt>
            <dd>{material.group === null ? "—" : MATERIAL_GROUP_LABEL[material.group]}</dd>
          </div>
          <div className="property-item">
            <dt>{TERM.material_spec}</dt>
            <dd>{material.spec ?? "—"}</dd>
          </div>
          <div className="property-item">
            <dt>{TERM.material_unit}</dt>
            <dd>{material.unit === null ? "—" : MATERIAL_UNIT_LABEL[material.unit]}</dd>
          </div>
        </dl>
      </div>

      <div className="drawer-footer drawer-footer--right">
        {canEdit ? (
          <button
            type="button"
            className="button button--primary"
            onClick={onEdit}
          >
            Sửa
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function MaterialForm({
  scope,
  intent,
  material,
  onCancel,
}: {
  scope: string;
  intent: "create_material" | "update_material";
  material: MaterialRow | null;
  onCancel?: () => void;
}) {
  const creating = material === null;

  return (
    <Form
      method="post"
      className="partner-drawer-form"
      data-testid={scope}
      key={
        creating
          ? "create-material"
          : `${material.id}:${material.name}:${material.group ?? ""}:${material.spec ?? ""}:${material.unit ?? ""}`
      }
    >
      <input type="hidden" name="intent" value={intent} />
      {creating ? null : <input type="hidden" name="id" value={material.id} />}

      <div className="drawer-form__body">
        <div className="guideline-input">
          <label htmlFor={`${scope}-name`} className="guideline-input__label">
            {labelFor("field", "material_name")}
          </label>
          <input
            className="guideline-input__field"
            name="name"
            id={`${scope}-name`}
            defaultValue={creating ? "" : material.name}
            placeholder="Nhập tên vật tư..."
            required
            maxLength={200}
            data-testid={`${scope}-name`}
          />
        </div>

        <div className="guideline-input">
          <label htmlFor={`${scope}-group`} className="guideline-input__label">
            {TERM.material_group}
          </label>
          <select
            className="field__input"
            id={`${scope}-group`}
            name="group"
            defaultValue={creating ? "" : (material.group ?? "")}
            aria-label={TERM.material_group}
            data-testid={`${scope}-group`}
          >
            <option value="">—</option>
            {MATERIAL_GROUPS.map((code) => (
              <option key={code} value={code}>
                {MATERIAL_GROUP_LABEL[code]}
              </option>
            ))}
          </select>
        </div>

        <div className="guideline-input">
          <label htmlFor={`${scope}-spec`} className="guideline-input__label">
            {TERM.material_spec}
          </label>
          <input
            className="guideline-input__field"
            name="spec"
            id={`${scope}-spec`}
            defaultValue={creating ? "" : (material.spec ?? "")}
            placeholder="Nhập quy cách..."
            maxLength={SPEC_LIMIT}
            data-testid={`${scope}-spec`}
          />
        </div>

        <div className="guideline-input">
          <label htmlFor={`${scope}-unit`} className="guideline-input__label">
            {TERM.material_unit}
          </label>
          <select
            className="field__input"
            id={`${scope}-unit`}
            name="unit"
            defaultValue={creating ? "" : (material.unit ?? "")}
            aria-label={TERM.material_unit}
            data-testid={`${scope}-unit`}
          >
            <option value="">—</option>
            {MATERIAL_UNITS.map((code) => (
              <option key={code} value={code}>
                {MATERIAL_UNIT_LABEL[code]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="drawer-footer">
        {onCancel ? (
          <button type="button" className="button button--ghost" onClick={onCancel}>
            {labelFor("action", "cancel")}
          </button>
        ) : null}
        <button
          className="button button--primary"
          type="submit"
          aria-label={creating ? TERM.create_material : TERM.save}
          title={creating ? TERM.create_material : TERM.save}
          data-testid={creating ? "create-material-submit" : "save-material"}
        >
          {creating ? TERM.create_material : TERM.save}
        </button>
      </div>
    </Form>
  );
}
