import type { EmployeeWithLockout } from "../model/employee.ts";
import { EMPLOYEE_LABEL, ROLE_LABEL } from "./labels.ts";
import { pillClassName } from "../../platform/public.ts";

export function EmployeeViewDrawer({
  employee,
}: {
  employee: EmployeeWithLockout;
}) {
  return (
    <div className="drawer-view">
      <div className="drawer-view__body">
        <dl className="catalog-spec-grid">
          <div className="catalog-spec-item">
            <dt>{EMPLOYEE_LABEL.phone_number}</dt>
            <dd className="num">{employee.phone}</dd>
          </div>
          <div className="catalog-spec-item">
            <dt>{EMPLOYEE_LABEL.status}</dt>
            <dd>
              <span
                className={pillClassName(
                  employee.isLocked
                    ? "locked"
                    : employee.status !== "active"
                      ? "inactive"
                      : "active",
                )}
              >
                {employee.isLocked
                  ? EMPLOYEE_LABEL.locked
                  : employee.status !== "active"
                    ? EMPLOYEE_LABEL.inactive
                    : EMPLOYEE_LABEL.active}
              </span>
            </dd>
          </div>
          <div className="catalog-spec-item catalog-spec-item--full">
            <dt>{EMPLOYEE_LABEL.role}</dt>
            <dd>{ROLE_LABEL[employee.role]}</dd>
          </div>
        </dl>

        {employee.fullName ? (
          <details className="catalog-details">
            <summary>{EMPLOYEE_LABEL.employee_full_name}</summary>
            <dl className="catalog-spec-grid">
              <div className="catalog-spec-item catalog-spec-item--full">
                <dt>{EMPLOYEE_LABEL.employee_full_name}</dt>
                <dd>{employee.fullName}</dd>
              </div>
            </dl>
          </details>
        ) : null}
      </div>
    </div>
  );
}
