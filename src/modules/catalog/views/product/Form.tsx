import { Form } from "react-router";

import type { PartnerRow } from "../../model/partner.ts";
import type { ProductRow } from "../../model/product.ts";
import { labelFor } from "../../../../labels/index.ts";
import { TERM } from "../labels.ts";
import { ProductFields } from "./Fields.tsx";

export function ProductForm({
  scope,
  intent,
  product,
  partners = [],
  onCancel,
}: {
  scope: string;
  intent: "create_product" | "update_product";
  product: ProductRow | null;
  partners?: readonly PartnerRow[];
  onCancel?: () => void;
}) {
  const creating = product === null;
  return (
    <Form method="post" className="partner-drawer-form" data-testid={scope}>
      <input type="hidden" name="intent" value={intent} />
      {product === null ? null : <input type="hidden" name="id" value={product.id} />}
      <div className="drawer-form__body">
        <ProductFields scope={scope} product={product} partners={partners} />
      </div>
      <div className="drawer-footer">
        {onCancel ? (
          <button type="button" className="button button--ghost" onClick={onCancel}>
            {labelFor("action", "cancel")}
          </button>
        ) : null}
        <button
          className="button button--primary"
          type="submit"
          aria-label={creating ? TERM.create_product : TERM.save}
          title={creating ? TERM.create_product : TERM.save}
          data-testid={creating ? "create-product-submit" : "save-product"}
        >
          {creating ? TERM.create_product : TERM.save}
        </button>
      </div>
    </Form>
  );
}
