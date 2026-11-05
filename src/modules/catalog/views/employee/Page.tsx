import { useState } from "react";

import { EmployeeViewDrawer, EmployeePanel, type EmployeeWithLockout } from "../../../access/public.ts";
import { Drawer } from "../Drawer.tsx";
import { CatalogPagination } from "../Pagination.tsx";
import { useTablePage } from "../table-page.ts";

function filterEmployees(employees: EmployeeWithLockout[], query: string): EmployeeWithLockout[] {
  const q = query.trim().toLowerCase();
  if (q === "") return employees;
  return employees.filter(
    (employee) =>
      employee.name.toLowerCase().includes(q) ||
      employee.shortName.toLowerCase().includes(q) ||
      employee.phone.toLowerCase().includes(q),
  );
}

export function EmployeePage({
  employees,
  query,
}: {
  employees: EmployeeWithLockout[];
  query: string;
}) {
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const visible = filterEmployees(employees, query);
  const { wrapRef, padY, pageSize, safePage, pageCount, start, setPage, pageItems } =
    useTablePage(visible.length, query);
  const view =
    employeeId === null ? null : employees.find((employee) => employee.id === employeeId) ?? null;

  return (
    <>
      <EmployeePanel
        employees={visible.slice(start, start + pageSize)}
        empty={visible.length === 0}
        startIndex={start}
        wrapRef={wrapRef}
        padY={padY}
        onSelect={(employee) => setEmployeeId(employee.id)}
        pagination={
          <CatalogPagination
            safePage={safePage}
            pageCount={pageCount}
            pageItems={pageItems}
            onPageChange={setPage}
          />
        }
      />

      <Drawer
        isOpen={view !== null}
        title={view === null ? "" : view.shortName || view.name}
        onClose={() => setEmployeeId(null)}
      >
        {view === null ? null : <EmployeeViewDrawer employee={view} />}
      </Drawer>
    </>
  );
}
