import { useState } from "react";

import { EmployeePanel, type EmployeeWithLockout } from "../../../access/public.ts";
import { Drawer } from "../Drawer.tsx";
import { CatalogPagination } from "../Pagination.tsx";
import { matchesQuery, useTablePage } from "../table-page.ts";
import { EmployeeManageDrawer, EmployeeRoleForm } from "./Drawers.tsx";

function filterEmployees(employees: EmployeeWithLockout[], query: string): EmployeeWithLockout[] {
  return employees.filter((employee) =>
    matchesQuery(query, [employee.name, employee.shortName, employee.phone]),
  );
}

export function EmployeePage({
  employees,
  query,
  canEdit,
  canUnlock,
}: {
  employees: EmployeeWithLockout[];
  query: string;
  canEdit: boolean;
  canUnlock: boolean;
}) {
  const [drawer, setDrawer] = useState<
    { mode: "view" | "edit"; employee: EmployeeWithLockout } | null
  >(null);
  const visible = filterEmployees(employees, query);
  const { wrapRef, padY, pageSize, safePage, pageCount, start, setPage, pageItems } =
    useTablePage(visible.length, query);
  const view =
    drawer === null ? null : employees.find((employee) => employee.id === drawer.employee.id);

  return (
    <>
      <EmployeePanel
        employees={visible.slice(start, start + pageSize)}
        empty={visible.length === 0}
        startIndex={start}
        wrapRef={wrapRef}
        padY={padY}
        pagination={
          <CatalogPagination
            safePage={safePage}
            pageCount={pageCount}
            pageItems={pageItems}
            onPageChange={setPage}
          />
        }
        onSelect={(employee) => setDrawer({ mode: "view", employee })}
        canUnlock={canUnlock}
      />

      <Drawer
        isOpen={drawer !== null}
        title={drawer === null ? "" : drawer.employee.shortName || drawer.employee.name}
        onClose={() => setDrawer(null)}
      >
        {drawer?.mode === "edit" && view ? (
          <EmployeeRoleForm
            employee={view}
            onCancel={() =>
              setDrawer({ mode: "view", employee: drawer.employee })
            }
          />
        ) : drawer?.mode === "view" ? (
          <EmployeeManageDrawer
            employee={drawer.employee}
            canEdit={canEdit}
            onEdit={() => setDrawer({ mode: "edit", employee: drawer.employee })}
          />
        ) : null}
      </Drawer>
    </>
  );
}
