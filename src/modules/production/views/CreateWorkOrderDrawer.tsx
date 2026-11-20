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
};

export function CreateWorkOrderDrawer({
  isOpen,
  options,
  onClose,
  onCreate,
}: {
  isOpen: boolean;
  options: ProductionOptionsData;
  onClose: () => void;
  onCreate: (payload: CreatePayload) => Promise<void>;
}) {
  const [origin, setOrigin] = useState<"sales" | "stock">("sales");
  const [lineId, setLineId] = useState("");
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

  const pickLine = (value: string) => {
    setLineId(value);
    const found = lines.find((entry) => entry.line.id === value);
    setQuantity(found === undefined ? "" : String(found.line.quantity));
  };

  const pickProduct = (value: string) => {
    setProductId(value);
  };

  const submit = async () => {
    const amount = Number(quantity);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError(labelFor("error", "quantity_required"));
      return;
    }
    if (origin === "sales" && lineId === "") {
      setError(labelFor("error", "line_not_found"));
      return;
    }
    if (origin === "stock" && productId === "") {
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
      });
    } catch (failure) {
      setError(errorText(failure instanceof Error ? failure.message : ""));
    } finally {
      setPending(false);
    }
  };

  return (
    <Drawer isOpen={isOpen} title={labelFor("action", "create_work_order")} onClose={onClose}>
      <div className="drawer-view">
        <div className="drawer-view__body">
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
          <section className="drawer-section">
            {origin === "sales" ? (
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
                  onChange={(event) => pickProduct(event.target.value)}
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
            {chosenLine === undefined && chosenProduct === undefined ? null : (
              <p className="production-strong">
                {chosenLine === undefined
                  ? chosenProduct?.name
                  : `${chosenLine.line.productName} · ${formatQuantity(chosenLine.line.quantity, chosenLine.line.unit)}`}
              </p>
            )}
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
              <span>{labelFor("field", "work_order_note")}</span>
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
            disabled={pending}
            onClick={submit}
          >
            {labelFor("action", "save")}
          </button>
        </div>
      </div>
    </Drawer>
  );
}
