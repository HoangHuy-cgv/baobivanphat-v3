import { useState } from "react";
import { labelFor } from "../../../labels/index.ts";
import { Drawer } from "../../platform/public.ts";
import { formatMoney, parseFormattedNumber } from "./format.ts";
import type { MaterialOption, SupplierOption } from "./types.ts";

type CreateOrderLineItem = {
  materialId: string;
  quantity: string;
  unitPrice: string;
  name?: string | undefined;
  kind?: "printed_film" | "plain_film" | "accessory" | "pouch" | undefined;
  salesOrderLineId?: string | undefined;
  productId?: string | undefined;
};

export function PurchaseOrderCreateDrawer({
  isOpen,
  origin,
  salesOrderId,
  customerName,
  initialLines,
  suppliers,
  materials,
  onClose,
  onSubmit,
}: {
  isOpen: boolean;
  origin: "order" | "stock";
  salesOrderId?: string | undefined;
  customerName?: string | undefined;
  initialLines?: Array<{
    materialId?: string | null | undefined;
    quantity: string;
    unitPrice: string;
    name?: string | undefined;
    kind?: "printed_film" | "plain_film" | "accessory" | "pouch" | undefined;
    salesOrderLineId?: string | undefined;
    productId?: string | undefined;
  }> | undefined;
  suppliers: SupplierOption[];
  materials: MaterialOption[];
  onClose: () => void;
  onSubmit: (payload: {
    origin: "order" | "stock";
    salesOrderId?: string | undefined;
    supplierId: string;
    unit: "van_phat" | "blowing_machine";
    note?: string | undefined;
    lines: Array<{
      kind: "printed_film" | "plain_film" | "accessory" | "pouch";
      materialId?: string | null | undefined;
      salesOrderLineId?: string | null | undefined;
      quantity: number;
      unitPrice: number;
      unit?: "meter" | "kg" | "piece" | "roll" | undefined;
    }>;
  }) => Promise<void>;
}) {
  const materialSuppliers = suppliers.filter(
    (s) => s.supplierKind === "material",
  );
  const [supplierId, setSupplierId] = useState(materialSuppliers[0]?.id ?? "");
  const [unit, setUnit] = useState<"van_phat" | "blowing_machine">("van_phat");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const buildInitialLines = (): CreateOrderLineItem[] => {
    if (initialLines && initialLines.length > 0) {
      return initialLines.map((l) => ({
        materialId: l.materialId ?? "",
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        name: l.name,
        kind: l.kind,
        salesOrderLineId: l.salesOrderLineId,
        productId: l.productId,
      }));
    }
    const firstMat = materials[0];
    return firstMat
      ? [{ materialId: firstMat.id, quantity: "1000", unitPrice: "50000", name: firstMat.name }]
      : [];
  };

  const [lines, setLines] = useState<CreateOrderLineItem[]>(buildInitialLines);

  if (!isOpen) return null;

  const handleAddLine = () => {
    const firstMat = materials[0];
    if (!firstMat) return;
    setLines((prev) => [
      ...prev,
      { materialId: firstMat.id, quantity: "1000", unitPrice: "50000", name: firstMat.name },
    ]);
  };

  const handleRemoveLine = (index: number) => {
    setLines((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleLineChange = (index: number, key: "materialId" | "quantity" | "unitPrice", value: string) => {
    setLines((prev) =>
      prev.map((line, idx) => {
        if (idx !== index) return line;
        if (key === "materialId") {
          const mat = materials.find((m) => m.id === value);
          return { ...line, materialId: value, name: mat?.name ?? "" };
        }
        return { ...line, [key]: value };
      }),
    );
  };

  const handleSubmit = async () => {
    if (!supplierId) {
      setErrorMsg(labelFor("error", "supplier_required"));
      return;
    }
    if (lines.length === 0) {
      setErrorMsg(labelFor("error", "purchase_lines_required"));
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg("");

      const payloadLines = lines.map((l) => {
        const mat = materials.find((m) => m.id === l.materialId);
        const qty = parseFormattedNumber(l.quantity);
        const price = parseFormattedNumber(l.unitPrice);

        if (origin === "order") {
          return {
            kind: l.kind ?? ("printed_film" as const),
            salesOrderLineId: l.salesOrderLineId ?? null,
            productId: l.productId ?? null,
            materialId: l.kind === "pouch" ? null : (l.materialId || null),
            quantity: qty,
            unitPrice: price,
          };
        }

        const isFilm = mat?.group === "film";
        const kind = isFilm ? ("plain_film" as const) : ("accessory" as const);
        return {
          kind,
          materialId: l.materialId,
          unit: mat?.unit ?? "kg",
          quantity: qty,
          unitPrice: price,
        };
      });

      await onSubmit({
        origin,
        salesOrderId: origin === "order" ? salesOrderId : undefined,
        supplierId,
        unit: origin === "order" ? "van_phat" : unit,
        note: note.trim() || undefined,
        lines: payloadLines,
      });
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : labelFor("refusal", "unknown_error");
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const goodsTotal = lines.reduce(
    (acc, l) => acc + parseFormattedNumber(l.quantity) * parseFormattedNumber(l.unitPrice),
    0,
  );
  const vatTotal = Math.round(goodsTotal * 0.08);
  const grandTotal = goodsTotal + vatTotal;

  return (
    <Drawer
      isOpen={isOpen}
      title={labelFor("action", "create_purchase_order")}
      status={
        customerName ? (
          <span className="status-pill status-pill--primary">
            {customerName}
          </span>
        ) : null
      }
      onClose={onClose}
    >
      <div className="purchase-drawer-body">
        {origin === "stock" ? (
          <div className="purchase-chips" role="group" aria-label={labelFor("accounting_unit", "unit")}>
            <button
              type="button"
              className={`purchase-chip${unit === "van_phat" ? " purchase-chip--active" : ""}`}
              onClick={() => setUnit("van_phat")}
            >
              {labelFor("accounting_unit", "van_phat")}
            </button>
            <button
              type="button"
              className={`purchase-chip${unit === "blowing_machine" ? " purchase-chip--active" : ""}`}
              onClick={() => setUnit("blowing_machine")}
            >
              {labelFor("accounting_unit", "blowing_machine")}
            </button>
          </div>
        ) : null}

        <select
          className="purchase-select"
          value={supplierId}
          onChange={(e) => setSupplierId(e.target.value)}
          aria-label={labelFor("entity", "supplier")}
          data-testid="po-supplier-select"
        >
          <option value="">Chọn nhà cung cấp</option>
          {materialSuppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <table className="purchase-drawer-lines-table">
          <thead>
            <tr>
              <th scope="col">{labelFor("entity", "material")}</th>
              <th scope="col" className="num">{labelFor("field", "quantity")}</th>
              <th scope="col" className="num">{labelFor("field", "unit_price")}</th>
              <th scope="col" className="num">{labelFor("money", "line_amount")}</th>
              {origin === "stock" && lines.length > 1 ? <th scope="col"></th> : null}
            </tr>
          </thead>
          <tbody>
            {lines.map((line, idx) => {
              const qtyNum = parseFormattedNumber(line.quantity);
              const priceNum = parseFormattedNumber(line.unitPrice);
              const lineTotal = qtyNum * priceNum;
              return (
                <tr key={`line-${idx}`}>
                  <td>
                    {origin === "order" ? (
                      <span className="purchase-line-name">
                        {line.name ||
                          (materials.find((m) => m.id === line.materialId)?.name ??
                            labelFor("entity", "sales_order_line"))}
                      </span>
                    ) : (
                      <select
                        className="purchase-select"
                        value={line.materialId}
                        onChange={(e) => handleLineChange(idx, "materialId", e.target.value)}
                        aria-label={labelFor("entity", "material")}
                        data-testid={`po-line-material-${idx}`}
                      >
                        {materials.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="num purchase-cell--input-sm">
                    <input
                      type="text"
                      className="purchase-table-input num"
                      placeholder={labelFor("field", "quantity")}
                      aria-label={labelFor("field", "quantity")}
                      value={line.quantity}
                      onChange={(e) => handleLineChange(idx, "quantity", e.target.value)}
                      data-testid={`po-line-qty-${idx}`}
                    />
                  </td>
                  <td className="num purchase-cell--input">
                    <input
                      type="text"
                      className="purchase-table-input num"
                      placeholder={labelFor("field", "unit_price")}
                      aria-label={labelFor("field", "unit_price")}
                      value={line.unitPrice}
                      onChange={(e) => handleLineChange(idx, "unitPrice", e.target.value)}
                      data-testid={`po-line-price-${idx}`}
                    />
                  </td>
                  <td className="num">{formatMoney(lineTotal)}</td>
                  {origin === "stock" && lines.length > 1 ? (
                    <td>
                      <button
                        type="button"
                        className="button button--ghost"
                        onClick={() => handleRemoveLine(idx)}
                        aria-label={labelFor("action", "bom_remove_line")}
                      >
                        ×
                      </button>
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>

        {origin === "stock" ? (
          <button
            type="button"
            className="button button--ghost purchase-btn-inline purchase-btn--add"
            onClick={handleAddLine}
          >
            + {labelFor("action", "bom_add_line")}
          </button>
        ) : null}

        <div className="order-pay-sheet">
          <div />
          <div className="order-pay">
            <span className="order-pay__label">{labelFor("money", "goods_amount")}</span>
            <span className="num">{formatMoney(goodsTotal)}</span>

            <span className="order-pay__label">{labelFor("money", "vat_amount")}</span>
            <span className="num">{formatMoney(vatTotal)}</span>

            <div className="order-pay__rule" />

            <span className="order-pay__label order-pay__total">{labelFor("money", "grand_total")}</span>
            <span className="num order-pay__total">{formatMoney(grandTotal)}</span>
          </div>
        </div>

        <input
          type="text"
          className="field__input"
          placeholder="Ghi chú đơn mua..."
          aria-label="Ghi chú đơn mua"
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
          data-testid="po-create-submit-btn"
          onClick={handleSubmit}
          disabled={submitting}
        >
          {labelFor("action", "create_purchase_order")}
        </button>
      </div>
    </Drawer>
  );
}
