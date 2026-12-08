import { useState } from "react";
import { Form } from "react-router";

import {
  MATERIAL_GROUPS,
  MATERIAL_UNITS,
  NAME_LIMIT,
  PLY_VALUES,
  SPEC_LIMIT,
  type MaterialGroup,
  type MaterialRow,
} from "../../model/material.ts";
import { isOneOf } from "../../model/record.ts";
import { labelFor } from "../../../../labels/index.ts";
import {
  DrawerFooter,
  formatGroupedInput,
  InlineField,
  parseGroupedInput,
} from "../../../platform/public.ts";
import {
  MATERIAL_GROUP_LABEL,
  MATERIAL_UNIT_LABEL,
  TERM,
  materialKindLabel,
  materialKindOptions,
} from "../labels.ts";

function MaterialAttrNumber({
  scope,
  field,
  name,
  label,
  value,
}: {
  scope: string;
  field: string;
  name: string;
  label: string;
  value: number | null;
}) {
  const [raw, setRaw] = useState(value === null ? "" : String(value));
  return (
    <InlineField
      prefix={
        <label
          className="catalog-unit-box__prefix"
          htmlFor={`${scope}-${field}`}
        >
          {label}
        </label>
      }
    >
      <input type="hidden" name={name} value={raw} />
      <input
        className="inline-field__input num"
        type="text"
        inputMode="numeric"
        id={`${scope}-${field}`}
        aria-label={label}
        placeholder="0"
        value={formatGroupedInput(raw, false)}
        onChange={(event) =>
          setRaw(parseGroupedInput(event.target.value, false))
        }
        data-testid={`${scope}-${field}`}
      />
    </InlineField>
  );
}

export function MaterialViewDrawer({
  material,
  canEdit,
  onEdit,
}: {
  material: MaterialRow;
  canEdit: boolean;
  onEdit: () => void;
}) {
  const kindDisplay = materialKindLabel(material.group, material.kind);
  return (
    <div className="drawer-view">
      <div className="drawer-view__body">
        <dl className="catalog-spec-grid">
          <div className="catalog-spec-item">
            <dt>{TERM.material_group}</dt>
            <dd>
              {material.group === null
                ? "—"
                : MATERIAL_GROUP_LABEL[material.group]}
            </dd>
          </div>
          <div className="catalog-spec-item">
            <dt>{TERM.material_unit}</dt>
            <dd>
              {material.unit === null
                ? "—"
                : MATERIAL_UNIT_LABEL[material.unit]}
            </dd>
          </div>
          {kindDisplay !== null ? (
            <div className="catalog-spec-item">
              <dt>{TERM.material_kind}</dt>
              <dd>{kindDisplay}</dd>
            </div>
          ) : null}
          {material.widthMm !== null ? (
            <div className="catalog-spec-item">
              <dt>{TERM.material_width_mm}</dt>
              <dd className="num">{material.widthMm}</dd>
            </div>
          ) : null}
          {material.thicknessMic !== null ? (
            <div className="catalog-spec-item">
              <dt>{TERM.material_thickness_mic}</dt>
              <dd className="num">{material.thicknessMic}</dd>
            </div>
          ) : null}
          {material.packKg !== null ? (
            <div className="catalog-spec-item">
              <dt>{TERM.pack_kg}</dt>
              <dd className="num">
                {formatGroupedInput(String(material.packKg), false)}
              </dd>
            </div>
          ) : null}
          {material.mixNote !== null ? (
            <div className="catalog-spec-item">
              <dt>{TERM.mix_note}</dt>
              <dd>{material.mixNote}</dd>
            </div>
          ) : null}
          {material.sizeMm !== null ? (
            <div className="catalog-spec-item">
              <dt>{TERM.size_mm}</dt>
              <dd className="num">{material.sizeMm}</dd>
            </div>
          ) : null}
          {material.colour !== null ? (
            <div className="catalog-spec-item">
              <dt>{TERM.material_colour}</dt>
              <dd>{material.colour}</dd>
            </div>
          ) : null}
          {material.lengthMm !== null ? (
            <div className="catalog-spec-item">
              <dt>{TERM.material_length_mm}</dt>
              <dd className="num">{material.lengthMm}</dd>
            </div>
          ) : null}
          {material.heightMm !== null ? (
            <div className="catalog-spec-item">
              <dt>{TERM.material_height_mm}</dt>
              <dd className="num">{material.heightMm}</dd>
            </div>
          ) : null}
          {material.ply !== null ? (
            <div className="catalog-spec-item">
              <dt>{TERM.ply}</dt>
              <dd className="num">{material.ply}</dd>
            </div>
          ) : null}
          {material.spec !== null ? (
            <div className="catalog-spec-item catalog-spec-item--full">
              <dt>{TERM.material_spec}</dt>
              <dd>{material.spec}</dd>
            </div>
          ) : null}
        </dl>

        {material.fullName ? (
          <details className="catalog-details">
            <summary>{TERM.material_full_name}</summary>
            <dl className="catalog-spec-grid">
              <div className="catalog-spec-item catalog-spec-item--full">
                <dt>{TERM.material_full_name}</dt>
                <dd>{material.fullName}</dd>
              </div>
            </dl>
          </details>
        ) : null}
      </div>

      {canEdit ? (
        <div className="drawer-footer">
          <button
            type="button"
            className="button button--primary"
            onClick={onEdit}
          >
            Sửa
          </button>
        </div>
      ) : null}
    </div>
  );
}

function MaterialGroupFields({
  scope,
  group,
  material,
}: {
  scope: string;
  group: MaterialGroup | null;
  material: MaterialRow | null;
}) {
  const sameGroup = material !== null && material.group === group;
  const kindOptions = materialKindOptions(group);
  if (group === "film") {
    return (
      <div className="catalog-grid-2">
        <MaterialAttrNumber
          scope={scope}
          field="width-mm"
          name="widthMm"
          label={TERM.material_width_mm}
          value={sameGroup ? material.widthMm : null}
        />
        <MaterialAttrNumber
          scope={scope}
          field="thickness-mic"
          name="thicknessMic"
          label={TERM.material_thickness_mic}
          value={sameGroup ? material.thicknessMic : null}
        />
      </div>
    );
  }
  if (group === "chemical") {
    return (
      <>
        <div className="catalog-grid-2">
          <label className="field">
            <span className="field__label">{TERM.material_kind}</span>
            <select
              className="field__input"
              id={`${scope}-kind`}
              name="kind"
              aria-label={TERM.material_kind}
              defaultValue={sameGroup ? (material.kind ?? "") : ""}
              data-testid={`${scope}-kind`}
            >
              <option value="">{TERM.material_kind}…</option>
              {kindOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <MaterialAttrNumber
            scope={scope}
            field="pack-kg"
            name="packKg"
            label={TERM.pack_kg}
            value={sameGroup ? material.packKg : null}
          />
        </div>
        <label className="field">
          <span className="field__label">{TERM.mix_note}</span>
          <input
            className="field__input"
            id={`${scope}-mix-note`}
            name="mixNote"
            aria-label={TERM.mix_note}
            defaultValue={sameGroup ? (material.mixNote ?? "") : ""}
            placeholder={`${TERM.mix_note}...`}
            maxLength={SPEC_LIMIT}
            data-testid={`${scope}-mix-note`}
          />
        </label>
      </>
    );
  }
  if (group === "accessory") {
    return (
      <>
        <div className="catalog-grid-2">
          <label className="field">
            <span className="field__label">{TERM.material_kind}</span>
            <select
              className="field__input"
              id={`${scope}-kind`}
              name="kind"
              aria-label={TERM.material_kind}
              defaultValue={sameGroup ? (material.kind ?? "") : ""}
              data-testid={`${scope}-kind`}
            >
              <option value="">{TERM.material_kind}…</option>
              {kindOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <MaterialAttrNumber
            scope={scope}
            field="size-mm"
            name="sizeMm"
            label={TERM.size_mm}
            value={sameGroup ? material.sizeMm : null}
          />
        </div>
        <label className="field">
          <span className="field__label">{TERM.material_colour}</span>
          <input
            className="field__input"
            id={`${scope}-colour`}
            name="colour"
            aria-label={TERM.material_colour}
            defaultValue={sameGroup ? (material.colour ?? "") : ""}
            placeholder={`${TERM.material_colour}...`}
            maxLength={SPEC_LIMIT}
            data-testid={`${scope}-colour`}
          />
        </label>
      </>
    );
  }
  if (group === "packaging") {
    return (
      <>
        <div className="catalog-grid-2">
          <label className="field">
            <span className="field__label">{TERM.material_kind}</span>
            <select
              className="field__input"
              id={`${scope}-kind`}
              name="kind"
              aria-label={TERM.material_kind}
              defaultValue={sameGroup ? (material.kind ?? "") : ""}
              data-testid={`${scope}-kind`}
            >
              <option value="">{TERM.material_kind}…</option>
              {kindOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field__label">{TERM.ply}</span>
            <select
              className="field__input"
              id={`${scope}-ply`}
              name="ply"
              aria-label={TERM.ply}
              defaultValue={
                sameGroup && material.ply !== null ? String(material.ply) : ""
              }
              data-testid={`${scope}-ply`}
            >
              <option value="">{TERM.ply}…</option>
              {PLY_VALUES.map((ply) => (
                <option key={ply} value={String(ply)}>
                  {`${ply} ${TERM.ply.toLowerCase()}`}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="catalog-grid-2">
          <MaterialAttrNumber
            scope={scope}
            field="length-mm"
            name="lengthMm"
            label={TERM.material_length_mm}
            value={sameGroup ? material.lengthMm : null}
          />
          <MaterialAttrNumber
            scope={scope}
            field="width-mm"
            name="widthMm"
            label={TERM.material_width_mm}
            value={sameGroup ? material.widthMm : null}
          />
        </div>
        <MaterialAttrNumber
          scope={scope}
          field="height-mm"
          name="heightMm"
          label={TERM.material_height_mm}
          value={sameGroup ? material.heightMm : null}
        />
      </>
    );
  }
  if (group === "scrap") {
    return (
      <label className="field">
        <span className="field__label">{TERM.material_kind}</span>
        <select
          className="field__input"
          id={`${scope}-kind`}
          name="kind"
          aria-label={TERM.material_kind}
          defaultValue={sameGroup ? (material.kind ?? "") : ""}
          data-testid={`${scope}-kind`}
        >
          <option value="">{TERM.material_kind}…</option>
          {kindOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return null;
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
  const [group, setGroup] = useState<MaterialGroup | null>(
    creating ? null : material.group,
  );

  return (
    <Form method="post" className="partner-drawer-form" data-testid={scope}>
      <input type="hidden" name="intent" value={intent} />
      {creating ? null : <input type="hidden" name="id" value={material.id} />}
      {creating ? null : (
        <input type="hidden" name="updatedAt" value={material.updatedAt} />
      )}

      <div className="drawer-form__body">
        <label className="field">
          <span className="field__label">
            {labelFor("field", "material_name")}
          </span>
          <input
            className="field__input"
            name="name"
            id={`${scope}-name`}
            aria-label={labelFor("field", "material_name")}
            defaultValue={creating ? "" : material.name}
            placeholder={`${labelFor("field", "material_name")}...`}
            required
            maxLength={NAME_LIMIT}
            data-testid={`${scope}-name`}
          />
        </label>

        <label className="field">
          <span className="field__label">{TERM.material_full_name}</span>
          <input
            className="field__input"
            name="fullName"
            id={`${scope}-full-name`}
            aria-label={TERM.material_full_name}
            defaultValue={creating ? "" : (material.fullName ?? "")}
            placeholder={`${TERM.material_full_name}...`}
            maxLength={NAME_LIMIT}
            data-testid={`${scope}-full-name`}
          />
        </label>

        <div className="catalog-grid-2">
          <label className="field">
            <span className="field__label">{TERM.material_group}</span>
            <select
              className="field__input"
              id={`${scope}-group`}
              name="group"
              value={group ?? ""}
              onChange={(event) => {
                const next = event.target.value;
                setGroup(isOneOf(MATERIAL_GROUPS, next) ? next : null);
              }}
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
          </label>

          <label className="field">
            <span className="field__label">{TERM.material_unit}</span>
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
          </label>
        </div>

        <MaterialGroupFields
          key={group ?? "none"}
          scope={scope}
          group={group}
          material={material}
        />

        <label className="field">
          <span className="field__label">{TERM.material_spec}</span>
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
        </label>
      </div>

      <DrawerFooter
        onCancel={onCancel}
        submitLabel={creating ? TERM.create_material : TERM.save}
        submitTestId={creating ? "create-material-submit" : "save-material"}
      />
    </Form>
  );
}
