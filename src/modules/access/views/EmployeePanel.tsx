import { Form } from "react-router";
import type { ReactNode, RefObject } from "react";

import type { EmployeeWithLockout } from "../model/employee.ts";
import { CatalogTable } from "../../platform/public.ts";
import { EMPLOYEE_LABEL, ROLE_LABEL } from "./labels.ts";

export function EmployeePanel({
  employees,
  total,
  wrapRef,
  padY,
  pagination,
  onSelect,
  canUnlock,
}: {
  employees: readonly EmployeeWithLockout[];
  total: number;
  wrapRef: RefObject<HTMLDivElement | null>;
  padY: number;
  pagination: ReactNode;
  onSelect: (employee: EmployeeWithLockout) => void;
  canUnlock: boolean;
}) {
  return (
    <section className="catalog-section" data-testid="unlock-section">
      <CatalogTable
        testId="employee-list"
        wrapRef={wrapRef}
        padY={padY}
        total={total}
        headers={[
          <th scope="col" key="employee">{EMPLOYEE_LABEL.employee}</th>,
          <th scope="col" key="phone-number">{EMPLOYEE_LABEL.phone_number}</th>,
          <th scope="col" key="role">{EMPLOYEE_LABEL.role}</th>,
          <th scope="col" key="status" className="center" style={{ width: "140px" }}>{EMPLOYEE_LABEL.status}</th>,
          <th scope="col" key="action" className="center" style={{ width: "120px" }}>{EMPLOYEE_LABEL.action}</th>,
        ]}
      >
        {employees.map((employee) => (
          <tr
            key={employee.id}
            className="catalog-table__row"
            data-testid="employee-row"
            data-employee-id={employee.id}
            onClick={() => onSelect(employee)}
          >
            <td>
              <span className="partner-table__name">{employee.name}</span>
            </td>
            <td>{employee.phone}</td>
            <td>{ROLE_LABEL[employee.role]}</td>
            <td className="center">
              <span
                className={`status-badge status-badge--${employee.isLocked ? "locked" : employee.status !== "active" ? "inactive" : "active"}`}
              >
                {employee.isLocked
                  ? EMPLOYEE_LABEL.locked
                  : employee.status !== "active"
                    ? EMPLOYEE_LABEL.inactive
                    : EMPLOYEE_LABEL.active}
              </span>
            </td>
            <td className="center">
              {employee.isLocked && canUnlock ? (
                <Form
                  method="post"
                  style={{ display: "inline" }}
                  onClick={(event) => event.stopPropagation()}
                >
                  <input type="hidden" name="intent" value="unlock" />
                  <input type="hidden" name="phone" value={employee.phone} />
                  <button
                    type="submit"
                    className="button button--secondary"
                    style={{ padding: "4px 10px", fontSize: "12px", height: "auto" }}
                    aria-label={EMPLOYEE_LABEL.unlock_locked_account}
                    title={EMPLOYEE_LABEL.unlock_locked_account}
                    data-testid="unlock-account"
                  >
                    {EMPLOYEE_LABEL.unlock}
                  </button>
                </Form>
              ) : (
                <span style={{ color: "var(--text-muted)" }}>—</span>
              )}
            </td>
          </tr>
        ))}
      </CatalogTable>

      {pagination}
    </section>
  );
}
