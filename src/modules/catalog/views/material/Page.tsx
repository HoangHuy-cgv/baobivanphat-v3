import { useState } from "react";

import type { MaterialRow } from "../../model/material.ts";
import { Drawer } from "../Drawer.tsx";
import { CatalogPagination } from "../Pagination.tsx";
import { useTablePage } from "../table-page.ts";
import { MaterialForm, MaterialViewDrawer } from "./Drawers.tsx";
import { MaterialTable } from "./Table.tsx";

function filterMaterials(materials: MaterialRow[], query: string): MaterialRow[] {
  const q = query.trim().toLowerCase();
  if (q === "") return materials;
  return materials.filter(
    (material) =>
      material.name.toLowerCase().includes(q) || material.code.toLowerCase().includes(q),
  );
}

export function MaterialPage({
  materials,
  query,
  canEdit,
}: {
  materials: MaterialRow[];
  query: string;
  canEdit: boolean;
}) {
  const [drawer, setDrawer] = useState<
    { mode: "view" | "edit"; material: MaterialRow } | null
  >(null);
  const visible = filterMaterials(materials, query);
  const { wrapRef, padY, pageSize, safePage, pageCount, start, setPage, pageItems } =
    useTablePage(visible.length, query);

  return (
    <>
      <section className="catalog-section" data-testid="material-section">
        <MaterialTable
          materials={visible.slice(start, start + pageSize)}
          total={visible.length}
          start={start}
          wrapRef={wrapRef}
          padY={padY}
          onSelect={(material) => setDrawer({ mode: "view", material })}
        />
        <CatalogPagination
          safePage={safePage}
          pageCount={pageCount}
          pageItems={pageItems}
          onPageChange={setPage}
        />
      </section>

      <Drawer
        isOpen={drawer !== null}
        title={drawer === null ? "" : drawer.material.name}
        onClose={() => setDrawer(null)}
      >
        {drawer?.mode === "edit" ? (
          <MaterialForm
            scope="edit-material"
            intent="update_material"
            material={drawer.material}
            onCancel={() => setDrawer({ mode: "view", material: drawer.material })}
          />
        ) : drawer?.mode === "view" ? (
          <MaterialViewDrawer
            material={drawer.material}
            canEdit={canEdit}
            onClose={() => setDrawer(null)}
            onEdit={() => setDrawer({ mode: "edit", material: drawer.material })}
          />
        ) : null}
      </Drawer>
    </>
  );
}
