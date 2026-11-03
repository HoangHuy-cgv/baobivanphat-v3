import {
  Form,
  redirect,
  useActionData,
  useLoaderData,
  useOutletContext,
  type ActionFunctionArgs,
} from "react-router";

import {
  LABEL as ACCESS_LABEL,
  ScreenRefusal,
  SCREEN_LABEL,
  screenIsOpen,
  UnlockIcon,
  type Me,
} from "../../access/public.ts";
import type { ChangeRecord } from "../../platform/public.ts";
import { PAYMENT_MODES, type CustomerRow } from "../model/customer.ts";
import type { MaterialRow } from "../model/material.ts";
import { SUPPLIER_KINDS, type SupplierRow } from "../model/supplier.ts";
import {
  LABEL,
  PAYMENT_LABEL,
  SUPPLIER_KIND_LABEL,
  TERM,
} from "./labels.ts";
import "./catalog.css";

export type CatalogData =
  | {
      screen: "ok";
      customers: CustomerRow[];
      salespeople: { id: string; name: string }[];
      suppliers: SupplierRow[];
      materials: MaterialRow[];
    }
  | { screen: "refused" };

export type CatalogActionData = {
  status: number;
  error?: string;
  code?: string;
  history?: ChangeRecord[];
  unlock?: "done" | "not_locked";
};

async function loadList(path: string): Promise<Response> {
  const response = await fetch(path, { credentials: "include" });
  if (response.status === 401) throw redirect("/sign-in");
  if (response.status === 409) throw redirect("/change-password");
  if (!response.ok) throw new Response(null, { status: response.status });
  return response;
}

export async function catalogLoader(): Promise<CatalogData> {
  if (!(await screenIsOpen("catalog"))) return { screen: "refused" };
  const [customerResponse, supplierResponse, materialResponse] = await Promise.all([
    loadList("/api/catalog/customers"),
    loadList("/api/catalog/suppliers"),
    loadList("/api/catalog/materials"),
  ]);
  const customerBody = (await customerResponse.json()) as {
    customers: CustomerRow[];
    salespeople: { id: string; name: string }[];
  };
  const supplierBody = (await supplierResponse.json()) as { suppliers: SupplierRow[] };
  const materialBody = (await materialResponse.json()) as { materials: MaterialRow[] };
  return {
    screen: "ok",
    customers: customerBody.customers,
    salespeople: customerBody.salespeople,
    suppliers: supplierBody.suppliers,
    materials: materialBody.materials,
  };
}

async function readHistory(path: string): Promise<ChangeRecord[]> {
  const response = await fetch(path, { credentials: "include" });
  if (!response.ok) return [];
  const body = (await response.json()) as { history?: ChangeRecord[] };
  return body.history ?? [];
}

export async function catalogAction({
  request,
}: ActionFunctionArgs): Promise<CatalogActionData | Response> {
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");
  const id = String(form.get("id") ?? "");
  let method: "POST" | "PATCH" = "POST";
  let body: string | undefined;
  let path: string | null = null;
  let historyBase: string | null = null;

  if (intent === "create" || intent === "update" || intent === "deactivate") {
    const salesperson = form.get("salespersonId");
    const payload = {
      name: String(form.get("name") ?? ""),
      paymentMode: String(form.get("paymentMode") ?? ""),
      salespersonId: typeof salesperson === "string" && salesperson !== "" ? salesperson : null,
    };
    body = intent === "deactivate" ? undefined : JSON.stringify(payload);
    path =
      intent === "create"
        ? "/api/catalog/customers"
        : intent === "update"
          ? `/api/catalog/customers/${id}`
          : `/api/catalog/customers/${id}/deactivate`;
    method = intent === "create" || intent === "deactivate" ? "POST" : "PATCH";
    historyBase = "/api/catalog/customers";
  } else if (intent === "create_supplier" || intent === "update_supplier") {
    body = JSON.stringify({
      name: String(form.get("name") ?? ""),
      kind: String(form.get("kind") ?? ""),
      paymentMode: String(form.get("paymentMode") ?? ""),
    });
    path =
      intent === "create_supplier"
        ? "/api/catalog/suppliers"
        : `/api/catalog/suppliers/${id}`;
    method = intent === "create_supplier" ? "POST" : "PATCH";
    historyBase = "/api/catalog/suppliers";
  } else if (intent === "create_material" || intent === "update_material") {
    body = JSON.stringify({ name: String(form.get("name") ?? "") });
    path =
      intent === "create_material"
        ? "/api/catalog/materials"
        : `/api/catalog/materials/${id}`;
    method = intent === "create_material" ? "POST" : "PATCH";
    historyBase = "/api/catalog/materials";
  } else if (intent === "unlock") {
    body = JSON.stringify({ phone: String(form.get("phone") ?? "") });
    path = "/api/access/unlock";
  }
  if (path === null) return { status: 400, error: "unknown_intent" };

  const response = await fetch(path, {
    method,
    credentials: "include",
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body,
  });
  const result = (await response.json().catch(() => null)) as {
    error?: string;
    unlocked?: boolean;
    customer?: { id: string; code: string } | null;
    supplier?: { id: string; code: string } | null;
    material?: { id: string; code: string } | null;
  } | null;
  if (response.status === 401) return redirect("/sign-in");
  if (response.status === 409 && result?.error === "must_change_password") {
    return redirect("/change-password");
  }
  const saved = result?.customer ?? result?.supplier ?? result?.material;
  const savedId = saved?.id ?? id;
  const history =
    response.ok && savedId !== "" && historyBase !== null
      ? await readHistory(`${historyBase}/${savedId}/history`)
      : undefined;
  const unlock =
    intent === "unlock" && response.ok
      ? result?.unlocked === true
        ? "done"
        : "not_locked"
      : undefined;
  return {
    status: response.status,
    ...(result?.error === undefined ? {} : { error: result.error }),
    code: saved?.code,
    history,
    unlock,
  };
}

function ActionStrip({ actionData }: { actionData: CatalogActionData }) {
  if (actionData.unlock !== undefined) {
    return (
      <p
        className={actionData.unlock === "done" ? "strip strip--success" : "strip"}
        role="status"
        data-testid="unlock-result"
      >
        <code className="code">
          {actionData.unlock === "done" ? TERM.unlock_done : TERM.unlock_not_locked}
        </code>
      </p>
    );
  }
  if (actionData.status >= 200 && actionData.status < 300) {
    return (
      <p className="strip strip--success" role="status">
        <code className="code">{actionData.code ?? actionData.status}</code>
      </p>
    );
  }
  if (actionData.status === 403) {
    return (
      <p className="strip strip--danger" role="status">
        {ACCESS_LABEL.no_permission} <code className="code">{actionData.status}</code>
      </p>
    );
  }
  return (
    <p className="strip strip--danger" role="status">
      <code className="code">{actionData.error ?? actionData.status}</code>
    </p>
  );
}

export default function CatalogPage() {
  const data = useLoaderData<typeof catalogLoader>();
  const actionData = useActionData<typeof catalogAction>();
  const me = useOutletContext<Me>();
  const canEditCustomer = me.actions.includes("create_or_edit_customer_master");
  const canDeactivateCustomer = me.actions.includes("deactivate_customer_master");
  const canEditMasters = me.actions.includes("create_or_edit_supplier_or_material");
  const canUnlock = me.actions.includes("unlock_locked_account");

  if (data.screen === "refused") return <ScreenRefusal screen="catalog" />;

  return (
    <main className="page">
      <header className="page__header">
        <h1 className="page__title">{SCREEN_LABEL.catalog}</h1>
      </header>

      {actionData ? <ActionStrip actionData={actionData} /> : null}

      {canEditCustomer ? (
        <section className="card">
          <Form method="post" className="customer-form" data-testid="create-customer">
            <input type="hidden" name="intent" value="create" />
            <div className="customer-form__row">
              <label className="field" htmlFor="create-customer-name">
                <span className="field__label">{LABEL.customer_name}</span>
                <input
                  className="field__input"
                  id="create-customer-name"
                  name="name"
                  required
                  maxLength={200}
                />
              </label>
              <select
                className="field__input"
                name="paymentMode"
                defaultValue="prepaid"
                aria-label={TERM.payment_mode}
              >
                {PAYMENT_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {PAYMENT_LABEL[mode]}
                  </option>
                ))}
              </select>
              <select
                className="field__input"
                name="salespersonId"
                defaultValue=""
                aria-label={TERM.salesperson_id}
              >
                <option value="">—</option>
                {data.salespeople.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
              <button
                className="button button--primary"
                type="submit"
                aria-label={TERM.create_customer}
                title={TERM.create_customer}
                data-testid="create-customer-submit"
              >
                +
              </button>
            </div>
          </Form>
        </section>
      ) : null}

      <section>
        <h2 className="page__title">{LABEL.customer}</h2>
        <div className="customer-list" data-testid="customer-list">
          {data.customers.map((customer) => (
            <div
              key={customer.id}
              className="card"
              data-testid="customer-row"
              data-customer-code={customer.code}
              data-customer-id={customer.id}
            >
              <code className="customer-row__code">{customer.code}</code>
              {canEditCustomer ? (
                <Form
                  method="post"
                  className="customer-form"
                  data-testid="edit-customer"
                  key={`${customer.id}:${customer.name}:${customer.paymentMode}:${customer.salespersonId ?? ""}`}
                >
                  <input type="hidden" name="intent" value="update" />
                  <input type="hidden" name="id" value={customer.id} />
                  <div className="customer-form__row">
                    <input
                      className="field__input"
                      name="name"
                      defaultValue={customer.name}
                      aria-label={LABEL.customer_name}
                      required
                      maxLength={200}
                    />
                    <select
                      className="field__input"
                      name="paymentMode"
                      defaultValue={customer.paymentMode}
                      aria-label={TERM.payment_mode}
                    >
                      {PAYMENT_MODES.map((mode) => (
                        <option key={mode} value={mode}>
                          {PAYMENT_LABEL[mode]}
                        </option>
                      ))}
                    </select>
                    <select
                      className="field__input"
                      name="salespersonId"
                      defaultValue={customer.salespersonId ?? ""}
                      aria-label={TERM.salesperson_id}
                    >
                      <option value="">—</option>
                      {data.salespeople.map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.name}
                        </option>
                      ))}
                    </select>
                    <button
                      className="button button--primary"
                      type="submit"
                      aria-label={TERM.save}
                      title={TERM.save}
                      data-testid="save-customer"
                    >
                      ✓
                    </button>
                  </div>
                </Form>
              ) : (
                <div className="customer-form__row">
                  <span>{customer.name}</span>
                  <span>{PAYMENT_LABEL[customer.paymentMode]}</span>
                </div>
              )}
              {canDeactivateCustomer ? (
                <Form method="post" data-testid="deactivate-customer-form">
                  <input type="hidden" name="intent" value="deactivate" />
                  <input type="hidden" name="id" value={customer.id} />
                  <button
                    className="button"
                    type="submit"
                    aria-label={TERM.deactivate_customer}
                    title={TERM.deactivate_customer}
                    data-testid="deactivate-customer"
                  >
                    ×
                  </button>
                </Form>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="page__title">{LABEL.supplier}</h2>
        {canEditMasters ? (
          <div className="card">
            <Form method="post" className="customer-form" data-testid="create-supplier">
              <input type="hidden" name="intent" value="create_supplier" />
              <div className="customer-form__row">
                <input
                  className="field__input"
                  id="create-supplier-name"
                  name="name"
                  placeholder={TERM.supplier_name}
                  aria-label={TERM.supplier_name}
                  required
                  maxLength={200}
                />
                <select
                  className="field__input"
                  name="kind"
                  defaultValue="material"
                  aria-label={TERM.supplier_kind}
                >
                  {SUPPLIER_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {SUPPLIER_KIND_LABEL[kind]}
                    </option>
                  ))}
                </select>
                <select
                  className="field__input"
                  name="paymentMode"
                  defaultValue="prepaid"
                  aria-label={TERM.payment_mode}
                >
                  {PAYMENT_MODES.map((mode) => (
                    <option key={mode} value={mode}>
                      {PAYMENT_LABEL[mode]}
                    </option>
                  ))}
                </select>
                <button
                  className="button button--primary"
                  type="submit"
                  aria-label={TERM.create_supplier}
                  title={TERM.create_supplier}
                  data-testid="create-supplier-submit"
                >
                  +
                </button>
              </div>
            </Form>
          </div>
        ) : null}
        <div className="customer-list" data-testid="supplier-list">
          {data.suppliers.map((supplier) => (
            <div
              key={supplier.id}
              className="card"
              data-testid="supplier-row"
              data-supplier-code={supplier.code}
              data-supplier-id={supplier.id}
            >
              <code className="customer-row__code">{supplier.code}</code>
              {canEditMasters ? (
                <Form
                  method="post"
                  className="customer-form"
                  data-testid="edit-supplier"
                  key={`${supplier.id}:${supplier.name}:${supplier.kind}:${supplier.paymentMode}`}
                >
                  <input type="hidden" name="intent" value="update_supplier" />
                  <input type="hidden" name="id" value={supplier.id} />
                  <div className="customer-form__row">
                    <input
                      className="field__input"
                      name="name"
                      defaultValue={supplier.name}
                      aria-label={TERM.supplier_name}
                      required
                      maxLength={200}
                    />
                    <select
                      className="field__input"
                      name="kind"
                      defaultValue={supplier.kind}
                      aria-label={TERM.supplier_kind}
                    >
                      {SUPPLIER_KINDS.map((kind) => (
                        <option key={kind} value={kind}>
                          {SUPPLIER_KIND_LABEL[kind]}
                        </option>
                      ))}
                    </select>
                    <select
                      className="field__input"
                      name="paymentMode"
                      defaultValue={supplier.paymentMode}
                      aria-label={TERM.payment_mode}
                    >
                      {PAYMENT_MODES.map((mode) => (
                        <option key={mode} value={mode}>
                          {PAYMENT_LABEL[mode]}
                        </option>
                      ))}
                    </select>
                    <button
                      className="button button--primary"
                      type="submit"
                      aria-label={TERM.save}
                      title={TERM.save}
                      data-testid="save-supplier"
                    >
                      ✓
                    </button>
                  </div>
                </Form>
              ) : (
                <div className="customer-form__row">
                  <span>{supplier.name}</span>
                  <span>{SUPPLIER_KIND_LABEL[supplier.kind]}</span>
                  <span>{PAYMENT_LABEL[supplier.paymentMode]}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="page__title">{LABEL.material}</h2>
        {canEditMasters ? (
          <div className="card">
            <Form method="post" className="customer-form" data-testid="create-material">
              <input type="hidden" name="intent" value="create_material" />
              <div className="customer-form__row">
                <input
                  className="field__input"
                  id="create-material-name"
                  name="name"
                  placeholder={TERM.material_name}
                  aria-label={TERM.material_name}
                  required
                  maxLength={200}
                />
                <button
                  className="button button--primary"
                  type="submit"
                  aria-label={TERM.create_material}
                  title={TERM.create_material}
                  data-testid="create-material-submit"
                >
                  +
                </button>
              </div>
            </Form>
          </div>
        ) : null}
        <div className="customer-list" data-testid="material-list">
          {data.materials.map((material) => (
            <div
              key={material.id}
              className="card"
              data-testid="material-row"
              data-material-code={material.code}
              data-material-id={material.id}
              data-item-id={material.id}
            >
              <code className="customer-row__code">{material.code}</code>
              {canEditMasters ? (
                <Form
                  method="post"
                  className="customer-form"
                  data-testid="edit-material"
                  key={`${material.id}:${material.name}`}
                >
                  <input type="hidden" name="intent" value="update_material" />
                  <input type="hidden" name="id" value={material.id} />
                  <div className="customer-form__row">
                    <input
                      className="field__input"
                      name="name"
                      defaultValue={material.name}
                      aria-label={TERM.material_name}
                      required
                      maxLength={200}
                    />
                    <button
                      className="button button--primary"
                      type="submit"
                      aria-label={TERM.save}
                      title={TERM.save}
                      data-testid="save-material"
                    >
                      ✓
                    </button>
                  </div>
                </Form>
              ) : (
                <div className="customer-form__row">
                  <span>{material.name}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {canUnlock ? (
        <section data-testid="unlock-section">
          <h2 className="page__title">{TERM.unlock_locked_account}</h2>
          <div className="card">
            <Form method="post" className="customer-form" data-testid="unlock-account">
              <input type="hidden" name="intent" value="unlock" />
              <div className="customer-form__row">
                <input
                  className="field__input"
                  id="unlock-account-phone"
                  name="phone"
                  inputMode="tel"
                  aria-label={ACCESS_LABEL.phone_number}
                  placeholder={ACCESS_LABEL.phone_number}
                  required
                />
                <button
                  className="button button--primary"
                  type="submit"
                  aria-label={TERM.unlock_locked_account}
                  title={TERM.unlock_locked_account}
                  data-testid="unlock-account-submit"
                >
                  <UnlockIcon />
                </button>
              </div>
            </Form>
          </div>
        </section>
      ) : null}

      {actionData?.history && actionData.history.length > 0 ? (
        <ul className="change-log" data-testid="change-log">
          {actionData.history.map((row, index) => (
            <li className="change-log__row" key={`${row.field}:${row.at}:${index}`} data-testid="change-log-row">
              <span>{row.actorName ?? row.actorId}</span>
              <code className="code">{row.field}</code>
              <span>{row.before ?? "—"}</span>
              <span>→</span>
              <span>{row.after ?? "—"}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </main>
  );
}
