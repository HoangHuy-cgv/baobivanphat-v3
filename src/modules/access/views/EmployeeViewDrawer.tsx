import type { EmployeeWithLockout } from "../model/employee.ts";
import { EMPLOYEE_LABEL, ROLE_LABEL } from "./labels.ts";

export function EmployeeViewDrawer({ employee }: { employee: EmployeeWithLockout }) {
  return (
    <div className="drawer-view">
      <div className="drawer-view__body">
        <dl className="property-list">
          <div className="property-item">
            <dt>Mã</dt>
            <dd>
              <code className="code">{employee.code}</code>
            </dd>
          </div>
          <div className="property-item">
            <dt>{EMPLOYEE_LABEL.status}</dt>
            <dd>
              <span
                className={`status-badge status-badge--${employee.isLocked ? "locked" : employee.status !== "active" ? "inactive" : "active"}`}
              >
                {employee.isLocked
                  ? EMPLOYEE_LABEL.locked
                  : employee.status !== "active"
                    ? EMPLOYEE_LABEL.inactive
                    : EMPLOYEE_LABEL.active}
              </span>
            </dd>
          </div>
          <div className="property-item">
            <dt>Tên pháp lý</dt>
            <dd className="property-item__name">{employee.name}</dd>
          </div>
          <div className="property-item">
            <dt>{EMPLOYEE_LABEL.phone_number}</dt>
            <dd>{employee.phone}</dd>
          </div>
          <div className="property-item">
            <dt>{EMPLOYEE_LABEL.role}</dt>
            <dd>{ROLE_LABEL[employee.role] ?? employee.role}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
