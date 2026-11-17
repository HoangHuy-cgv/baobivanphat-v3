import type { CSSProperties, ReactNode, RefObject } from "react";

export function CatalogTable({
  testId,
  wrapRef,
  padY,
  total,
  headers,
  children,
}: {
  testId: string;
  wrapRef: RefObject<HTMLDivElement | null>;
  padY: number;
  total: number;
  headers: ReactNode[];
  children: ReactNode;
}) {
  return (
    <div
      className="catalog-table-wrap"
      ref={wrapRef}
      style={{ "--row-pad": `${padY}px` } as CSSProperties}
    >
      <table className="catalog-table" data-testid={testId}>
        <thead>
          <tr>
            <th style={{ width: "56px", textAlign: "center" }}>STT</th>
            {headers}
          </tr>
        </thead>
        <tbody>
          {total === 0 ? (
            <tr>
              <td colSpan={headers.length + 1} className="catalog-table__empty">
                Không có dữ liệu phù hợp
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
