import { useState } from "react";
import { redirect, useActionData, useLoaderData, useOutletContext } from "react-router";

import {
  ScreenRefusal,
  screenIsOpen,
  type Me,
} from "../../access/public.ts";
import { Drawer, Pagination, SearchField, useTablePage } from "../../platform/public.ts";
import type { OrderView } from "../model/order.ts";
import { SALES_ERROR_LABEL, CHILD_LABEL } from "./labels.ts";
import { salesAction, type SalesActionData } from "./sales-action.ts";
import { OrderActions } from "./OrderActions.tsx";
import { OrderDetail } from "./OrderDrawer.tsx";
import { OrderCreate, type OptionCustomer, type OptionProduct } from "./OrderCreate.tsx";
import { SalesTable } from "./OrderTable.tsx";
import "./sales.css";

export { salesAction };

export type SalesData =
  | {
      screen: "ok";
      orders: OrderView[];
      customers: OptionCustomer[];
      products: OptionProduct[];
    }
  | { screen: "refused" };

async function loadList(path: string): Promise<Response> {
  const response = await fetch(path, { credentials: "include" });
  if (response.status === 401) throw redirect("/sign-in");
  if (response.status === 409) throw redirect("/change-password");
  if (!response.ok) throw new Response(null, { status: response.status });
  return response;
}

export async function salesLoader(): Promise<SalesData> {
  if (!(await screenIsOpen("sales"))) return { screen: "refused" };
  const [orderResponse, optionResponse] = await Promise.all([
    loadList("/api/sales/orders"),
    loadList("/api/sales/options"),
  ]);
  const orderBody = (await orderResponse.json()) as { orders: OrderView[] };
  const optionBody = (await optionResponse.json()) as {
    customers: OptionCustomer[];
    products: OptionProduct[];
  };
  return {
    screen: "ok",
    orders: orderBody.orders,
    customers: optionBody.customers,
    products: optionBody.products,
  };
}

type StateFilter = "all" | OrderView["state"];

const FILTERS: { id: StateFilter; label: string; testId: string }[] = [
  { id: "all", label: "Tất cả", testId: "sales-filter-all" },
  { id: "draft", label: "Báo giá nháp", testId: "sales-filter-draft" },
  { id: "sale", label: "Đã chốt", testId: "sales-filter-sale" },
  { id: "cancel", label: "Đã hủy", testId: "sales-filter-cancel" },
];

export default function SalesPage() {
  const data = useLoaderData<typeof salesLoader>();
  const actionData = useActionData<SalesActionData | undefined>();
  const me = useOutletContext<Me>();
  const [filter, setFilter] = useState<StateFilter>("all");
  const [creating, setCreating] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  if (data.screen === "refused") {
    return <ScreenRefusal screen="sales" />;
  }

  return (
    <SalesBody
      orders={data.orders}
      customers={data.customers}
      products={data.products}
      actionData={actionData}
      me={me}
      filter={filter}
      onFilter={setFilter}
      creating={creating}
      onCreating={setCreating}
      selectedId={selectedId}
      onSelect={setSelectedId}
      query={query}
      onQuery={setQuery}
    />
  );
}

function SalesBody({
  orders,
  customers,
  products,
  actionData,
  me,
  filter,
  onFilter,
  creating,
  onCreating,
  selectedId,
  onSelect,
  query,
  onQuery,
}: {
  orders: OrderView[];
  customers: OptionCustomer[];
  products: OptionProduct[];
  actionData: SalesActionData | undefined;
  me: Me;
  filter: StateFilter;
  onFilter: (filter: StateFilter) => void;
  creating: boolean;
  onCreating: (creating: boolean) => void;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  query: string;
  onQuery: (query: string) => void;
}) {
  const canCreate = (me?.actions ?? []).includes("create_or_edit_draft");
  const visible = orders.filter(
    (order) =>
      (filter === "all" || order.state === filter) &&
      (query === "" ||
        order.customer.name.toLowerCase().includes(query.toLowerCase()) ||
        order.code.toLowerCase().includes(query.toLowerCase())),
  );
  const { wrapRef, padY, pageSize, safePage, pageCount, start, setPage, pageItems } = useTablePage(
    visible.length,
    `${filter}:${query}`,
  );
  const selected = orders.find((order) => order.id === selectedId) ?? null;
  const errorLabel =
    actionData?.error === undefined
      ? null
      : (SALES_ERROR_LABEL[actionData.error as keyof typeof SALES_ERROR_LABEL] ?? actionData.error);

  return (
    <main className="page page--sales">
      <div className="catalog-tabs-bar" data-testid="sales-toolbar">
        <div className="tabs" role="tablist" data-testid="sales-filters">
          {FILTERS.map((entry) => (
            <button
              key={entry.id}
              role="tab"
              aria-selected={filter === entry.id}
              data-testid={entry.testId}
              className="tabs__tab"
              onClick={() => onFilter(entry.id)}
              type="button"
            >
              {entry.label}
            </button>
          ))}
        </div>
        <div className="catalog-toolbar__actions">
          <SearchField
            testId="sales-search"
            searchLabel="Tìm đơn hàng"
            placeholder="Tìm khách hàng, mã đơn"
            query={query}
            onQuery={onQuery}
          />
          {canCreate && (
            <button type="button" data-testid="open-create-order" className="button button--primary" onClick={() => onCreating(true)}>
              + Thêm đơn hàng
            </button>
          )}
        </div>
      </div>
      {actionData?.error !== undefined && (
        <p className="strip strip--danger" role="alert" data-testid="action-strip">
          <span>{errorLabel}</span> <code className="code">{actionData.error}</code>
          {(actionData.children ?? []).length > 0 && (
            <ul data-testid="action-children">
              {(actionData.children ?? []).map((child, index) => (
                <li key={`${child.kind}-${index}`} data-child-code={child.code ?? ""}>
                  {CHILD_LABEL[child.kind] ?? child.kind}
                  {child.code ? "" : " (chưa có mã)"}
                </li>
              ))}
            </ul>
          )}
        </p>
      )}
      {actionData?.code !== undefined && actionData.error === undefined && (
        <p className="strip strip--success" role="status" data-testid="action-strip">
          <code className="code">{actionData.code}</code>
        </p>
      )}
      <section className="catalog-section">
        <SalesTable
          orders={visible.slice(start, start + pageSize)}
          total={visible.length}
          start={start}
          wrapRef={wrapRef}
          padY={padY}
          onSelect={(order) => onSelect(order.id)}
        />
        <Pagination
          safePage={safePage}
          pageCount={pageCount}
          pageItems={pageItems}
          onPageChange={setPage}
          testId="sales-pagination"
        />
      </section>
      <OrderCreate
        isOpen={creating}
        onClose={() => onCreating(false)}
        customers={customers}
        products={products}
      />
      <Drawer isOpen={selected !== null} title={selected?.customer.name ?? ""} onClose={() => onSelect(null)}>
        {selected !== null && (
          <div className="drawer-view">
            <OrderDetail order={selected} />
            <OrderActions order={selected} actions={me?.actions ?? []} />
          </div>
        )}
      </Drawer>
    </main>
  );
}
