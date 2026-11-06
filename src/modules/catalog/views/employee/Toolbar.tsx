import { useState } from "react";

import { EMPLOYEE_LABEL } from "../../../access/public.ts";
import { CatalogToolbar } from "../CatalogToolbar.tsx";
import { Drawer } from "../Drawer.tsx";
import { createSucceeded, type CatalogActionData } from "../catalog-action.ts";
import { EmployeeCreateForm } from "./Drawers.tsx";

export function EmployeeToolbar({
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
      searchLabel="Tìm kiếm nhân viên"
      placeholder="Tìm nhân viên, SĐT..."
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
          data-testid="open-create-employee"
        >
          + {EMPLOYEE_LABEL.create_employee}
        </button>
      ) : null}
      <Drawer
        isOpen={open}
        title={EMPLOYEE_LABEL.create_employee}
        onClose={() => setCreating(false)}
      >
        <EmployeeCreateForm onCancel={() => setCreating(false)} />
      </Drawer>
    </CatalogToolbar>
  );
}
