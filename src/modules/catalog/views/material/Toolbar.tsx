import { useState } from "react";

import { CatalogToolbar } from "../CatalogToolbar.tsx";
import { Drawer } from "../Drawer.tsx";
import { createSucceeded, type CatalogActionData } from "../catalog-action.ts";
import { TERM } from "../labels.ts";
import { MaterialForm } from "./Drawers.tsx";

export function MaterialToolbar({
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
      searchLabel="Tìm kiếm vật tư"
      placeholder="Tìm vật tư..."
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
          data-testid="open-create-material"
        >
          + {TERM.create_material}
        </button>
      ) : null}
      <Drawer isOpen={open} title={TERM.create_material} onClose={() => setCreating(false)}>
        <MaterialForm
          scope="create-material"
          intent="create_material"
          material={null}
          onCancel={() => setCreating(false)}
        />
      </Drawer>
    </CatalogToolbar>
  );
}
