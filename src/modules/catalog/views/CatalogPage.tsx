import { useEffect, useState, type CSSProperties } from "react";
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
  ROLE_LABEL,
  ScreenRefusal,
  screenIsOpen,
  type EmployeeWithLockout,
  type Me,
} from "../../access/public.ts";
import type { ChangeRecord } from "../../platform/public.ts";
import {
  rolesOf,
  type PartnerRow,
} from "../model/partner.ts";
import type { MaterialRow } from "../model/material.ts";
import { type PrintToolRow } from "../model/print-tool.ts";
import {
  type ProductRow,
} from "../model/product.ts";
import {
  ACCESSORY_STEP_LABEL,
  LABEL,
  PRINT_TOOL_LOCATION_LABEL,
  PRODUCT_GROUP_LABEL,
  STATUS_LABEL,
  TERM,
} from "./labels.ts";
import { useFitPagination } from "./fit-page.ts";
import { Drawer } from "./Drawer.tsx";
import {
  PartnerViewDrawer,
  PartnerForm,
  partnerListClass,
  partnerTermsLabel,
  PARTNER_LIST_LABEL,
} from "./PartnerDrawers.tsx";
import { MaterialViewDrawer, MaterialForm } from "./MaterialDrawers.tsx";
import {
  ProductViewDrawer,
  ProductForm,
} from "./ProductDrawers.tsx";
import {
  PrintToolViewDrawer,
  PrintToolForm,
  printToolCustomers,
} from "./PrintToolDrawers.tsx";
import "./catalog.css";

export type CatalogData =
  | {
      screen: "ok";
      partners: PartnerRow[];
      salespeople: { id: string; name: string }[];
      materials: MaterialRow[];
      products: ProductRow[];
      printTools: PrintToolRow[];
      employees: EmployeeWithLockout[];
    }
  | { screen: "refused" };

export type CatalogActionData = {
  status: number;
  error?: string;
  code?: string;
  partnerStatus?: PartnerRow["status"];
  priceRefused?: boolean;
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
  const [partnerResponse, materialResponse, productResponse, printToolResponse, employeeResponse] =
    await Promise.all([
      loadList("/api/catalog/partners"),
      loadList("/api/catalog/materials"),
      loadList("/api/catalog/products"),
      loadList("/api/catalog/print-tools"),
      fetch("/api/access/employees", { credentials: "include" }),
    ]);
  const partnerBody = (await partnerResponse.json()) as {
    partners: PartnerRow[];
    salespeople: { id: string; name: string }[];
  };
  const materialBody = (await materialResponse.json()) as { materials: MaterialRow[] };
  const productBody = (await productResponse.json()) as { products: ProductRow[] };
  const printToolBody = (await printToolResponse.json()) as { printTools: PrintToolRow[] };

  let employees: EmployeeWithLockout[] = [];
  if (employeeResponse.ok) {
    const employeeBody = (await employeeResponse.json()) as { employees?: EmployeeWithLockout[] };
    employees = employeeBody.employees ?? [];
  }

  return {
    screen: "ok",
    partners: partnerBody.partners,
    salespeople: partnerBody.salespeople,
    materials: materialBody.materials,
    products: productBody.products,
    printTools: printToolBody.printTools,
    employees,
  };
}

async function readHistory(path: string): Promise<ChangeRecord[]> {
  const response = await fetch(path, { credentials: "include" });
  if (!response.ok) return [];
  const body = (await response.json()) as { history?: ChangeRecord[] };
  return body.history ?? [];
}

function numberField(form: FormData, name: string): string {
  return String(form.get(name) ?? "");
}

function productPayload(form: FormData): string {
  return JSON.stringify({
    name: String(form.get("name") ?? ""),
    productGroup: String(form.get("productGroup") ?? ""),
    printType: String(form.get("printType") ?? ""),
    pouchStyle: String(form.get("pouchStyle") ?? ""),
    sealType: String(form.get("sealType") ?? ""),
    closure: String(form.get("closure") ?? ""),
    features: form.getAll("features").map(String),
    handleType: String(form.get("handleType") ?? "none"),
    cutPitchMm: numberField(form, "cutPitchMm"),
    webWidthMm: numberField(form, "webWidthMm"),
    finishedWidthMm: numberField(form, "finishedWidthMm"),
    lengthMm: numberField(form, "lengthMm"),
    widthMm: numberField(form, "widthMm"),
    thicknessMm: numberField(form, "thicknessMm"),
    bottomGussetMm: numberField(form, "bottomGussetMm"),
    sideGussetMm: numberField(form, "sideGussetMm"),
    sizeClass: String(form.get("sizeClass") ?? ""),
    colour: String(form.get("colour") ?? ""),
    sellingPrice: numberField(form, "sellingPrice"),
  });
}

function partnerPayload(form: FormData): string {
  const roles = form.getAll("roles").map(String);
  const fullNameRaw = form.get("fullName");
  const payload: Record<string, unknown> = {
    name: String(form.get("name") ?? ""),
    fullName: fullNameRaw === null ? undefined : String(fullNameRaw),
    taxCode: String(form.get("taxCode") ?? ""),
    roles,
  };
  if (roles.includes("customer")) {
    payload.customerPaymentMode = String(form.get("customerPaymentMode") ?? "");
    payload.salespersonId = String(form.get("salespersonId") ?? "");
  }
  if (roles.includes("supplier")) {
    payload.supplierKind = String(form.get("supplierKind") ?? "");
    payload.supplierPaymentMode = String(form.get("supplierPaymentMode") ?? "");
  }
  return JSON.stringify(payload);
}

function wholeNumberField(form: FormData, name: string): number | null {
  const raw = String(form.get(name) ?? "").trim();
  if (!/^[0-9]+$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : null;
}

function printToolPayload(form: FormData): string {
  return JSON.stringify({
    partnerId: String(form.get("partnerId") ?? "").trim(),
    quantity: wholeNumberField(form, "quantity"),
    unitPrice: wholeNumberField(form, "unitPrice"),
    location: String(form.get("location") ?? ""),
  });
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

  if (intent === "create_partner" || intent === "update_partner") {
    body = partnerPayload(form);
    path =
      intent === "create_partner" ? "/api/catalog/partners" : `/api/catalog/partners/${id}`;
    method = intent === "create_partner" ? "POST" : "PATCH";
    historyBase = "/api/catalog/partners";
  } else if (intent === "deactivate_partner") {
    path = `/api/catalog/partners/${id}/deactivate`;
    method = "POST";
    historyBase = "/api/catalog/partners";
  } else if (intent === "create_material" || intent === "update_material") {
    body = JSON.stringify({ name: String(form.get("name") ?? "") });
    path =
      intent === "create_material"
        ? "/api/catalog/materials"
        : `/api/catalog/materials/${id}`;
    method = intent === "create_material" ? "POST" : "PATCH";
    historyBase = "/api/catalog/materials";
  } else if (intent === "create_product" || intent === "update_product") {
    body = productPayload(form);
    path =
      intent === "create_product" ? "/api/catalog/products" : `/api/catalog/products/${id}`;
    method = intent === "create_product" ? "POST" : "PATCH";
    historyBase = "/api/catalog/products";
  } else if (intent === "create_print_tool" || intent === "update_print_tool") {
    body = printToolPayload(form);
    path =
      intent === "create_print_tool"
        ? "/api/catalog/print-tools"
        : `/api/catalog/print-tools/${id}`;
    method = intent === "create_print_tool" ? "POST" : "PATCH";
    historyBase = "/api/catalog/print-tools";
  } else if (intent === "save_bom") {
    let lines: unknown = [];
    try {
      lines = JSON.parse(String(form.get("bom") ?? "[]"));
    } catch {
      lines = [];
    }
    body = JSON.stringify({ lines });
    path = `/api/catalog/products/${id}/bom`;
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
    priceRefused?: boolean;
    partner?: { id: string; code: string; status: PartnerRow["status"] } | null;
    material?: { id: string; code: string } | null;
    product?: { id: string; code: string } | null;
    printTool?: { id: string; code: string } | null;
  } | null;
  if (response.status === 401) return redirect("/sign-in");
  if (response.status === 409 && result?.error === "must_change_password") {
    return redirect("/change-password");
  }
  const saved = result?.partner ?? result?.material ?? result?.product ?? result?.printTool;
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
    ...(result?.partner === undefined || result.partner === null
      ? {}
      : { partnerStatus: result.partner.status }),
    ...(result?.priceRefused === true ? { priceRefused: true } : {}),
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
      <>
        <p className="strip strip--success" role="status" data-testid="action-strip">
          <code className="code">{actionData.code ?? actionData.status}</code>
          {actionData.partnerStatus === "inactive" ? <span>{STATUS_LABEL.inactive}</span> : null}
        </p>
        {actionData.priceRefused ? (
          <p className="strip" role="status" data-testid="price-refused">
            {TERM.price_refused}
          </p>
        ) : null}
      </>
    );
  }
  if (actionData.status === 403) {
    return (
      <p className="strip strip--danger" role="status" data-testid="action-strip">
        {ACCESS_LABEL.no_permission} <code className="code">{actionData.status}</code>
      </p>
    );
  }
  return (
    <p className="strip strip--danger" role="status" data-testid="action-strip">
      <code className="code">{actionData.error ?? actionData.status}</code>
    </p>
  );
}

function getPageItems(current: number, total: number): (number | "...")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 4) return [1, 2, 3, 4, 5, "...", total];
  if (current >= total - 3) return [1, "...", total - 4, total - 3, total - 2, total - 1, total];
  return [1, "...", current - 1, current, current + 1, "...", total];
}

function CatalogPagination({
  safePage,
  pageCount,
  paginationItems,
  onPageChange,
  testId,
}: {
  safePage: number;
  pageCount: number;
  paginationItems: (number | "...")[];
  onPageChange: (page: number) => void;
  testId?: string;
}) {
  return (
    <div className="catalog-pagination" data-testid={testId}>
      <div className="pagination-bar">
        <button
          type="button"
          className="pagination-btn"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
        >
          Trước
        </button>
        {paginationItems.map((item, idx) =>
          item === "..." ? (
            <span key={`dots-${idx}`} className="pagination-dots">
              …
            </span>
          ) : (
            <button
              key={`page-${item}`}
              type="button"
              className={`pagination-btn ${item === safePage ? "pagination-btn--active" : ""}`}
              onClick={() => onPageChange(Number(item))}
            >
              {item}
            </button>
          ),
        )}
        <button
          type="button"
          className="pagination-btn"
          disabled={safePage >= pageCount}
          onClick={() => onPageChange(Math.min(pageCount, safePage + 1))}
        >
          Sau
        </button>
      </div>
    </div>
  );
}

const CATALOG_TABS = [
  { id: "partner", label: LABEL.partner, testId: "catalog-tab-partner" },
  { id: "material", label: LABEL.material, testId: "catalog-tab-material" },
  { id: "product", label: LABEL.product, testId: "catalog-tab-product" },
  { id: "print-tool", label: "Trục in", testId: "catalog-tab-print-tool" },
  { id: "employee", label: "Nhân viên", testId: "catalog-tab-employee" },
] as const;

type CatalogTab = (typeof CATALOG_TABS)[number]["id"];

export default function CatalogPage() {
  const data = useLoaderData<typeof catalogLoader>();
  const actionData = useActionData<typeof catalogAction>();
  const me = useOutletContext<Me>();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<CatalogTab>("partner");
  const [page, setPage] = useState(1);

  const [partnerDrawer, setPartnerDrawer] = useState<
    { mode: "create" } | { mode: "view" | "edit"; partner: PartnerRow } | null
  >(null);
  const [materialDrawer, setMaterialDrawer] = useState<
    { mode: "create" } | { mode: "view" | "edit"; material: MaterialRow } | null
  >(null);
  const [productDrawer, setProductDrawer] = useState<
    { mode: "create" } | { mode: "view" | "edit"; product: ProductRow } | null
  >(null);
  const [printToolDrawer, setPrintToolDrawer] = useState<
    { mode: "create" } | { mode: "view" | "edit"; tool: PrintToolRow } | null
  >(null);

  const role = me?.employee?.role;
  const canEditPartner =
    role === "director" || role === "sales" || role === "accountant";
  const canDeactivatePartner = role === "director";
  const canEditMasters = role === "accountant";
  const canEditProduct = role === "workshop_manager";
  const canEditPrintTool =
    role === "director" || role === "workshop_manager" || role === "accountant";
  const canUnlock = me?.actions?.includes("unlock_locked_account") ?? false;

  useEffect(() => {
    if (actionData && actionData.status >= 200 && actionData.status < 300) {
      if (partnerDrawer?.mode === "create") setPartnerDrawer(null);
      if (materialDrawer?.mode === "create") setMaterialDrawer(null);
      if (printToolDrawer?.mode === "create") setPrintToolDrawer(null);
      if (productDrawer?.mode === "create") setProductDrawer(null);
    }
  }, [actionData]);

  const { wrapRef, pageSize, padY } = useFitPagination(
    true,
    `${tab}:${query}:${data.screen === "ok" ? data.partners.length : 0}`,
  );

  if (data.screen === "refused") {
    return <ScreenRefusal screen="catalog" />;
  }

  const q = query.trim().toLowerCase();

  const visiblePartners = data.partners.filter((partner) => {
    if (q === "") return true;
    return (
      partner.name.toLowerCase().includes(q) ||
      (partner.fullName !== null && partner.fullName !== undefined && partner.fullName.toLowerCase().includes(q)) ||
      partner.code.toLowerCase().includes(q) ||
      (partner.taxCode !== null && partner.taxCode.toLowerCase().includes(q))
    );
  });

  const visibleMaterials = data.materials.filter((material) => {
    if (q === "") return true;
    return (
      material.name.toLowerCase().includes(q) ||
      material.code.toLowerCase().includes(q)
    );
  });

  const visibleProducts = data.products.filter((product) => {
    if (q === "") return true;
    return (
      product.name.toLowerCase().includes(q) ||
      product.code.toLowerCase().includes(q)
    );
  });

  const visiblePrintTools = data.printTools.filter((tool) => {
    if (q === "") return true;
    return tool.code.toLowerCase().includes(q);
  });

  const visibleEmployees = data.employees.filter((emp) => {
    if (q === "") return true;
    return (
      emp.name.toLowerCase().includes(q) ||
      emp.shortName.toLowerCase().includes(q) ||
      emp.phone.toLowerCase().includes(q)
    );
  });

  const totalItems =
    tab === "partner"
      ? visiblePartners.length
      : tab === "material"
        ? visibleMaterials.length
        : tab === "product"
          ? visibleProducts.length
          : tab === "print-tool"
            ? visiblePrintTools.length
            : visibleEmployees.length;

  const pageCount = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, pageCount);
  const paginationItems = getPageItems(safePage, pageCount);

  const pagedPartners = visiblePartners.slice((safePage - 1) * pageSize, safePage * pageSize);
  const pagedMaterials = visibleMaterials.slice((safePage - 1) * pageSize, safePage * pageSize);
  const pagedProducts = visibleProducts.slice((safePage - 1) * pageSize, safePage * pageSize);
  const pagedPrintTools = visiblePrintTools.slice((safePage - 1) * pageSize, safePage * pageSize);
  const pagedEmployees = visibleEmployees.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <main className="page page--catalog">
      <div className="catalog-tabs-bar">
        <div className="tabs" role="tablist" data-testid="catalog-tabs">
          {CATALOG_TABS.filter((item) => item.id !== "employee" || canUnlock).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className="tabs__tab"
              data-testid={item.testId}
              onClick={() => {
                setTab(item.id);
                setPage(1);
                setPartnerDrawer(null);
                setMaterialDrawer(null);
                setProductDrawer(null);
                setPrintToolDrawer(null);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === "partner" ? (
          <div className="catalog-toolbar__actions">
            <div className="catalog-search">
              <input
                type="search"
                className="field__input catalog-search__input"
                placeholder="Tìm đối tác, mã, MST..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Tìm kiếm đối tác"
              />
            </div>
            {canEditPartner ? (
              <button
                type="button"
                className="button button--primary"
                onClick={() => setPartnerDrawer({ mode: "create" })}
                data-testid="open-create-partner"
              >
                + {TERM.create_partner}
              </button>
            ) : null}
          </div>
        ) : tab === "material" ? (
          <div className="catalog-toolbar__actions">
            <div className="catalog-search">
              <input
                type="search"
                className="field__input catalog-search__input"
                placeholder="Tìm vật tư..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Tìm kiếm vật tư"
              />
            </div>
            {canEditMasters ? (
              <button
                type="button"
                className="button button--primary"
                onClick={() => setMaterialDrawer({ mode: "create" })}
                data-testid="open-create-material"
              >
                + {TERM.create_material}
              </button>
            ) : null}
          </div>
        ) : tab === "product" ? (
          <div className="catalog-toolbar__actions">
            <div className="catalog-search">
              <input
                type="search"
                className="field__input catalog-search__input"
                placeholder="Tìm sản phẩm..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Tìm kiếm sản phẩm"
              />
            </div>
            {canEditProduct ? (
              <button
                type="button"
                className="button button--primary"
                onClick={() => setProductDrawer({ mode: "create" })}
                data-testid="open-create-product"
              >
                + {TERM.create_product}
              </button>
            ) : null}
          </div>
        ) : tab === "print-tool" ? (
          <div className="catalog-toolbar__actions">
            <div className="catalog-search">
              <input
                type="search"
                className="field__input catalog-search__input"
                placeholder="Tìm mã trục..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Tìm kiếm trục in"
              />
            </div>
            {canEditPrintTool ? (
              <button
                type="button"
                className="button button--primary"
                onClick={() => setPrintToolDrawer({ mode: "create" })}
                data-testid="open-create-print-tool"
              >
                + {TERM.create_print_tool}
              </button>
            ) : null}
          </div>
        ) : (
          <div className="catalog-toolbar__actions">
            <div className="catalog-search">
              <input
                type="search"
                className="field__input catalog-search__input"
                placeholder="Tìm nhân viên, SĐT..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Tìm kiếm nhân viên"
              />
            </div>
          </div>
        )}
      </div>

      {actionData ? <ActionStrip actionData={actionData} /> : null}

      <div className="catalog-panel catalog-panel--fit">
        {tab === "partner" ? (
          <section className="catalog-section" data-testid="partner-section">
            <div
              className="catalog-table-wrap"
              ref={wrapRef}
              style={{ "--row-pad": `${padY}px` } as CSSProperties}
            >
              <table className="catalog-table" data-testid="partner-list">
                <thead>
                  <tr>
                    <th style={{ width: "56px", textAlign: "center" }}>STT</th>
                    <th>Đối tác</th>
                    <th>Phân loại</th>
                    <th style={{ width: "150px" }}>Điều khoản</th>
                    <th style={{ width: "180px" }}>Phụ trách</th>
                  </tr>
                </thead>
                <tbody>
                  {visiblePartners.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="catalog-table__empty">
                        Không có dữ liệu phù hợp
                      </td>
                    </tr>
                  ) : (
                    pagedPartners.map((partner, index) => {
                      const stt = (safePage - 1) * pageSize + index + 1;
                      const roles = rolesOf(partner);
                      const salesperson = data.salespeople.find(
                        (s) => s.id === partner.customer?.salespersonId,
                      );
                      const listClass = partnerListClass(partner);
                      return (
                        <tr
                          key={partner.id}
                          className="catalog-table__row"
                          data-testid="partner-row"
                          data-partner-code={partner.code}
                          data-partner-id={partner.id}
                          data-partner-roles={roles.join(",")}
                          data-partner-status={partner.status}
                          onClick={() => setPartnerDrawer({ mode: "view", partner })}
                        >
                          <td style={{ textAlign: "center", color: "var(--text-muted)" }}>{stt}</td>
                          <td>
                            <span className="partner-table__name">{partner.name}</span>
                          </td>
                          <td>{listClass === "none" ? "—" : PARTNER_LIST_LABEL[listClass]}</td>
                          <td>
                            <span className="partner-table__terms">{partnerTermsLabel(partner)}</span>
                          </td>
                          <td>
                            {salesperson ? salesperson.name : "—"}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <CatalogPagination
              safePage={safePage}
              pageCount={pageCount}
              paginationItems={paginationItems}
              onPageChange={setPage}
              testId="partner-pagination"
            />
          </section>
        ) : null}

        {tab === "material" ? (
          <section className="catalog-section" data-testid="material-section">
            <div
              className="catalog-table-wrap"
              ref={wrapRef}
              style={{ "--row-pad": `${padY}px` } as CSSProperties}
            >
              <table className="catalog-table" data-testid="material-list">
                <thead>
                  <tr>
                    <th style={{ width: "56px", textAlign: "center" }}>STT</th>
                    <th>Tên vật tư</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleMaterials.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="catalog-table__empty">
                        Không có dữ liệu phù hợp
                      </td>
                    </tr>
                  ) : (
                    pagedMaterials.map((material, index) => (
                      <tr
                        key={material.id}
                        className="catalog-table__row"
                        data-testid="material-row"
                        data-material-code={material.code}
                        data-material-id={material.id}
                        data-item-id={material.id}
                        onClick={() => setMaterialDrawer({ mode: "view", material })}
                      >
                        <td style={{ textAlign: "center", color: "var(--text-muted)" }}>
                          {(safePage - 1) * pageSize + index + 1}
                        </td>
                        <td>{material.name}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <CatalogPagination
              safePage={safePage}
              pageCount={pageCount}
              paginationItems={paginationItems}
              onPageChange={setPage}
            />
          </section>
        ) : null}

        {tab === "product" ? (
          <section className="catalog-section" data-testid="product-section">
            <div
              className="catalog-table-wrap"
              ref={wrapRef}
              style={{ "--row-pad": `${padY}px` } as CSSProperties}
            >
              <table className="catalog-table" data-testid="product-list">
                <thead>
                  <tr>
                    <th style={{ width: "56px", textAlign: "center" }}>STT</th>
                    <th>Sản phẩm</th>
                    <th>Nhóm sản phẩm</th>
                    <th style={{ width: "100px", textAlign: "center" }}>Lanes</th>
                    <th style={{ width: "220px" }}>Bước phụ kiện</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleProducts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="catalog-table__empty">
                        Không có dữ liệu phù hợp
                      </td>
                    </tr>
                  ) : (
                    pagedProducts.map((product, index) => (
                      <tr
                        key={product.id}
                        className="catalog-table__row"
                        data-testid="product-row"
                        data-product-code={product.code}
                        data-product-id={product.id}
                        data-product-group={product.productGroup}
                        data-lanes={product.lanes ?? ""}
                        data-accessory-steps={product.accessorySteps.join(",")}
                        onClick={() => setProductDrawer({ mode: "view", product })}
                      >
                        <td style={{ textAlign: "center", color: "var(--text-muted)" }}>
                          {(safePage - 1) * pageSize + index + 1}
                        </td>
                        <td>
                          <span className="partner-table__name">{product.name}</span>
                        </td>
                        <td>{PRODUCT_GROUP_LABEL[product.productGroup]}</td>
                        <td style={{ textAlign: "center" }}>
                          <span data-testid="product-lanes">{product.lanes ?? "—"}</span>
                        </td>
                        <td>
                          <span data-testid="product-accessory-steps">
                            {product.accessorySteps.length === 0
                              ? "—"
                              : product.accessorySteps
                                  .map((step) => ACCESSORY_STEP_LABEL[step])
                                  .join(", ")}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <CatalogPagination
              safePage={safePage}
              pageCount={pageCount}
              paginationItems={paginationItems}
              onPageChange={setPage}
            />
          </section>
        ) : null}

        {tab === "print-tool" ? (
          <section className="catalog-section" data-testid="print-tool-section">
            <div
              className="catalog-table-wrap"
              ref={wrapRef}
              style={{ "--row-pad": `${padY}px` } as CSSProperties}
            >
              <table className="catalog-table" data-testid="print-tool-list">
                <thead>
                  <tr>
                    <th style={{ width: "56px", textAlign: "center" }}>STT</th>
                    <th style={{ width: "140px" }}>Mã trục</th>
                    <th>{LABEL.customer}</th>
                    <th>{TERM.print_tool_quantity}</th>
                    <th>{TERM.print_tool_unit_price}</th>
                    <th>{TERM.print_tool_location}</th>
                    <th>Tiền trục</th>
                  </tr>
                </thead>
                <tbody>
                  {visiblePrintTools.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="catalog-table__empty">
                        Không có dữ liệu phù hợp
                      </td>
                    </tr>
                  ) : (
                    pagedPrintTools.map((tool, index) => {
                      const customer = data.partners.find((p) => p.id === tool.partnerId);
                      const totalAmount = tool.quantity * tool.unitPrice;
                      return (
                        <tr
                          key={tool.id}
                          className="catalog-table__row"
                          data-testid="print-tool-row"
                          data-print-tool-code={tool.code}
                          data-print-tool-id={tool.id}
                          data-location={tool.location}
                          data-paid={tool.paid ? "true" : "false"}
                          onClick={() => setPrintToolDrawer({ mode: "view", tool })}
                        >
                          <td style={{ textAlign: "center", color: "var(--text-muted)" }}>
                            {(safePage - 1) * pageSize + index + 1}
                          </td>
                          <td>
                            <code className="code">{tool.code}</code>
                          </td>
                          <td>{customer ? customer.name : tool.partnerId}</td>
                          <td>{tool.quantity}</td>
                          <td>{tool.unitPrice.toLocaleString("vi-VN")} đ</td>
                          <td>{PRINT_TOOL_LOCATION_LABEL[tool.location]}</td>
                          <td>
                            <span data-testid="print-tool-paid" style={{ display: "none" }}>
                              {tool.paid ? TERM.print_tool_paid : TERM.print_tool_unpaid}
                            </span>
                            {totalAmount.toLocaleString("vi-VN")} đ
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <CatalogPagination
              safePage={safePage}
              pageCount={pageCount}
              paginationItems={paginationItems}
              onPageChange={setPage}
            />
          </section>
        ) : null}

        {tab === "employee" && canUnlock ? (
          <section className="catalog-section" data-testid="unlock-section">
            <div style={{ marginBottom: "16px", padding: "12px 16px", background: "var(--section)", borderRadius: "var(--radius-md)" }}>
              <Form method="post" className="partner-form unlock-form" data-testid="unlock-account" style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                <input type="hidden" name="intent" value="unlock" />
                <input
                  className="field__input"
                  id="unlock-account-phone"
                  name="phone"
                  inputMode="tel"
                  aria-label={ACCESS_LABEL.phone_number}
                  placeholder="Nhập số điện thoại cần mở khóa..."
                  style={{ maxWidth: "260px" }}
                  required
                />
                <button
                  className="button button--primary"
                  type="submit"
                  aria-label={TERM.unlock_locked_account}
                  title={TERM.unlock_locked_account}
                  data-testid="unlock-account-submit"
                >
                  Mở khóa tài khoản
                </button>
              </Form>
            </div>

            <div
              className="catalog-table-wrap"
              ref={wrapRef}
              style={{ "--row-pad": `${padY}px` } as CSSProperties}
            >
              <table className="catalog-table" data-testid="employee-list">
                <thead>
                  <tr>
                    <th style={{ width: "56px", textAlign: "center" }}>STT</th>
                    <th>Nhân viên</th>
                    <th>Số điện thoại</th>
                    <th>Vai trò</th>
                    <th style={{ width: "140px" }}>Trạng thái</th>
                    <th style={{ width: "120px", textAlign: "center" }}>Hành động</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="catalog-table__empty">
                        Không có dữ liệu nhân viên
                      </td>
                    </tr>
                  ) : (
                    pagedEmployees.map((emp, index) => (
                      <tr
                        key={emp.id}
                        className="catalog-table__row"
                        data-testid="employee-row"
                        data-employee-id={emp.id}
                      >
                        <td style={{ textAlign: "center", color: "var(--text-muted)" }}>
                          {(safePage - 1) * pageSize + index + 1}
                        </td>
                        <td>
                          <span className="partner-table__name">{emp.shortName || emp.name}</span>
                        </td>
                        <td>{emp.phone}</td>
                        <td>{ROLE_LABEL[emp.role] ?? emp.role}</td>
                        <td>
                          <span className={`status-badge status-badge--${emp.isLocked ? "locked" : "active"}`}>
                            {emp.isLocked ? "Bị khóa" : "Hoạt động"}
                          </span>
                        </td>
                        <td style={{ textAlign: "center" }}>
                          {emp.isLocked ? (
                            <Form method="post" style={{ display: "inline" }}>
                              <input type="hidden" name="intent" value="unlock" />
                              <input type="hidden" name="phone" value={emp.phone} />
                              <button
                                type="submit"
                                className="button button--secondary"
                                style={{ padding: "4px 10px", fontSize: "12px", height: "auto" }}
                              >
                                Mở khóa
                              </button>
                            </Form>
                          ) : (
                            <span style={{ color: "var(--text-muted)" }}>—</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <CatalogPagination
              safePage={safePage}
              pageCount={pageCount}
              paginationItems={paginationItems}
              onPageChange={setPage}
            />
          </section>
        ) : null}

        {actionData?.history && actionData.history.length > 0 ? (
          <ul className="catalog-history" data-testid="change-log">
            {actionData.history.map((record, index) => (
              <li
                key={`${record.field}:${index}`}
                data-testid="change-log-row"
              >
                <span>{record.actorName ?? "—"}</span>
                <code className="code">{record.field}</code>
                <span>{record.before ?? "—"}</span>
                <span>→</span>
                <span>{record.after ?? "—"}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {/* Partner Drawer */}
      <Drawer
        isOpen={partnerDrawer !== null}
        title={
          partnerDrawer?.mode === "create"
            ? "Thêm đối tác"
            : partnerDrawer?.partner.name ?? ""
        }
        onClose={() => setPartnerDrawer(null)}
      >
        {partnerDrawer?.mode === "create" ? (
          <PartnerForm
            scope="create-partner"
            intent="create_partner"
            partner={null}
            salespeople={data.salespeople}
            onCancel={() => setPartnerDrawer(null)}
          />
        ) : partnerDrawer?.mode === "edit" ? (
          <PartnerForm
            scope="edit-partner"
            intent="update_partner"
            partner={partnerDrawer.partner}
            salespeople={data.salespeople}
            onCancel={() => setPartnerDrawer({ mode: "view", partner: partnerDrawer.partner })}
          />
        ) : partnerDrawer?.mode === "view" ? (
          <PartnerViewDrawer
            partner={partnerDrawer.partner}
            salespeople={data.salespeople}
            canEdit={canEditPartner}
            canDeactivate={canDeactivatePartner}
            onClose={() => setPartnerDrawer(null)}
            onEdit={() => setPartnerDrawer({ mode: "edit", partner: partnerDrawer.partner })}
          />
        ) : null}
      </Drawer>

      {/* Material Drawer */}
      <Drawer
        isOpen={materialDrawer !== null}
        title={
          materialDrawer?.mode === "create"
            ? "Thêm vật tư"
            : materialDrawer?.material.name ?? ""
        }
        onClose={() => setMaterialDrawer(null)}
      >
        {materialDrawer?.mode === "create" ? (
          <MaterialForm
            scope="create-material"
            intent="create_material"
            material={null}
            onCancel={() => setMaterialDrawer(null)}
          />
        ) : materialDrawer?.mode === "edit" ? (
          <MaterialForm
            scope="edit-material"
            intent="update_material"
            material={materialDrawer.material}
            onCancel={() => setMaterialDrawer({ mode: "view", material: materialDrawer.material })}
          />
        ) : materialDrawer?.mode === "view" ? (
          <MaterialViewDrawer
            material={materialDrawer.material}
            canEdit={canEditMasters}
            onClose={() => setMaterialDrawer(null)}
            onEdit={() => setMaterialDrawer({ mode: "edit", material: materialDrawer.material })}
          />
        ) : null}
      </Drawer>

      {/* Product Drawer */}
      <Drawer
        isOpen={productDrawer !== null}
        title={
          productDrawer?.mode === "create"
            ? "Thêm sản phẩm"
            : productDrawer?.product.name ?? ""
        }
        onClose={() => setProductDrawer(null)}
      >
        {productDrawer?.mode === "create" ? (
          <ProductForm
            scope="create-product"
            intent="create_product"
            product={null}
            onCancel={() => setProductDrawer(null)}
          />
        ) : productDrawer?.mode === "edit" ? (
          <ProductForm
            scope="edit-product"
            intent="update_product"
            product={productDrawer.product}
            onCancel={() => setProductDrawer({ mode: "view", product: productDrawer.product })}
          />
        ) : productDrawer?.mode === "view" ? (
          <ProductViewDrawer
            product={productDrawer.product}
            materials={data.materials}
            canEditProduct={canEditProduct}
            onClose={() => setProductDrawer(null)}
            onEdit={() => setProductDrawer({ mode: "edit", product: productDrawer.product })}
          />
        ) : null}
      </Drawer>

      {/* Print Tool Drawer */}
      <Drawer
        isOpen={printToolDrawer !== null}
        title={
          printToolDrawer?.mode === "create"
            ? "Thêm trục in"
            : printToolDrawer?.tool.code ?? ""
        }
        onClose={() => setPrintToolDrawer(null)}
      >
        {printToolDrawer?.mode === "create" ? (
          <PrintToolForm
            scope="create-print-tool"
            intent="create_print_tool"
            tool={null}
            customers={printToolCustomers(data.partners, null)}
            onCancel={() => setPrintToolDrawer(null)}
          />
        ) : printToolDrawer?.mode === "edit" ? (
          <PrintToolForm
            scope="edit-print-tool"
            intent="update_print_tool"
            tool={printToolDrawer.tool}
            customers={printToolCustomers(data.partners, printToolDrawer.tool.partnerId)}
            onCancel={() => setPrintToolDrawer({ mode: "view", tool: printToolDrawer.tool })}
          />
        ) : printToolDrawer?.mode === "view" ? (
          <PrintToolViewDrawer
            tool={printToolDrawer.tool}
            partners={data.partners}
            canEdit={canEditPrintTool}
            onClose={() => setPrintToolDrawer(null)}
            onEdit={() => setPrintToolDrawer({ mode: "edit", tool: printToolDrawer.tool })}
          />
        ) : null}
      </Drawer>
    </main>
  );
}
