import { useRef, useState } from "react";
import { redirect, useActionData, useLoaderData, useOutletContext } from "react-router";

import {
  ScreenRefusal,
  screenIsOpen,
  type Me,
} from "../../access/public.ts";
import type { OrderView } from "../model/order.ts";
import { salesAction, type SalesActionData } from "./sales-action.ts";
import { OrderActions } from "./OrderActions.tsx";
import { OrderDetail, SalesDrawer } from "./OrderDrawer.tsx";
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

const CHILD_LABEL: Record<string, string> = {
  delivery: "Phiếu giao hàng",
  print_job_line: "Dòng in",
  work_order: "Lệnh sản xuất",
  purchase_order: "Đơn mua hàng",
  receipt: "Phiếu nhận hàng",
};

export default function SalesPage() {
  const data = useLoaderData<typeof salesLoader>();
  const actionData = useActionData<SalesActionData | undefined>();
  const me = useOutletContext<Me>();
  const [filter, setFilter] = useState<StateFilter>("all");
  const [creating, setCreating] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const wrapRef = useRef<HTMLDivElement | null>(null);

  if (data.screen === "refused") {
    return <ScreenRefusal screen="sales" />;
  }

  const canCreate = (me?.actions ?? []).includes("create_or_edit_draft");
  const shown = data.orders.filter(
    (order) =>
      (filter === "all" || order.state === filter) &&
      (query === "" || order.customer.name.toLowerCase().includes(query.toLowerCase())),
  );
  const selected = data.orders.find((order) => order.id === selectedId) ?? null;

  return (
    <main className="page page--sales">
      <div className="sales-toolbar" data-testid="sales-toolbar">
        <div className="tabs" role="tablist" data-testid="sales-filters">
          {FILTERS.map((entry) => (
            <button
              key={entry.id}
              role="tab"
              aria-selected={filter === entry.id}
              data-testid={entry.testId}
              className={filter === entry.id ? "tabs__tab tabs__tab--active" : "tabs__tab"}
              onClick={() => setFilter(entry.id)}
              type="button"
            >
              {entry.label}
            </button>
          ))}
        </div>
        <input
          className="sales-search"
          data-testid="sales-search"
          placeholder="Tìm khách hàng"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {canCreate && (
          <button type="button" data-testid="open-create-order" onClick={() => setCreating(true)}>
            + Thêm đơn hàng
          </button>
        )}
      </div>
      {actionData?.error !== undefined && (
        <div className="sales-strip" role="alert" data-testid="action-strip">
          <p>{actionData.error}</p>
          {(actionData.children ?? []).length > 0 && (
            <ul data-testid="action-children">
              {(actionData.children ?? []).map((child, index) => (
                <li key={`${child.kind}-${index}`}>
                  {CHILD_LABEL[child.kind] ?? child.kind}
                  {child.code ? ` ${child.code}` : " (chưa có mã)"}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {actionData?.code !== undefined && actionData.error === undefined && (
        <p className="sales-strip sales-strip--ok" data-testid="action-strip">
          {actionData.code}
        </p>
      )}
      <SalesTable
        orders={shown}
        total={shown.length}
        start={0}
        wrapRef={wrapRef}
        padY={8}
        onSelect={(order) => setSelectedId(order.id)}
      />
      <OrderCreate
        isOpen={creating}
        onClose={() => setCreating(false)}
        customers={data.customers}
        products={data.products}
      />
      <SalesDrawer
        isOpen={selected !== null}
        title={selected?.customer.name ?? ""}
        onClose={() => setSelectedId(null)}
      >
        {selected !== null && (
          <>
            <OrderDetail order={selected} />
            <OrderActions order={selected} actions={me?.actions ?? []} />
          </>
        )}
      </SalesDrawer>
    </main>
  );
}
