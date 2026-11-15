import type { ReactNode } from "react";
import { Form } from "react-router";

import { labelFor } from "../../../../labels/index.ts";
import type { AccountingUnit, FinancialAccount } from "../../../cash/public.ts";
import type { MoneyCommand, MoneyFields } from "../commands.ts";
import { ACCOUNT_CHOICES, UNIT_CHOICES, accountLabel, unitLabel } from "../labels.ts";

export function ChoiceButtons<T extends string>({
  label,
  value,
  options,
  onChange,
  testId,
}: {
  label: string;
  value: T;
  options: readonly { id: T; label: string }[];
  onChange: (id: T) => void;
  testId: string;
}) {
  return (
    <div className="money-choice" role="group" aria-label={label} data-testid={testId}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className={option.id === value ? "button button--primary" : "button button--ghost"}
          aria-pressed={option.id === value}
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Picker({
  label,
  value,
  options,
  onChange,
  testId,
}: {
  label: string;
  value: string;
  options: readonly { id: string; label: string }[];
  onChange: (id: string) => void;
  testId: string;
}) {
  return (
    <label className="field">
      {label}
      <select
        className="field__input"
        value={value}
        data-testid={testId}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function AccountUnit({
  fields,
  onChange,
  testId,
}: {
  fields: MoneyFields;
  onChange: (fields: MoneyFields) => void;
  testId: string;
}) {
  return (
    <>
      <ChoiceButtons
        label={labelFor("field", "account")}
        testId={`${testId}-account`}
        value={fields.account}
        options={ACCOUNT_CHOICES.map((id) => ({ id, label: accountLabel(id) }))}
        onChange={(account: FinancialAccount) => onChange({ ...fields, account })}
      />
      <ChoiceButtons
        label={labelFor("accounting_unit", "unit")}
        testId={`${testId}-unit`}
        value={fields.unit}
        options={UNIT_CHOICES.map((id) => ({ id, label: unitLabel(id) }))}
        onChange={(unit: AccountingUnit) => onChange({ ...fields, unit })}
      />
      <label className="field">
        {labelFor("field", "amount")}
        <input
          className="field__input"
          inputMode="numeric"
          value={fields.amount}
          data-testid={`${testId}-amount`}
          onChange={(event) => onChange({ ...fields, amount: event.target.value })}
        />
      </label>
      <label className="field">
        Ghi chú
        <input
          className="field__input"
          value={fields.note}
          data-testid={`${testId}-note`}
          onChange={(event) => onChange({ ...fields, note: event.target.value })}
        />
      </label>
    </>
  );
}

export function CommandForm({
  command,
  disabled,
  label,
  danger = false,
  children,
}: {
  command: MoneyCommand | null;
  disabled: boolean;
  label: string;
  danger?: boolean;
  children?: ReactNode;
}) {
  return (
    <Form method="post">
      {command === null ? null : (
        <input type="hidden" name="command" value={JSON.stringify(command)} />
      )}
      {children}
      <div className="drawer-footer">
        <button
          type="submit"
          className={danger ? "button button--danger" : "button button--primary"}
          disabled={disabled || command === null}
        >
          {label}
        </button>
      </div>
    </Form>
  );
}
