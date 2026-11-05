import { Form } from "react-router";

import type { MaterialRow } from "../../model/material.ts";
import { TERM } from "../labels.ts";

export function MaterialViewDrawer({
  material,
  canEdit,
  onClose,
  onEdit,
}: {
  material: MaterialRow;
  canEdit: boolean;
  onClose: () => void;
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
            <dt>Tên vật tư</dt>
            <dd className="property-item__name">{material.name}</dd>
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
      key={creating ? "create-material" : `${material.id}:${material.name}`}
    >
      <input type="hidden" name="intent" value={intent} />
      {creating ? null : <input type="hidden" name="id" value={material.id} />}

      <div className="drawer-form__body">
        <div className="guideline-input">
          <label htmlFor={`${scope}-name`} className="guideline-input__label">
            Tên vật tư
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
