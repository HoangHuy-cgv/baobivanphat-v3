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
        <dl className="catalog-spec-grid">
          <div className="catalog-spec-item">
            <dt>{TERM.material_group}</dt>
            <dd>{material.group === null ? "—" : MATERIAL_GROUP_LABEL[material.group]}</dd>
          </div>
          <div className="catalog-spec-item">
            <dt>{TERM.material_unit}</dt>
            <dd>{material.unit === null ? "—" : MATERIAL_UNIT_LABEL[material.unit]}</dd>
          </div>
          <div className="catalog-spec-item catalog-spec-item--full">
            <dt>{TERM.material_spec}</dt>
            <dd>{material.spec ?? "—"}</dd>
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
        <input
          className="field__input"
          name="name"
          id={`${scope}-name`}
          aria-label={labelFor("field", "material_name")}
          defaultValue={creating ? "" : material.name}
          placeholder={`${labelFor("field", "material_name")}...`}
          required
          maxLength={200}
          data-testid={`${scope}-name`}
        />

        <div className="catalog-grid-2">
          <select
            className="field__input"
            id={`${scope}-group`}
            name="group"
            defaultValue={creating ? "" : (material.group ?? "")}
            aria-label={TERM.material_group}
            data-testid={`${scope}-group`}
          >
            <option value="">{TERM.material_group}…</option>
            {MATERIAL_GROUPS.map((code) => (
              <option key={code} value={code}>
                {MATERIAL_GROUP_LABEL[code]}
              </option>
            ))}
          </select>

          <select
            className="field__input"
            id={`${scope}-unit`}
            name="unit"
            defaultValue={creating ? "" : (material.unit ?? "")}
            aria-label={TERM.material_unit}
            data-testid={`${scope}-unit`}
          >
            <option value="">{TERM.material_unit}…</option>
            {MATERIAL_UNITS.map((code) => (
              <option key={code} value={code}>
                {MATERIAL_UNIT_LABEL[code]}
              </option>
            ))}
          </select>
        </div>

        <input
          className="field__input"
          name="spec"
          id={`${scope}-spec`}
          aria-label={TERM.material_spec}
          defaultValue={creating ? "" : (material.spec ?? "")}
          placeholder={`${TERM.material_spec}...`}
          maxLength={SPEC_LIMIT}
          data-testid={`${scope}-spec`}
        />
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
