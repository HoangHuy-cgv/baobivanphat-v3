import { useState } from "react";

import type { MaterialRow } from "../../model/material.ts";
import type { ProductRow } from "../../model/product.ts";
import { Drawer } from "../Drawer.tsx";
import { CatalogPagination } from "../Pagination.tsx";
import { useTablePage } from "../table-page.ts";
import { ProductViewDrawer } from "./Drawers.tsx";
import { ProductForm } from "./Form.tsx";
import { ProductTable } from "./Table.tsx";

function filterProducts(products: ProductRow[], query: string): ProductRow[] {
  const q = query.trim().toLowerCase();
  if (q === "") return products;
  return products.filter(
    (product) => product.name.toLowerCase().includes(q) || product.code.toLowerCase().includes(q),
  );
}

export function ProductPage({
  products,
  materials,
  query,
  canEdit,
}: {
  products: ProductRow[];
  materials: MaterialRow[];
  query: string;
  canEdit: boolean;
}) {
  const [drawer, setDrawer] = useState<
    { mode: "view" | "edit"; product: ProductRow } | null
  >(null);
  const visible = filterProducts(products, query);
  const { wrapRef, padY, pageSize, safePage, pageCount, start, setPage, pageItems } =
    useTablePage(visible.length, query);
  const current =
    drawer === null
      ? null
      : products.find((product) => product.id === drawer.product.id) ?? drawer.product;

  return (
    <>
      <section className="catalog-section" data-testid="product-section">
        <ProductTable
          products={visible.slice(start, start + pageSize)}
          total={visible.length}
          start={start}
          wrapRef={wrapRef}
          padY={padY}
          onSelect={(product) => setDrawer({ mode: "view", product })}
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
        title={drawer === null ? "" : drawer.product.name}
        onClose={() => setDrawer(null)}
      >
        {current !== null && drawer?.mode === "edit" ? (
          <ProductForm
            scope="edit-product"
            intent="update_product"
            product={current}
            onCancel={() => setDrawer({ mode: "view", product: drawer.product })}
          />
        ) : current !== null && drawer?.mode === "view" ? (
          <ProductViewDrawer
            product={current}
            materials={materials}
            canEditProduct={canEdit}
            onClose={() => setDrawer(null)}
            onEdit={() => setDrawer({ mode: "edit", product: drawer.product })}
          />
        ) : null}
      </Drawer>
    </>
  );
}
