import { useRef, useState } from "react";
import { labelFor } from "../../../labels/index.ts";

export function InvoiceNumberCell({
  id,
  invoiced,
  invoiceNumber,
  emptyLabel,
  legacyIssuedLabel,
  testIdPrefix,
  disabled,
  onSave,
}: {
  id: string;
  invoiced: boolean;
  invoiceNumber: string | null;
  emptyLabel: string;
  legacyIssuedLabel: string;
  testIdPrefix: string;
  disabled?: boolean | undefined;
  onSave: (invoiced: boolean, invoiceNumber: string | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(invoiceNumber ?? "");
  const formRef = useRef<HTMLFormElement>(null);

  function commit() {
    const trimmed = draft.trim();
    const nextNumber = trimmed === "" ? null : trimmed;
    const nextInvoiced = nextNumber !== null;
    setEditing(false);
    if (nextInvoiced !== invoiced || nextNumber !== (invoiceNumber ?? null)) {
      onSave(nextInvoiced, nextNumber);
    }
  }

  if (editing) {
    return (
      <form
        ref={formRef}
        className="invoice-edit-form"
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          commit();
        }}
        onBlur={(event) => {
          if (!formRef.current?.contains(event.relatedTarget as Node | null)) {
            commit();
          }
        }}
      >
        <input
          type="text"
          className="invoice-edit-input"
          data-testid={`${testIdPrefix}-number-${id}`}
          autoFocus
          value={draft}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              setEditing(false);
            }
          }}
          placeholder={labelFor("invoice", "invoice_number")}
          aria-label={labelFor("invoice", "invoice_number")}
          disabled={disabled}
        />
        <button
          type="submit"
          className="invoice-edit-save"
          data-testid={`${testIdPrefix}-save-${id}`}
          disabled={disabled}
        >
          Lưu
        </button>
      </form>
    );
  }

  const hasNumber = invoiceNumber !== null && invoiceNumber !== "";

  return (
    <button
      type="button"
      className={invoiced || hasNumber ? "invoice-chip invoice-chip--filled" : "invoice-chip"}
      data-testid={`${testIdPrefix}-${id}`}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation();
        setDraft(invoiceNumber ?? "");
        setEditing(true);
      }}
    >
      {hasNumber ? (
        <>
          <span className="invoice-chip__check" aria-hidden="true">✓</span>
          <span className="invoice-chip__text">{invoiceNumber}</span>
        </>
      ) : invoiced ? (
        <>
          <span className="invoice-chip__check" aria-hidden="true">✓</span>
          <span className="invoice-chip__text">{legacyIssuedLabel}</span>
        </>
      ) : (
        <span className="invoice-chip__text">{emptyLabel}</span>
      )}
    </button>
  );
}
