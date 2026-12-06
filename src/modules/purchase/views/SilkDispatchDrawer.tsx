import { useState } from "react";
import { labelFor } from "../../../labels/index.ts";
import { isThanhTung } from "../../catalog/public.ts";
import { Drawer, formatGroupedInput, parseGroupedInput } from "../../platform/public.ts";
import type { PrintUnit } from "../../supply/public.ts";
import { formatMoney, formatNumber } from "./format.ts";
import type { SupplierOption } from "./types.ts";

export function SilkDispatchDrawer({
  isOpen,
  selectedLines,
  suppliers,
  onClose,
  onSubmit,
}: {
  isOpen: boolean;
  selectedLines: Array<{
    salesOrderLineId: string;
    productId: string;
    productName: string;
    unit: PrintUnit;
    quantity: string;
    unitPrice: string | null;
  }>;
  suppliers: SupplierOption[];
  onClose: () => void;
  onSubmit: (payload: {
    supplierId?: string | undefined;
    note?: string | undefined;
    lines: Array<{
      salesOrderLineId: string;
      quantity: number;
      unitPrice?: number | null | undefined;
    }>;
  }) => Promise<void>;
}) {
  const silkSupplier = suppliers.find((s) => s.supplierKind === "silk" && isThanhTung(s.name));
  const silkSuppliers = silkSupplier === undefined ? [] : [silkSupplier];
  const [supplierId, setSupplierId] = useState(silkSuppliers[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [prices, setPrices] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const l of selectedLines) {
      init[l.salesOrderLineId] = l.unitPrice !== null ? l.unitPrice : "1000";
    }
    return init;
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  if (!isOpen) return null;

  const activeSupplier = silkSuppliers.find((s) => s.id === supplierId) ?? silkSuppliers[0];
  const title = activeSupplier?.name ?? labelFor("action", "create_print_job");

  const handleSubmit = async () => {
    try {
      setSubmitting(true);
      setErrorMsg("");

      const lines = selectedLines.map((line) => {
        const qty = Number(parseGroupedInput(line.quantity, true));
        const priceStr = prices[line.salesOrderLineId];
        const price = priceStr ? Number(parseGroupedInput(priceStr, true)) : null;
        return {
          salesOrderLineId: line.salesOrderLineId,
          quantity: qty,
          unitPrice: price,
        };
      });

      await onSubmit({
        supplierId: supplierId || undefined,
        note: note.trim() || undefined,
        lines,
      });
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : labelFor("refusal", "unknown_error"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Drawer
      isOpen={isOpen}
      title={title}
      onClose={onClose}
    >
      <div className="purchase-drawer-body">
        {silkSuppliers.length === 1 ? (
          <div className="purchase-supplier-static" data-testid="silk-supplier-name">
            {silkSuppliers[0]?.name ?? ""}
          </div>
        ) : (
          <select
            className="purchase-select"
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            aria-label={labelFor("entity", "supplier")}
            data-testid="silk-supplier-select"
          >
            {silkSuppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}

        <table className="purchase-drawer-lines-table">
          <thead>
            <tr>
              <th scope="col">{labelFor("entity", "product")}</th>
              <th scope="col" className="num">{labelFor("field", "quantity")}</th>
              <th scope="col" className="num">{labelFor("field", "silk_print_price")}</th>
            </tr>
          </thead>
          <tbody>
            {selectedLines.map((line) => (
              <tr key={line.salesOrderLineId}>
                <td>{line.productName}</td>
                <td className="num">
                  {formatNumber(Number(line.quantity))} {labelFor("unit", line.unit)}
                </td>
                <td className="num purchase-cell--input">
                  {line.unit === "piece" ? (
                    <span>
                      {line.unitPrice !== null ? formatMoney(Number(line.unitPrice)) : "—"}
                    </span>
                  ) : (
                    <input
                      type="text"
                      className="purchase-table-input"
                      inputMode="decimal"
                      placeholder={labelFor("field", "silk_print_price")}
                      value={formatGroupedInput(prices[line.salesOrderLineId] ?? "", true)}
                      onChange={(e) =>
                        setPrices((prev) => ({
                          ...prev,
                          [line.salesOrderLineId]: parseGroupedInput(e.target.value, true),
                        }))
                      }
                      data-testid={`silk-line-price-${line.salesOrderLineId}`}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <input
          type="text"
          className="field__input"
          placeholder="Ghi chú phiếu in..."
          aria-label="Ghi chú phiếu in"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        {errorMsg ? (
          <div className="status-pill status-pill--danger" role="alert">
            {errorMsg}
          </div>
        ) : null}
      </div>

      <div className="drawer-footer">
        <button
          type="button"
          className="button button--ghost"
          onClick={onClose}
          disabled={submitting}
        >
          {labelFor("action", "cancel")}
        </button>
        <button
          type="button"
          className="button button--primary"
          data-testid="silk-dispatch-submit-btn"
          onClick={handleSubmit}
          disabled={submitting || selectedLines.length === 0}
        >
          {labelFor("action", "create_print_job")}
        </button>
      </div>
    </Drawer>
  );
}
