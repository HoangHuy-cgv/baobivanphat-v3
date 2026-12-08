import type { CSSProperties, ReactNode, RefObject } from "react";

import { labelFor } from "../../../labels/index.ts";

export function CatalogTable({
  testId,
  wrapRef,
  padY,
  wrapClassName,
  colgroup,
  total,
  headers,
  label,
  children,
}: {
  testId: string;
  wrapRef?: RefObject<HTMLDivElement | null> | undefined;
  padY?: number;
  wrapClassName?: string | undefined;
  colgroup?: ReactNode;
  total: number;
  headers: ReactNode[];
  label?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={
        wrapClassName === undefined
          ? "catalog-table-wrap"
          : `catalog-table-wrap ${wrapClassName}`
      }
      ref={wrapRef}
      style={
        padY === undefined
          ? undefined
          : ({ "--row-pad": `${padY}px` } as CSSProperties)
      }
    >
      <table className="catalog-table" data-testid={testId} aria-label={label}>
        {colgroup}
        <thead>
          <tr>{headers}</tr>
        </thead>
        <tbody>
          {total === 0 ? (
            <tr>
              <td colSpan={headers.length} className="catalog-table__empty">
                {labelFor("empty", "list")}
              </td>
            </tr>
          ) : (
            children
          )}
        </tbody>
      </table>
    </div>
  );
}
