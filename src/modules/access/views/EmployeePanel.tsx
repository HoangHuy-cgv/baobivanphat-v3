import { Form } from "react-router";
import type { CSSProperties, ReactNode, RefObject } from "react";

import type { EmployeeWithLockout } from "../model/employee.ts";
import { EMPLOYEE_LABEL, ROLE_LABEL } from "./labels.ts";

export function EmployeePanel({
  employees,
  empty,
  startIndex,
  wrapRef,
  padY,
  pagination,
}: {
  employees: readonly EmployeeWithLockout[];
  empty: boolean;
  startIndex: number;
  wrapRef: RefObject<HTMLDivElement | null>;
  padY: number;
  pagination: ReactNode;
}) {
  return (
    <section className="catalog-section" data-testid="unlock-section">
      <div
        style={{
          marginBottom: "16px",
          padding: "12px 16px",
          background: "var(--section)",
          borderRadius: "var(--radius-md)",
        }}
      >
        <Form
          method="post"
          className="partner-form unlock-form"
          data-testid="unlock-account"
          style={{ display: "flex", gap: "12px", alignItems: "center" }}
        >
          <input type="hidden" name="intent" value="unlock" />
          <input
            className="field__input"
            id="unlock-account-phone"
            name="phone"
            inputMode="tel"
            aria-label={EMPLOYEE_LABEL.phone_number}
            placeholder={EMPLOYEE_LABEL.unlock_phone_placeholder}
            style={{ maxWidth: "260px" }}
            required
          />
          <button
            className="button button--primary"
            type="submit"
            aria-label={EMPLOYEE_LABEL.unlock_locked_account}
            title={EMPLOYEE_LABEL.unlock_locked_account}
            data-testid="unlock-account-submit"
          >
            {EMPLOYEE_LABEL.unlock_submit}
          </button>
        </Form>
      </div>

      <div
        className="catalog-table-wrap"
        ref={wrapRef}
        style={{ "--row-pad": `${padY}px` } as CSSProperties}
      >
        <table className="catalog-table" data-testid="employee-list">
          <thead>
            <tr>
              <th style={{ width: "56px", textAlign: "center" }}>STT</th>
              <th>{EMPLOYEE_LABEL.employee}</th>
              <th>{EMPLOYEE_LABEL.phone_number}</th>
              <th>{EMPLOYEE_LABEL.role}</th>
              <th style={{ width: "140px" }}>{EMPLOYEE_LABEL.status}</th>
              <th style={{ width: "120px", textAlign: "center" }}>{EMPLOYEE_LABEL.action}</th>
            </tr>
          </thead>
          <tbody>
            {empty ? (
              <tr>
                <td colSpan={6} className="catalog-table__empty">
                  {EMPLOYEE_LABEL.empty}
                </td>
              </tr>
            ) : (
              employees.map((employee, index) => (
                <tr
                  key={employee.id}
                  className="catalog-table__row"
                  data-testid="employee-row"
                  data-employee-id={employee.id}
                >
                  <td style={{ textAlign: "center", color: "var(--text-muted)" }}>
                    {startIndex + index + 1}
                  </td>
                  <td>
                    <span className="partner-table__name">
                      {employee.shortName || employee.name}
                    </span>
                  </td>
                  <td>{employee.phone}</td>
                  <td>{ROLE_LABEL[employee.role] ?? employee.role}</td>
                  <td>
                    <span
                      className={`status-badge status-badge--${employee.isLocked ? "locked" : "active"}`}
                    >
                      {employee.isLocked ? EMPLOYEE_LABEL.locked : EMPLOYEE_LABEL.active}
                    </span>
                  </td>
                  <td style={{ textAlign: "center" }}>
                    {employee.isLocked ? (
                      <Form method="post" style={{ display: "inline" }}>
                        <input type="hidden" name="intent" value="unlock" />
                        <input type="hidden" name="phone" value={employee.phone} />
                        <button
                          type="submit"
                          className="button button--secondary"
                          style={{ padding: "4px 10px", fontSize: "12px", height: "auto" }}
                        >
                          {EMPLOYEE_LABEL.unlock}
                        </button>
                      </Form>
                    ) : (
                      <span style={{ color: "var(--text-muted)" }}>—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination}
    </section>
  );
}
