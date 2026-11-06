import { Form } from "react-router";

import {
  ASSIGNABLE_ROLES,
  EMPLOYEE_LABEL,
  ROLE_LABEL,
  type EmployeeWithLockout,
} from "../../../access/public.ts";
import { EmployeeViewDrawer } from "../../../access/public.ts";

export function EmployeeCreateForm({ onCancel }: { onCancel: () => void }) {
  return (
    <Form method="post" data-testid="create-employee">
      <input type="hidden" name="intent" value="create_employee" />
      <div className="drawer-view__body">
        <label className="field">
          <span>{EMPLOYEE_LABEL.employee_name}</span>
          <input name="name" required maxLength={200} data-testid="create-employee-name" />
        </label>
        <label className="field">
          <span>{EMPLOYEE_LABEL.employee_short_name}</span>
          <input name="shortName" maxLength={200} data-testid="create-employee-short-name" />
        </label>
        <label className="field">
          <span>{EMPLOYEE_LABEL.phone_number}</span>
          <input name="phone" required data-testid="create-employee-phone" />
        </label>
        <label className="field">
          <span>{EMPLOYEE_LABEL.role}</span>
          <select name="role" defaultValue="sales" data-testid="create-employee-role">
            {ASSIGNABLE_ROLES.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABEL[role]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="drawer-footer drawer-footer--between">
        <div />
        <div className="drawer-footer__actions">
          <button type="button" className="button button--secondary" onClick={onCancel}>
            {EMPLOYEE_LABEL.cancel}
          </button>
          <button
            type="submit"
            className="button button--primary"
            data-testid="create-employee-submit"
          >
            {EMPLOYEE_LABEL.save}
          </button>
        </div>
      </div>
    </Form>
  );
}

export function EmployeeRoleForm({
  employee,
  onCancel,
}: {
  employee: EmployeeWithLockout;
  onCancel: () => void;
}) {
  return (
    <Form method="post" data-testid="edit-employee">
      <input type="hidden" name="intent" value="update_employee_role" />
      <input type="hidden" name="id" value={employee.id} />
      <div className="drawer-view__body">
        <label className="field">
          <span>{EMPLOYEE_LABEL.new_role}</span>
          <select
            name="role"
            defaultValue={employee.role}
            data-testid="edit-employee-role"
          >
            {ASSIGNABLE_ROLES.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABEL[role]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="drawer-footer drawer-footer--between">
        <div />
        <div className="drawer-footer__actions">
          <button type="button" className="button button--secondary" onClick={onCancel}>
            {EMPLOYEE_LABEL.cancel}
          </button>
          <button type="submit" className="button button--primary" data-testid="save-employee">
            {EMPLOYEE_LABEL.save}
          </button>
        </div>
      </div>
    </Form>
  );
}

export function EmployeeManageDrawer({
  employee,
  canEdit,
  onEdit,
}: {
  employee: EmployeeWithLockout;
  canEdit: boolean;
  onEdit: () => void;
}) {
  const active = employee.status === "active";
  return (
    <div className="drawer-view">
      <EmployeeViewDrawer employee={employee} />
      <div className="drawer-footer drawer-footer--between">
        <div>
          {canEdit && active ? (
            <Form method="post" data-testid="deactivate-employee-form">
              <input type="hidden" name="intent" value="deactivate_employee" />
              <input type="hidden" name="id" value={employee.id} />
              <button
                className="button button--danger"
                type="submit"
                aria-label={EMPLOYEE_LABEL.deactivate_employee}
                title={EMPLOYEE_LABEL.deactivate_employee}
                data-testid="deactivate-employee"
              >
                {EMPLOYEE_LABEL.deactivate_employee}
              </button>
            </Form>
          ) : null}
        </div>
        <div className="drawer-footer__actions">
          {canEdit && active ? (
            <button type="button" className="button button--primary" onClick={onEdit}>
              {EMPLOYEE_LABEL.change_role}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
