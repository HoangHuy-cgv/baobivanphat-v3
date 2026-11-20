import { useState } from "react";
import { labelFor } from "../../../labels/index.ts";
import { Drawer } from "../../platform/public.ts";
import { errorText, formatQuantity } from "./format.ts";
import type { ProductionOptionsData } from "./types.ts";

export type CreatePayload = {
  origin: "sales" | "stock";
  salesOrderLineId?: string;
  productId?: string;
  quantity: number;
  note?: string;
  reworkOfId?: string;
};

export type ReworkTarget = {
  orderId: string;
  code: string;
  salesOrderLineId: string;
  productName: string;
};

export function CreateWorkOrderDrawer({
  isOpen,
  options,
  rework,
  onClose,
  onCreate,
}: {
  isOpen: boolean;
  options: ProductionOptionsData;
  rework: ReworkTarget | null;
  onClose: () => void;
  onCreate: (payload: CreatePayload) => Promise<void>;
}) {
  const [origin, setOrigin] = useState<"sales" | "stock">("sales");
  const [lineId, setLineId] = useState(rework?.salesOrderLineId ?? "");
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const lines = options.salesOrders.flatMap((order) =>
    order.lines.map((line) => ({ order, line })),
  );
  const chosenLine = lines.find((entry) => entry.line.id === lineId);
  const chosenProduct = options.stockProducts.find((product) => product.id === productId);
  const isRework = rework !== null;
  const reasonMissing = isRework && note.trim() === "";

  const pickLine = (value: string) => {
    setLineId(value);
    const found = lines.find((entry) => entry.line.id === value);
    setQuantity(found === undefined ? "" : String(found.line.quantity));
  };

  const submit = async () => {
    const amount = Number(quantity);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError(labelFor("error", "quantity_required"));
      return;
    }
    if (isRework && reasonMissing) {
      setError(labelFor("error", "missing_reason"));
      return;
    }
    if (!isRework && origin === "sales" && lineId === "") {
      setError(labelFor("error", "line_not_found"));
      return;
    }
    if (!isRework && origin === "stock" && productId === "") {
      setError(labelFor("error", "product_not_found"));
      return;
    }
    try {
      setPending(true);
      setError("");
      await onCreate({
        origin,
        ...(origin === "sales" ? { salesOrderLineId: lineId } : { productId }),
        quantity: amount,
        ...(note.trim() === "" ? {} : { note: note.trim() }),
        ...(rework === null ? {} : { reworkOfId: rework.orderId }),
      });
    } catch (failure) {
      setError(errorText(failure instanceof Error ? failure.message : ""));
    } finally {
      setPending(false);
    }
  };

  return (
    <Drawer
      isOpen={isOpen}
      title={isRework ? labelFor("action", "rework") : labelFor("action", "create_work_order")}
      onClose={onClose}
    >
      <div className="drawer-view">
        <div className="drawer-view__body">
          {isRework ? (
            <section className="drawer-section">
              <dl className="property-list">
                <div className="property-item">
                  <dt>{labelFor("entity", "work_order")}</dt>
                  <dd data-testid="production-prior">{rework.code}</dd>
                </div>
                <div className="property-item">
                  <dt>{labelFor("entity", "product")}</dt>
                  <dd>{rework.productName}</dd>
                </div>
              </dl>
            </section>
          ) : (
            <section className="drawer-section">
              <div className="production-chip-row">
                <button
                  type="button"
                  className={`production-chip${origin === "sales" ? " is-on" : ""}`}
                  data-testid="production-create-origin-sales"
                  onClick={() => setOrigin("sales")}
                >
                  {labelFor("work_order_origin", "sales")}
                </button>
                <button
                  type="button"
                  className={`production-chip${origin === "stock" ? " is-on" : ""}`}
                  data-testid="production-create-origin-stock"
                  onClick={() => setOrigin("stock")}
                >
                  {labelFor("work_order_origin", "stock")}
                </button>
              </div>
            </section>
          )}
          <section className="drawer-section">
            {isRework ? null : origin === "sales" ? (
              <label className="production-field">
                <span>{labelFor("entity", "sales_order_line")}</span>
                <select
                  data-testid="production-line-select"
                  value={lineId}
                  onChange={(event) => pickLine(event.target.value)}
                >
                  <option value="">—</option>
                  {lines.map((entry) => (
                    <option key={entry.line.id} value={entry.line.id}>
                      {`${entry.order.code} · ${entry.order.customerName} · ${entry.line.productName}`}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="production-field">
                <span>{labelFor("entity", "product")}</span>
                <select
                  data-testid="production-product-select"
                  value={productId}
                  onChange={(event) => setProductId(event.target.value)}
                >
                  <option value="">—</option>
                  {options.stockProducts.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {chosenLine === undefined || isRework ? null : (
              <p className="production-strong">
                {`${chosenLine.line.productName} · ${formatQuantity(chosenLine.line.quantity, chosenLine.line.unit)}`}
              </p>
            )}
            {!isRework && chosenLine === undefined && chosenProduct !== undefined ? (
              <p className="production-strong">{chosenProduct.name}</p>
            ) : null}
            <label className="production-field">
              <span>{labelFor("field", "quantity")}</span>
              <input
                data-testid="production-quantity"
                inputMode="decimal"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
              />
            </label>
            <label className="production-field">
              <span>{labelFor("field", isRework ? "rework_reason" : "work_order_note")}</span>
              <textarea
                data-testid="production-note"
                rows={2}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </label>
            {error === "" ? null : (
              <p role="alert" className="production-alert" data-testid="production-alert">
                {error}
              </p>
            )}
          </section>
        </div>
        <div className="drawer-footer">
          <button type="button" className="button button--secondary" onClick={onClose}>
            {labelFor("action", "cancel")}
          </button>
          <button
            type="button"
            className="button button--primary"
            data-testid="production-create-save"
            disabled={pending || reasonMissing}
            onClick={submit}
          >
            {labelFor("action", "save")}
          </button>
        </div>
      </div>
    </Drawer>
  );
}
