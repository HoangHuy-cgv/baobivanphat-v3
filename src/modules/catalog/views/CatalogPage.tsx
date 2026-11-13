import { useState } from "react";
import { redirect, useActionData, useLoaderData, useOutletContext } from "react-router";

import {
  loadEmployees,
  readScreenMe,
  ScreenRefusal,
  type EmployeeWithLockout,
  type Me,
} from "../../access/public.ts";
import {
  apiFetch,
  ChangeLog,
  count,
  listOf,
  obj,
  readJson,
  text,
} from "../../platform/public.ts";
import { decodeMaterialRow, decodePartnerRow, decodePrintToolRow, decodeProductRow } from "./decode.ts";
import type { MaterialRow } from "../model/material.ts";
import type { PartnerRow } from "../model/partner.ts";
import type { PrintToolRow } from "../model/print-tool.ts";
import type { ProductRow } from "../model/product.ts";
import { ActionStrip } from "./ActionStrip.tsx";
import { catalogAction } from "./catalog-action.ts";
import { EmployeePage } from "./employee/Page.tsx";
import { EmployeeToolbar } from "./employee/Toolbar.tsx";
import { LABEL } from "./labels.ts";
import { MaterialPage } from "./material/Page.tsx";
import { MaterialToolbar } from "./material/Toolbar.tsx";
import { PartnerPage } from "./partner/Page.tsx";
import { PartnerToolbar } from "./partner/Toolbar.tsx";
import { PrintToolPage } from "./print-tool/Page.tsx";
import { PrintToolToolbar } from "./print-tool/Toolbar.tsx";
import { SettingsTab, type VatPeriodRow } from "./SettingsTab.tsx";
import { ProductPage } from "./product/Page.tsx";
import { ProductToolbar } from "./product/Toolbar.tsx";
import "./catalog.css";

export { catalogAction } from "./catalog-action.ts";

const decodeSalesperson = obj<{ id: string; name: string }>({
  id: text,
  name: text,
});

const decodePartnerBody = obj({
  partners: listOf(decodePartnerRow),
  salespeople: listOf(decodeSalesperson),
});

const decodeMaterialBody = obj({ materials: listOf(decodeMaterialRow) });

const decodeProductBody = obj({ products: listOf(decodeProductRow) });

const decodePrintToolBody = obj({ printTools: listOf(decodePrintToolRow) });

const decodeSettingsBody = obj({
  vatRate: count,
  periods: listOf(obj({ effectiveFrom: text, rate: count })),
});

export type CatalogData =
  | {
      screen: "ok";
      partners: PartnerRow[];
      salespeople: { id: string; name: string }[];
      materials: MaterialRow[];
      products: ProductRow[];
      printTools: PrintToolRow[];
      employees: EmployeeWithLockout[];
      settings: { vatRate: number; periods: VatPeriodRow[] } | null;
    }
  | { screen: "refused" };

async function loadList(path: string): Promise<Response> {
  const response = await apiFetch(path);
  if (response.status === 401) throw redirect("/sign-in");
  if (response.status === 409) throw redirect("/change-password");
  if (!response.ok) throw new Response(null, { status: response.status });
  return response;
}

export async function catalogLoader(): Promise<CatalogData> {
  const me = await readScreenMe("catalog");
  if (!me) return { screen: "refused" };
  if (me.employee.role === "sales") {
    const partnerResponse = await loadList("/api/catalog/partners");
    const partnerBody = await readJson(partnerResponse, decodePartnerBody);
    return {
      screen: "ok",
      partners: partnerBody.partners,
      salespeople: partnerBody.salespeople,
      materials: [],
      products: [],
      printTools: [],
      employees: [],
      settings: null,
    };
  }
  const [partnerResponse, materialResponse, productResponse, printToolResponse, employees, settingsResponse] =
    await Promise.all([
      loadList("/api/catalog/partners"),
      loadList("/api/catalog/materials"),
      loadList("/api/catalog/products"),
      loadList("/api/catalog/print-tools"),
      loadEmployees(),
      loadList("/api/settings"),
    ]);
  const partnerBody = await readJson(partnerResponse, decodePartnerBody);
  const materialBody = await readJson(materialResponse, decodeMaterialBody);
  const productBody = await readJson(productResponse, decodeProductBody);
  const printToolBody = await readJson(printToolResponse, decodePrintToolBody);
  const settingsBody = await readJson(settingsResponse, decodeSettingsBody);

  return {
    screen: "ok",
    partners: partnerBody.partners,
    salespeople: partnerBody.salespeople,
    materials: materialBody.materials,
    products: productBody.products,
    printTools: printToolBody.printTools,
    employees,
    settings: settingsBody,
  };
}

const CATALOG_TABS = [
  { id: "partner", label: LABEL.partner, testId: "catalog-tab-partner" },
  { id: "material", label: LABEL.material, testId: "catalog-tab-material" },
  { id: "product", label: LABEL.product, testId: "catalog-tab-product" },
  { id: "print-tool", label: LABEL.printTool, testId: "catalog-tab-print-tool" },
  { id: "employee", label: "Nhân viên", testId: "catalog-tab-employee" },
  { id: "settings", label: "Cài đặt", testId: "catalog-tab-settings" },
] as const;

type CatalogTab = (typeof CATALOG_TABS)[number]["id"];

export default function CatalogPage() {
  const data = useLoaderData<typeof catalogLoader>();
  const actionData = useActionData<typeof catalogAction>();
  const me = useOutletContext<Me>();
  const [tab, setTab] = useState<CatalogTab>("partner");
  const [tabReset, setTabReset] = useState(0);
  const [query, setQuery] = useState("");

  if (data.screen === "refused") {
    return <ScreenRefusal screen="catalog" />;
  }

  const role = me?.employee?.role;
  const isSales = role === "sales";
  const actions = me?.actions ?? [];
  const canUnlock = actions.includes("unlock_locked_account");
  const canEditCustomer = actions.includes("create_or_edit_partner_customer_role");
  const canEditSupplier = actions.includes("create_or_edit_partner_supplier_role_or_material");
  const canEditPartner = canEditCustomer || canEditSupplier;
  const canDeactivatePartner = actions.includes("deactivate_partner");
  const canEditMasters = actions.includes("create_or_edit_partner_supplier_role_or_material");
  const canEditProduct = actions.includes("create_or_edit_product_spec_or_bom");
  const canEditPrintTool =
    role === "director" || role === "workshop_manager" || role === "accountant";
  const canManageEmployee =
    actions.includes("unlock_locked_account") || actions.includes("create_employee");

  return (
    <main className="page page--catalog">
      <div className="catalog-tabs-bar">
        <div className="tabs" role="tablist" data-testid="catalog-tabs">
          {CATALOG_TABS.filter((item) => {
            if (isSales) return item.id === "partner";
            if (item.id === "settings") return actions.includes("manage_settings");
            return item.id !== "employee" || canManageEmployee;
          }).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className="tabs__tab"
              data-testid={item.testId}
              onClick={() => {
                setTab(item.id);
                setTabReset((count) => count + 1);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === "partner" ? (
          <PartnerToolbar
            key={tabReset}
            actionData={actionData}
            query={query}
            onQuery={setQuery}
            canCreate={canEditPartner}
            canEditCustomer={canEditCustomer}
            canEditSupplier={canEditSupplier}
            isSales={isSales}
            salespeople={data.salespeople}
          />
        ) : tab === "material" ? (
          <MaterialToolbar
            key={tabReset}
            actionData={actionData}
            query={query}
            onQuery={setQuery}
            canCreate={canEditMasters}
          />
        ) : tab === "product" ? (
          <ProductToolbar
            key={tabReset}
            actionData={actionData}
            query={query}
            onQuery={setQuery}
            canCreate={canEditProduct}
            partners={data.partners}
          />
        ) : tab === "print-tool" ? (
          <PrintToolToolbar
            key={tabReset}
            actionData={actionData}
            query={query}
            onQuery={setQuery}
            canCreate={canEditPrintTool}
            partners={data.partners}
          />
        ) : tab === "employee" ? (
          <EmployeeToolbar
            key={tabReset}
            actionData={actionData}
            query={query}
            onQuery={setQuery}
            canCreate={actions.includes("create_employee")}
          />
        ) : null}
      </div>

      {actionData ? <ActionStrip actionData={actionData} /> : null}

      <div className="catalog-panel catalog-panel--fit">
        {tab === "partner" ? (
          <PartnerPage
            key={tabReset}
            partners={data.partners}
            salespeople={data.salespeople}
            query={query}
            canEdit={canEditPartner}
            canEditCustomer={canEditCustomer}
            canEditSupplier={canEditSupplier}
            isSales={isSales}
            canDeactivate={canDeactivatePartner}
          />
        ) : tab === "material" ? (
          <MaterialPage
            key={tabReset}
            materials={data.materials}
            query={query}
            canEdit={canEditMasters}
          />
        ) : tab === "product" ? (
          <ProductPage
            key={tabReset}
            products={data.products}
            materials={data.materials}
            partners={data.partners}
            query={query}
            canEdit={canEditProduct}
          />
        ) : tab === "print-tool" ? (
          <PrintToolPage
            key={tabReset}
            printTools={data.printTools}
            partners={data.partners}
            query={query}
            canEdit={canEditPrintTool}
          />
        ) : tab === "employee" ? (
          <EmployeePage
            key={tabReset}
            employees={data.employees}
            query={query}
            canEdit={actions.includes("change_employee_role")}
            canUnlock={canUnlock}
          />
        ) : (
          <SettingsTab
            vatRate={data.settings?.vatRate ?? 0}
            periods={data.settings?.periods ?? []}
            canEdit={actions.includes("manage_settings")}
          />
        )}
        <ChangeLog history={actionData?.history} />
      </div>
    </main>
  );
}
