import type { CSSProperties, RefObject } from "react";

import type { MaterialRow } from "../../model/material.ts";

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
    <div
      className="catalog-table-wrap"
      ref={wrapRef}
      style={{ "--row-pad": `${padY}px` } as CSSProperties}
    >
      <table className="catalog-table" data-testid="material-list">
        <thead>
          <tr>
            <th style={{ width: "56px", textAlign: "center" }}>STT</th>
            <th>Tên vật tư</th>
          </tr>
        </thead>
        <tbody>
          {total === 0 ? (
            <tr>
              <td colSpan={2} className="catalog-table__empty">
                Không có dữ liệu phù hợp
              </td>
            </tr>
          ) : (
            materials.map((material, index) => (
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
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
