import type { RefObject } from "react";

import { type MaterialRow } from "../../model/material.ts";
import { labelFor } from "../../../../labels/index.ts";
import { CatalogTable } from "../../../platform/public.ts";
import { MATERIAL_GROUP_LABEL, MATERIAL_UNIT_LABEL } from "../labels.ts";

export function MaterialTable({
  materials,
  total,
  start,
  wrapRef,
  padY,
  onSelect,
}: {
  materials: MaterialRow[];
  total: number;
  start: number;
  wrapRef: RefObject<HTMLDivElement | null>;
  padY: number;
  onSelect: (material: MaterialRow) => void;
}) {
  return (
    <CatalogTable
      testId="material-list"
      wrapRef={wrapRef}
      padY={padY}
      total={total}
      headers={[
        <th key="material-name">{labelFor("field", "material_name")}</th>,
        <th key="material-group">{labelFor("field", "material_group")}</th>,
        <th key="material-spec">{labelFor("field", "material_spec")}</th>,
        <th key="unit">{labelFor("field", "unit")}</th>,
      ]}
    >
      {materials.map((material, index) => (
        <tr
          key={material.id}
          className="catalog-table__row"
          data-testid="material-row"
          data-material-code={material.code}
          data-material-id={material.id}
          data-item-id={material.id}
          onClick={() => onSelect(material)}
        >
          <td style={{ textAlign: "center", color: "var(--text-muted)" }}>
            {start + index + 1}
          </td>
          <td>{material.name}</td>
          <td>{material.group === null ? "—" : MATERIAL_GROUP_LABEL[material.group]}</td>
          <td>{material.spec ?? "—"}</td>
          <td>{material.unit === null ? "—" : MATERIAL_UNIT_LABEL[material.unit]}</td>
        </tr>
      ))}
    </CatalogTable>
  );
}
