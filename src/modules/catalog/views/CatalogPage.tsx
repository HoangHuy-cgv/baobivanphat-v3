import {
  Form,
  redirect,
  useActionData,
  useLoaderData,
  useOutletContext,
  type ActionFunctionArgs,
} from "react-router";

import { LABEL as ACCESS_LABEL, SCREEN_LABEL, type Me } from "../../access/public.ts";
import type { ChangeRecord } from "../../platform/public.ts";
import { PAYMENT_MODES, type CustomerRow } from "../model/customer.ts";
import { LABEL, PAYMENT_LABEL, TERM } from "./labels.ts";
import "./catalog.css";

export type CatalogData = {
  customers: CustomerRow[];
  salespeople: { id: string; name: string }[];
};

export type CatalogActionData = {
  status: number;
  error?: string;
  customer?: CustomerRow | null;
  history?: ChangeRecord[];
};

export async function catalogLoader() {
  const response = await fetch("/api/catalog/customers", { credentials: "include" });
  if (response.status === 401) throw redirect("/sign-in");
  if (response.status === 409) throw redirect("/change-password");
  if (!response.ok) throw new Response(null, { status: response.status });
  return (await response.json()) as CatalogData;
}

async function readHistory(customerId: string): Promise<ChangeRecord[]> {
  const response = await fetch(`/api/catalog/customers/${customerId}/history`, {
    credentials: "include",
  });
  if (!response.ok) return [];
  const body = (await response.json()) as { history?: ChangeRecord[] };
  return body.history ?? [];
}

export async function catalogAction({
  request,
}: ActionFunctionArgs): Promise<CatalogActionData | Response> {
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");
  const customerId = String(form.get("id") ?? "");
  const salesperson = form.get("salespersonId");
  const payload = {
    name: String(form.get("name") ?? ""),
    paymentMode: String(form.get("paymentMode") ?? ""),
    salespersonId: typeof salesperson === "string" && salesperson !== "" ? salesperson : null,
  };
  const body =
    intent === "deactivate"
      ? undefined
      : JSON.stringify(payload);
  const path =
    intent === "create"
      ? "/api/catalog/customers"
      : intent === "update"
        ? `/api/catalog/customers/${customerId}`
        : intent === "deactivate"
          ? `/api/catalog/customers/${customerId}/deactivate`
          : null;
  if (path === null) return { status: 400, error: "unknown_intent" };
  const response = await fetch(path, {
    method: intent === "create" || intent === "deactivate" ? "POST" : "PATCH",
    credentials: "include",
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body,
  });
  const result = (await response.json().catch(() => null)) as {
    error?: string;
    customer?: CustomerRow | null;
  } | null;
  if (response.status === 401) return redirect("/sign-in");
  if (response.status === 409 && result?.error === "must_change_password") {
    return redirect("/change-password");
  }
  const savedId = result?.customer?.id ?? customerId;
  const history = response.ok && savedId !== "" ? await readHistory(savedId) : undefined;
  return {
    status: response.status,
    ...(result?.error === undefined ? {} : { error: result.error }),
    customer: result?.customer ?? null,
    history,
  };
}

export default function CatalogPage() {
  const data = useLoaderData<typeof catalogLoader>();
  const actionData = useActionData<typeof catalogAction>();
  const me = useOutletContext<Me>();
  const canEdit = me.actions.includes("create_or_edit_customer_master");
  const canDeactivate = me.actions.includes("deactivate_customer_master");

  return (
    <main className="page">
      <header className="page__header">
        <h1 className="page__title">{SCREEN_LABEL.catalog}</h1>
      </header>

      {actionData ? (
        actionData.status >= 200 && actionData.status < 300 ? (
          <p className="strip strip--success" role="status">
            <code className="code">{actionData.customer?.code ?? actionData.status}</code>
          </p>
        ) : actionData.status === 403 ? (
          <p className="strip strip--danger" role="status">
            {ACCESS_LABEL.no_permission} <code className="code">{actionData.status}</code>
          </p>
        ) : (
          <p className="strip strip--danger" role="status">
            <code className="code">{actionData.error ?? actionData.status}</code>
          </p>
        )
      ) : null}

      {canEdit ? (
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
              {canEdit ? (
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
              {canDeactivate ? (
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
