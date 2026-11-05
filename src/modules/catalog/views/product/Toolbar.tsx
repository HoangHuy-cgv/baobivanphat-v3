import { useState } from "react";

import type { ProductRow } from "../../model/product.ts";
import { CatalogToolbar } from "../CatalogToolbar.tsx";
import { Drawer } from "../Drawer.tsx";
import { createSucceeded, type CatalogActionData } from "../catalog-action.ts";
import { TERM } from "../labels.ts";
import { ProductForm } from "./Form.tsx";

export function ProductToolbar({
  actionData,
  query,
  onQuery,
  canCreate,
}: {
  actionData: CatalogActionData | undefined;
  query: string;
  onQuery: (query: string) => void;
  canCreate: boolean;
}) {
  const [createOpenedOn, setCreateOpenedOn] = useState<CatalogActionData | undefined>(undefined);
  const [creating, setCreating] = useState(false);
  const open = creating && !createSucceeded(createOpenedOn, actionData);

  return (
    <CatalogToolbar
      searchLabel="Tìm kiếm sản phẩm"
      placeholder="Tìm sản phẩm..."
      query={query}
      onQuery={onQuery}
    >
      {canCreate ? (
        <button
          type="button"
          className="button button--primary"
          onClick={() => {
            setCreateOpenedOn(actionData);
            setCreating(true);
          }}
          data-testid="open-create-product"
        >
          + {TERM.create_product}
        </button>
      ) : null}
      <Drawer isOpen={open} title={TERM.create_product} onClose={() => setCreating(false)}>
        <ProductForm
          scope="create-product"
          intent="create_product"
          product={null}
          onCancel={() => setCreating(false)}
        />
      </Drawer>
    </CatalogToolbar>
  );
}
