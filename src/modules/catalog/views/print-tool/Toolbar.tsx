import { useState } from "react";

import type { PartnerRow } from "../../model/partner.ts";
import { CatalogToolbar } from "../CatalogToolbar.tsx";
import { Drawer } from "../Drawer.tsx";
import { createSucceeded, type CatalogActionData } from "../catalog-action.ts";
import { TERM } from "../labels.ts";
import { PrintToolForm, printToolCustomers } from "./Drawers.tsx";

export function PrintToolToolbar({
  actionData,
  query,
  onQuery,
  canCreate,
  partners,
}: {
  actionData: CatalogActionData | undefined;
  query: string;
  onQuery: (query: string) => void;
  canCreate: boolean;
  partners: PartnerRow[];
}) {
  const [createOpenedOn, setCreateOpenedOn] = useState<CatalogActionData | undefined>(undefined);
  const [creating, setCreating] = useState(false);
  const open = creating && !createSucceeded(createOpenedOn, actionData);

  return (
    <CatalogToolbar
      searchLabel="Tìm kiếm trục in"
      placeholder={`Tìm ${TERM.print_tool_code.toLowerCase()}...`}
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
          data-testid="open-create-print-tool"
        >
          + {TERM.create_print_tool}
        </button>
      ) : null}
      <Drawer isOpen={open} title={TERM.create_print_tool} onClose={() => setCreating(false)}>
        <PrintToolForm
          scope="create-print-tool"
          intent="create_print_tool"
          tool={null}
          customers={printToolCustomers(partners, null)}
          onCancel={() => setCreating(false)}
        />
      </Drawer>
    </CatalogToolbar>
  );
}
