import { useState } from "react";

import { CatalogToolbar } from "../CatalogToolbar.tsx";
import { Drawer } from "../Drawer.tsx";
import { createSucceeded, type CatalogActionData } from "../catalog-action.ts";
import { TERM } from "../labels.ts";
import { PartnerForm } from "./Form.tsx";

export function PartnerToolbar({
  actionData,
  query,
  onQuery,
  canCreate,
  salespeople,
}: {
  actionData: CatalogActionData | undefined;
  query: string;
  onQuery: (query: string) => void;
  canCreate: boolean;
  salespeople: { id: string; name: string }[];
}) {
  const [createOpenedOn, setCreateOpenedOn] = useState<CatalogActionData | undefined>(undefined);
  const [creating, setCreating] = useState(false);
  const open = creating && !createSucceeded(createOpenedOn, actionData);

  return (
    <CatalogToolbar
      searchLabel="Tìm kiếm đối tác"
      placeholder="Tìm đối tác, mã, MST..."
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
          data-testid="open-create-partner"
        >
          + {TERM.create_partner}
        </button>
      ) : null}
      <Drawer isOpen={open} title={TERM.create_partner} onClose={() => setCreating(false)}>
        <PartnerForm
          scope="create-partner"
          intent="create_partner"
          partner={null}
          salespeople={salespeople}
          onCancel={() => setCreating(false)}
        />
      </Drawer>
    </CatalogToolbar>
  );
}
