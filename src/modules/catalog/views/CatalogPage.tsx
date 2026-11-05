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
  ScreenRefusal,
  SCREEN_LABEL,
  screenIsOpen,
  UnlockIcon,
  type Me,
} from "../../access/public.ts";
import type { ChangeRecord } from "../../platform/public.ts";
import {
  PAYMENT_MODES,
  PARTNER_ROLES,
  rolesOf,
  type CustomerRole,
  type PartnerRole,
  type PartnerRow,
  type PaymentMode,
  type SupplierKind,
  type SupplierRole,
} from "../model/partner.ts";
import type { MaterialRow } from "../model/material.ts";
import { bomUnits, type BomVersionRow } from "../model/bom.ts";
import { PRINT_TOOL_LOCATIONS, type PrintToolRow } from "../model/print-tool.ts";
import {
  CLOSURES,
  COLOURS,
  FEATURES,
  HANDLE_TYPES,
  PRINT_TYPES,
  PRODUCT_GROUPS,
  POUCH_STYLES,
  SEAL_TYPES,
  SIZE_CLASSES,
  type ProductRow,
} from "../model/product.ts";
import {
  ACCESSORY_STEP_LABEL,
  BOM_UNIT_LABEL,
  CLOSURE_LABEL,
  COLOUR_LABEL,
  FEATURE_LABEL,
  HANDLE_TYPE_LABEL,
  LABEL,
  PAYMENT_LABEL,
  PRINT_TOOL_LOCATION_LABEL,
  PRINT_TYPE_LABEL,
  PRODUCT_GROUP_LABEL,
  POUCH_STYLE_LABEL,
  SEAL_TYPE_LABEL,
  SIZE_CLASS_LABEL,
  STATUS_LABEL,
  SUPPLIER_KIND_LABEL,
  TERM,
} from "./labels.ts";
import { useFitPagination } from "./fit-page.ts";
import "./catalog.css";

export type CatalogData =
  | {
      screen: "ok";
      partners: PartnerRow[];
      salespeople: { id: string; name: string }[];
      materials: MaterialRow[];
      products: ProductRow[];
      printTools: PrintToolRow[];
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
  const [partnerResponse, materialResponse, productResponse, printToolResponse] = await Promise.all([
    loadList("/api/catalog/partners"),
    loadList("/api/catalog/materials"),
    loadList("/api/catalog/products"),
    loadList("/api/catalog/print-tools"),
  ]);
  const partnerBody = (await partnerResponse.json()) as {
    partners: PartnerRow[];
    salespeople: { id: string; name: string }[];
  };
  const materialBody = (await materialResponse.json()) as { materials: MaterialRow[] };
  const productBody = (await productResponse.json()) as { products: ProductRow[] };
  const printToolBody = (await printToolResponse.json()) as { printTools: PrintToolRow[] };
  return {
    screen: "ok",
    partners: partnerBody.partners,
    salespeople: partnerBody.salespeople,
    materials: materialBody.materials,
    products: productBody.products,
    printTools: printToolBody.printTools,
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
  const payload: Record<string, unknown> = {
    name: String(form.get("name") ?? ""),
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

function Drawer({
  isOpen,
  title,
  onClose,
  children,
}: {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div
        className="drawer-panel"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header">
          <div className="drawer-header__titles">
            <h3 className="drawer-header__title">{title}</h3>
          </div>
          <button
            type="button"
            className="drawer-header__close"
            onClick={onClose}
            aria-label="Đóng"
            title="Đóng (Esc)"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function PartnerForm({
  scope,
  intent,
  partner,
  salespeople,
  onCancel,
}: {
  scope: string;
  intent: "create_partner" | "update_partner";
  partner: PartnerRow | null;
  salespeople: { id: string; name: string }[];
  onCancel?: () => void;
}) {
  const [roles, setRoles] = useState<PartnerRole[]>(
    partner === null ? [] : rolesOf(partner),
  );
  const [customerMode, setCustomerMode] = useState<PaymentMode>(
    partner?.customer?.paymentMode ?? "prepaid",
  );
  const [supplierMode, setSupplierMode] = useState<PaymentMode>(
    partner?.supplier?.paymentMode ?? "prepaid",
  );

  const creating = partner === null;
  const bothRoles = roles.includes("customer") && roles.includes("supplier");
  const kindForSave: SupplierKind = partner?.supplier?.kind === "silk" ? "silk" : "material";

  const toggleRole = (role: PartnerRole) => {
    setRoles((current) => {
      const next = current.includes(role)
        ? current.filter((item) => item !== role)
        : [...current, role];
      if (next.includes("customer") && next.includes("supplier")) {
        setCustomerMode("postpaid");
        setSupplierMode("postpaid");
      }
      return next;
    });
  };

  return (
    <Form method="post" className="partner-drawer-form" data-testid={scope}>
      <input type="hidden" name="intent" value={intent} />
      {partner === null ? null : <input type="hidden" name="id" value={partner.id} />}
      <div className="drawer-form__body">
        <div className="guideline-input">
          <label htmlFor={`${scope}-name`} className="guideline-input__label">
            Tên đối tác
          </label>
          <input
            className="guideline-input__field"
            id={`${scope}-name`}
            name="name"
            defaultValue={partner?.name ?? ""}
            placeholder="Nhập tên đối tác..."
            required
            maxLength={200}
            data-testid={`${scope}-name`}
          />
        </div>

        <div className="guideline-input">
          <label htmlFor={`${scope}-tax-code`} className="guideline-input__label">
            Mã số thuế
          </label>
          <input
            className="guideline-input__field"
            id={`${scope}-tax-code`}
            name="taxCode"
            defaultValue={partner?.taxCode ?? ""}
            placeholder="Nhập mã số thuế..."
            data-testid={`${scope}-tax-code`}
          />
        </div>

        <div className="button-group" data-testid={`${scope}-roles`}>
            <button
              type="button"
              className={`option-btn ${roles.includes("customer") ? "option-btn--active" : ""}`}
              onClick={() => toggleRole("customer")}
              data-testid={`${scope}-btn-customer`}
            >
              Khách hàng
            </button>
            <button
              type="button"
              className={`option-btn ${roles.includes("supplier") ? "option-btn--active" : ""}`}
              onClick={() => toggleRole("supplier")}
              data-testid={`${scope}-btn-supplier`}
            >
              Nhà cung cấp
            </button>
          </div>
          <input
            type="checkbox"
            name="roles"
            value="customer"
            checked={roles.includes("customer")}
            onChange={() => {}}
            style={{ display: "none" }}
            data-testid={`${scope}-role-customer`}
          />
          <input
            type="checkbox"
            name="roles"
            value="supplier"
            checked={roles.includes("supplier")}
            onChange={() => {}}
            style={{ display: "none" }}
            data-testid={`${scope}-role-supplier`}
          />

        {roles.includes("customer") ? (
          <div data-role="customer" className="choice-stack">
            {bothRoles ? (
              <div className="button-group">
                <button type="button" className="option-btn option-btn--active">
                  {PAYMENT_LABEL.postpaid}
                </button>
              </div>
            ) : (
              <div className="button-group">
                {PAYMENT_MODES.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`option-btn ${customerMode === mode ? "option-btn--active" : ""}`}
                    onClick={() => setCustomerMode(mode)}
                  >
                    {PAYMENT_LABEL[mode]}
                  </button>
                ))}
              </div>
            )}
              <select
                name="customerPaymentMode"
                value={bothRoles ? "postpaid" : customerMode}
                onChange={(e) => setCustomerMode(e.target.value as PaymentMode)}
                style={{ display: "none" }}
                data-testid={`${scope}-customer-payment-mode`}
              >
                {PAYMENT_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {PAYMENT_LABEL[mode]}
                  </option>
                ))}
              </select>
            <select
              className="field__input"
              id={`${scope}-salesperson`}
              name="salespersonId"
              defaultValue={partner?.customer?.salespersonId ?? ""}
              aria-label="Phụ trách"
              data-testid={`${scope}-salesperson`}
            >
              <option value="">Phụ trách</option>
                {salespeople.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
          </div>
        ) : null}

        {roles.includes("supplier") ? (
          <div data-role="supplier" className="choice-stack">
            {kindForSave === "silk" && !roles.includes("customer") ? (
              <div className="button-group">
                <button type="button" className="option-btn option-btn--active">
                  {PAYMENT_LABEL.postpaid}
                </button>
              </div>
            ) : null}
            {bothRoles || kindForSave === "silk" ? null : (
              <div className="button-group">
                {PAYMENT_MODES.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`option-btn ${supplierMode === mode ? "option-btn--active" : ""}`}
                    onClick={() => setSupplierMode(mode)}
                  >
                    {PAYMENT_LABEL[mode]}
                  </button>
                ))}
              </div>
            )}
            <select
              name="supplierKind"
              value={kindForSave}
              onChange={() => {}}
              style={{ display: "none" }}
              data-testid={`${scope}-supplier-kind`}
            >
              <option value={kindForSave}>{SUPPLIER_KIND_LABEL[kindForSave]}</option>
            </select>
            <select
              name="supplierPaymentMode"
              value={bothRoles || kindForSave === "silk" ? "postpaid" : supplierMode}
              onChange={(e) => setSupplierMode(e.target.value as PaymentMode)}
              style={{ display: "none" }}
              data-testid={`${scope}-supplier-payment-mode`}
            >
                {PAYMENT_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {PAYMENT_LABEL[mode]}
                  </option>
                ))}
              </select>
          </div>
        ) : null}
      </div>

      <div className="drawer-footer">
        {onCancel ? (
          <button type="button" className="button button--ghost" onClick={onCancel}>
            Hủy
          </button>
        ) : null}
        <button
          className="button button--primary"
          type="submit"
          aria-label={creating ? "Thêm" : "Lưu"}
          title={creating ? "Thêm" : "Lưu"}
          data-testid={creating ? "create-partner-submit" : "save-partner"}
        >
          {creating ? "Thêm" : "Lưu"}
        </button>
      </div>
    </Form>
  );
}

type PartnerListClass = "customer" | "supplier" | "partner" | "none";

const PARTNER_LIST_LABEL: Record<Exclude<PartnerListClass, "none">, string> = {
  customer: LABEL.customer,
  supplier: LABEL.supplier,
  partner: LABEL.partner,
};

function partnerListClass(partner: PartnerRow): PartnerListClass {
  if (partner.customer && partner.supplier) return "partner";
  if (partner.customer) return "customer";
  if (partner.supplier) return "supplier";
  return "none";
}

function partnerTermsLabel(partner: PartnerRow): string {
  if (partner.customer && partner.supplier) return PAYMENT_LABEL.postpaid;
  if (partner.customer) return PAYMENT_LABEL[partner.customer.paymentMode];
  if (partner.supplier) return PAYMENT_LABEL[partner.supplier.paymentMode];
  return "—";
}

function PartnerViewDrawer({
  partner,
  salespeople,
  canEdit,
  canDeactivate,
  onClose,
  onEdit,
}: {
  partner: PartnerRow;
  salespeople: { id: string; name: string }[];
  canEdit: boolean;
  canDeactivate: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
  const salesperson = salespeople.find((p) => p.id === partner.customer?.salespersonId);
  const listClass = partnerListClass(partner);
  return (
    <div className="drawer-view">
      <div className="drawer-view__body">
        <dl className="property-list">
          <div className="property-item">
            <dt>Mã</dt>
            <dd>
              <code className="code">{partner.code}</code>
            </dd>
          </div>
          <div className="property-item">
            <dt>Trạng thái</dt>
            <dd>
              <span className={`status-badge status-badge--${partner.status}`}>
                {STATUS_LABEL[partner.status]}
              </span>
            </dd>
          </div>
          <div className="property-item">
            <dt>Tên đối tác</dt>
            <dd className="property-item__name">{partner.name}</dd>
          </div>
          <div className="property-item">
            <dt>Mã số thuế</dt>
            <dd>{partner.taxCode ?? "—"}</dd>
          </div>
          <div className="property-item">
            <dt>Phân loại</dt>
            <dd>
              <span>{listClass === "none" ? "—" : PARTNER_LIST_LABEL[listClass]}</span>
            </dd>
          </div>

          {partner.customer && partner.supplier ? (
            <div className="property-item">
              <dt>Điều khoản</dt>
              <dd>{PAYMENT_LABEL.postpaid}</dd>
            </div>
          ) : partner.customer ? (
            <div className="property-item">
              <dt>Điều khoản</dt>
              <dd>{PAYMENT_LABEL[partner.customer.paymentMode]}</dd>
            </div>
          ) : partner.supplier ? (
            <div className="property-item">
              <dt>Điều khoản</dt>
              <dd>{PAYMENT_LABEL[partner.supplier.paymentMode]}</dd>
            </div>
          ) : null}

          {partner.customer ? (
            <div className="property-item">
              <dt>Phụ trách</dt>
              <dd>{salesperson ? salesperson.name : "—"}</dd>
            </div>
          ) : null}

          {partner.supplier ? (
            <div className="property-item">
              <dt>Loại NCC</dt>
              <dd>{SUPPLIER_KIND_LABEL[partner.supplier.kind]}</dd>
            </div>
          ) : null}
        </dl>
      </div>

      <div className="drawer-footer drawer-footer--between">
        <div>
          {canDeactivate && partner.status === "active" ? (
            <Form method="post" data-testid="deactivate-partner-form">
              <input type="hidden" name="intent" value="deactivate_partner" />
              <input type="hidden" name="id" value={partner.id} />
              <button
                className="button button--danger"
                type="submit"
                aria-label={TERM.deactivate_partner}
                title={TERM.deactivate_partner}
                data-testid="deactivate-partner"
              >
                Ngưng dùng
              </button>
            </Form>
          ) : null}
        </div>
        <div className="drawer-footer__actions">
          {canEdit ? (
            <button
              type="button"
              className="button button--primary"
              onClick={onEdit}
            >
              Sửa
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function ProductFields({
  scope,
  product,
}: {
  scope: string;
  product: ProductRow | null;
}) {
  return (
    <>
      <div className="partner-form__row">
        <label className="field" htmlFor={`${scope}-name`}>
          <span className="field__label">{TERM.product_name}</span>
          <input
            className="field__input"
            id={`${scope}-name`}
            name="name"
            defaultValue={product?.name ?? ""}
            required
            maxLength={200}
          />
        </label>
        <label className="field">
          <span className="field__label">{TERM.product_group}</span>
          <select
            className="field__input"
            name="productGroup"
            defaultValue={product?.productGroup ?? ""}
            data-testid={`${scope}-product-group`}
          >
            <option value="">—</option>
            {PRODUCT_GROUPS.map((group) => (
              <option key={group} value={group}>
                {PRODUCT_GROUP_LABEL[group]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">{TERM.print_type}</span>
          <select
            className="field__input"
            name="printType"
            defaultValue={product?.printType ?? ""}
            data-testid={`${scope}-print-type`}
          >
            <option value="">—</option>
            {PRINT_TYPES.map((printType) => (
              <option key={printType} value={printType}>
                {PRINT_TYPE_LABEL[printType]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">{TERM.pouch_style}</span>
          <select
            className="field__input"
            name="pouchStyle"
            defaultValue={product?.pouchStyle ?? ""}
            data-testid={`${scope}-pouch-style`}
          >
            <option value="">—</option>
            {POUCH_STYLES.map((style) => (
              <option key={style} value={style}>
                {POUCH_STYLE_LABEL[style]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">{TERM.seal_type}</span>
          <select
            className="field__input"
            name="sealType"
            defaultValue={product?.sealType ?? ""}
            data-testid={`${scope}-seal-type`}
          >
            <option value="">—</option>
            {SEAL_TYPES.map((sealType) => (
              <option key={sealType} value={sealType}>
                {SEAL_TYPE_LABEL[sealType]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">{TERM.closure}</span>
          <select
            className="field__input"
            name="closure"
            defaultValue={product?.closure ?? ""}
            data-testid={`${scope}-closure`}
          >
            <option value="">—</option>
            {CLOSURES.map((closure) => (
              <option key={closure} value={closure}>
                {CLOSURE_LABEL[closure]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">{TERM.handle_type}</span>
          <select
            className="field__input"
            name="handleType"
            defaultValue={product?.handleType ?? "none"}
            data-testid={`${scope}-handle-type`}
          >
            {HANDLE_TYPES.map((handleType) => (
              <option key={handleType} value={handleType}>
                {HANDLE_TYPE_LABEL[handleType]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="partner-form__roles" data-testid={`${scope}-features`}>
        <legend className="field__label">{TERM.features}</legend>
        {FEATURES.map((feature) => (
          <label className="partner-form__check" key={feature}>
            <input
              type="checkbox"
              name="features"
              value={feature}
              defaultChecked={product?.features.includes(feature) ?? false}
              data-testid={`${scope}-feature-${feature}`}
            />
            <span>{FEATURE_LABEL[feature]}</span>
          </label>
        ))}
      </fieldset>
      <div className="partner-form__row">
        <label className="field">
          <span className="field__label">{TERM.length}</span>
          <input
            className="field__input"
            type="number"
            name="lengthMm"
            defaultValue={product?.lengthMm ?? ""}
            data-testid={`${scope}-length`}
          />
        </label>
        <label className="field">
          <span className="field__label">{TERM.width}</span>
          <input
            className="field__input"
            type="number"
            name="widthMm"
            defaultValue={product?.widthMm ?? ""}
            data-testid={`${scope}-width`}
          />
        </label>
        <label className="field">
          <span className="field__label">{TERM.thickness}</span>
          <input
            className="field__input"
            type="number"
            name="thicknessMm"
            defaultValue={product?.thicknessMm ?? ""}
            data-testid={`${scope}-thickness`}
          />
        </label>
        <label className="field">
          <span className="field__label">{TERM.bottom_gusset}</span>
          <input
            className="field__input"
            type="number"
            name="bottomGussetMm"
            defaultValue={product?.bottomGussetMm ?? ""}
            data-testid={`${scope}-bottom-gusset`}
          />
        </label>
        <label className="field">
          <span className="field__label">{TERM.side_gusset}</span>
          <input
            className="field__input"
            type="number"
            name="sideGussetMm"
            defaultValue={product?.sideGussetMm ?? ""}
            data-testid={`${scope}-side-gusset`}
          />
        </label>
        <label className="field">
          <span className="field__label">{TERM.cut_pitch}</span>
          <input
            className="field__input"
            type="number"
            name="cutPitchMm"
            defaultValue={product?.cutPitchMm ?? ""}
            data-testid={`${scope}-cut-pitch`}
          />
        </label>
        <label className="field">
          <span className="field__label">{TERM.web_width}</span>
          <input
            className="field__input"
            type="number"
            name="webWidthMm"
            defaultValue={product?.webWidthMm ?? ""}
            data-testid={`${scope}-web-width`}
          />
        </label>
        <label className="field">
          <span className="field__label">{TERM.finished_width}</span>
          <input
            className="field__input"
            type="number"
            name="finishedWidthMm"
            defaultValue={product?.finishedWidthMm ?? ""}
            data-testid={`${scope}-finished-width`}
          />
        </label>
        <label className="field">
          <span className="field__label">{TERM.size_class}</span>
          <select
            className="field__input"
            name="sizeClass"
            defaultValue={product?.sizeClass ?? ""}
            data-testid={`${scope}-size-class`}
          >
            <option value="">—</option>
            {SIZE_CLASSES.map((sizeClass) => (
              <option key={sizeClass} value={sizeClass}>
                {SIZE_CLASS_LABEL[sizeClass]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">{TERM.colour}</span>
          <select
            className="field__input"
            name="colour"
            defaultValue={product?.colour ?? ""}
            data-testid={`${scope}-colour`}
          >
            <option value="">—</option>
            {COLOURS.map((colour) => (
              <option key={colour} value={colour}>
                {COLOUR_LABEL[colour]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">{TERM.selling_price}</span>
          <input
            className="field__input"
            type="number"
            name="sellingPrice"
            defaultValue={product?.sellingPrice ?? ""}
            data-testid={`${scope}-selling-price`}
          />
        </label>
      </div>
    </>
  );
}

function printToolCustomers(partners: PartnerRow[], currentId: string | null): PartnerRow[] {
  return partners.filter((partner) => partner.customer !== null || partner.id === currentId);
}

function PrintToolFields({
  scope,
  tool,
  customers,
  cells = false,
}: {
  scope: string;
  tool: PrintToolRow | null;
  customers: PartnerRow[];
  cells?: boolean;
}) {
  const customer = (
    <select
      className="field__input"
      name="partnerId"
      defaultValue={tool?.partnerId ?? ""}
      required
      aria-label={LABEL.customer}
      data-testid={`${scope}-customer`}
    >
      <option value="">—</option>
      {customers.map((partner) => (
        <option key={partner.id} value={partner.id}>
          {partner.code} · {partner.name}
        </option>
      ))}
    </select>
  );
  const quantity = (
    <input
      className="field__input"
      type="number"
      name="quantity"
      min={1}
      step={1}
      required
      defaultValue={tool?.quantity ?? ""}
      aria-label={TERM.print_tool_quantity}
      data-testid={`${scope}-quantity`}
    />
  );
  const unitPrice = (
    <input
      className="field__input"
      type="number"
      name="unitPrice"
      min={1}
      step={1}
      required
      defaultValue={tool?.unitPrice ?? ""}
      aria-label={TERM.print_tool_unit_price}
      data-testid={`${scope}-unit-price`}
    />
  );
  const location = (
    <select
      className="field__input"
      name="location"
      defaultValue={tool?.location ?? ""}
      required
      aria-label={TERM.print_tool_location}
      data-testid={`${scope}-location`}
    >
      <option value="">—</option>
      {PRINT_TOOL_LOCATIONS.map((code) => (
        <option key={code} value={code}>
          {PRINT_TOOL_LOCATION_LABEL[code]}
        </option>
      ))}
    </select>
  );
  if (cells) {
    return (
      <>
        {customer}
        {quantity}
        {unitPrice}
        {location}
      </>
    );
  }
  return (
    <div className="partner-form__row">
      <label className="field">
        <span className="field__label">{LABEL.customer}</span>
        {customer}
      </label>
      <label className="field">
        <span className="field__label">{TERM.print_tool_quantity}</span>
        {quantity}
      </label>
      <label className="field">
        <span className="field__label">{TERM.print_tool_unit_price}</span>
        {unitPrice}
      </label>
      <label className="field">
        <span className="field__label">{TERM.print_tool_location}</span>
        {location}
      </label>
    </div>
  );
}

function PrintToolForm({
  scope,
  intent,
  tool,
  customers,
}: {
  scope: string;
  intent: "create_print_tool" | "update_print_tool";
  tool: PrintToolRow | null;
  customers: PartnerRow[];
}) {
  const creating = tool === null;
  return (
    <Form method="post" className="partner-form" data-testid={scope}>
      <input type="hidden" name="intent" value={intent} />
      {tool === null ? null : <input type="hidden" name="id" value={tool.id} />}
      <PrintToolFields scope={scope} tool={tool} customers={customers} />
      <div className="partner-form__row">
        <button
          className="button button--primary"
          type="submit"
          aria-label={creating ? TERM.create_print_tool : TERM.save}
          title={creating ? TERM.create_print_tool : TERM.save}
          data-testid={creating ? "create-print-tool-submit" : "save-print-tool"}
        >
          {creating ? "+" : "✓"}
        </button>
      </div>
    </Form>
  );
}

function PrintToolLine({
  tool,
  customers,
}: {
  tool: PrintToolRow;
  customers: PartnerRow[];
}) {
  return (
    <Form
      method="post"
      className="sheet__grid sheet__row"
      data-testid="print-tool-row"
      data-print-tool-code={tool.code}
      data-print-tool-id={tool.id}
      data-location={tool.location}
      data-paid={tool.paid ? "true" : "false"}
    >
      <input type="hidden" name="intent" value="update_print_tool" />
      <input type="hidden" name="id" value={tool.id} />
      <code className="sheet__code">{tool.code}</code>
      <PrintToolFields
        scope="edit-print-tool"
        tool={tool}
        customers={customers}
        cells
      />
      <span className="sheet__paid" data-testid="print-tool-paid">
        {tool.paid ? TERM.print_tool_paid : TERM.print_tool_unpaid}
      </span>
      <button
        className="button button--primary"
        type="submit"
        aria-label={TERM.save}
        title={TERM.save}
        data-testid="save-print-tool"
      >
        ✓
      </button>
    </Form>
  );
}

const CATALOG_TABS = [
  { id: "partner", label: LABEL.partner, testId: "catalog-tab-partner" },
  { id: "material", label: LABEL.material, testId: "catalog-tab-material" },
  { id: "product", label: "Sản phẩm & BOM", testId: "catalog-tab-product" },
  { id: "print-tool", label: "Trục in", testId: "catalog-tab-print-tool" },
  { id: "employee", label: "Nhân viên", testId: "catalog-tab-employee" },
] as const;

type CatalogTab = (typeof CATALOG_TABS)[number]["id"];

function ProductForm({
  scope,
  intent,
  product,
}: {
  scope: string;
  intent: "create_product" | "update_product";
  product: ProductRow | null;
}) {
  const creating = product === null;
  return (
    <Form method="post" className="partner-form" data-testid={scope}>
      <input type="hidden" name="intent" value={intent} />
      {product === null ? null : <input type="hidden" name="id" value={product.id} />}
      <ProductFields scope={scope} product={product} />
      <div className="partner-form__row">
        <button
          className="button button--primary"
          type="submit"
          aria-label={creating ? TERM.create_product : TERM.save}
          title={creating ? TERM.create_product : TERM.save}
          data-testid={creating ? "create-product-submit" : "save-product"}
        >
          {creating ? "+" : "✓"}
        </button>
      </div>
    </Form>
  );
}

type BomDraft = { materialId: string; quantity: string };

function latestBomDraft(versions: BomVersionRow[]): BomDraft[] {
  const latest = versions[0];
  if (!latest) return [{ materialId: "", quantity: "" }];
  return latest.lines.map((line) => ({
    materialId: line.materialId,
    quantity: line.quantity,
  }));
}

function bomUnitText(group: ProductRow["productGroup"]): string {
  const units = bomUnits(group);
  return `${BOM_UNIT_LABEL[units.quantity]}/${BOM_UNIT_LABEL[units.per]}`;
}

function savedAtText(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour12: false,
  });
}

function BomVersionList({ product }: { product: ProductRow }) {
  const unit = bomUnitText(product.productGroup);
  if (product.bom.length === 0) {
    return (
      <p className="bom-empty" data-testid="bom-empty">
        {TERM.bom_empty}
      </p>
    );
  }
  return (
    <div className="bom-versions" data-testid="bom-versions">
      {product.bom.map((version) => (
        <div
          className="bom-version"
          key={version.version}
          data-testid="bom-version"
          data-version={version.version}
        >
          <div className="bom-version__head">
            <strong>
              {TERM.bom_version} {version.version}
            </strong>
            <span>
              {TERM.bom_saved_at}: {savedAtText(version.createdAt)}
            </span>
          </div>
          <ul className="bom-version__lines">
            {version.lines.map((line) => (
              <li
                className="bom-version__line"
                key={line.materialId}
                data-testid="bom-line"
                data-material-code={line.code}
                data-quantity={line.quantity}
              >
                <code className="code">{line.code}</code>
                <span>{line.name}</span>
                <span>
                  {line.quantity} {unit}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function BomEditor({
  product,
  materials,
}: {
  product: ProductRow;
  materials: MaterialRow[];
}) {
  const [lines, setLines] = useState<BomDraft[]>(() => latestBomDraft(product.bom));
  const unit = bomUnitText(product.productGroup);
  const update = (index: number, patch: Partial<BomDraft>) =>
    setLines((current) =>
      current.map((line, at) => (at === index ? { ...line, ...patch } : line)),
    );
  const stored = lines.filter((line) => line.materialId !== "");
  return (
    <Form method="post" className="bom-editor" data-testid="bom-editor">
      <input type="hidden" name="intent" value="save_bom" />
      <input type="hidden" name="id" value={product.id} />
      <input type="hidden" name="bom" value={JSON.stringify(stored)} />
      <div className="bom-editor__unit">
        {TERM.bom_unit}: <code className="code">{unit}</code>
      </div>
      {lines.map((line, index) => (
        <div className="bom-editor__row" key={index}>
          <select
            className="field__input"
            name={`material-${index}`}
            value={line.materialId}
            aria-label={LABEL.material}
            onChange={(event) => update(index, { materialId: event.target.value })}
            data-testid={`bom-material-${index}`}
          >
            <option value="">—</option>
            {materials.map((material) => (
              <option key={material.id} value={material.id}>
                {material.code} · {material.name}
              </option>
            ))}
          </select>
          <input
            className="field__input"
            name={`quantity-${index}`}
            value={line.quantity}
            inputMode="decimal"
            placeholder={TERM.bom_quantity}
            aria-label={TERM.bom_quantity}
            onChange={(event) => update(index, { quantity: event.target.value })}
            data-testid={`bom-quantity-${index}`}
          />
          <button
            className="button"
            type="button"
            aria-label={TERM.bom_remove_line}
            title={TERM.bom_remove_line}
            onClick={() =>
              setLines((current) =>
                current.length === 1
                  ? [{ materialId: "", quantity: "" }]
                  : current.filter((_, at) => at !== index),
              )
            }
            data-testid={`bom-remove-${index}`}
          >
            ×
          </button>
        </div>
      ))}
      <div className="partner-form__row">
        <button
          className="button"
          type="button"
          onClick={() =>
            setLines((current) => [...current, { materialId: "", quantity: "" }])
          }
          data-testid="bom-add-line"
        >
          {TERM.bom_add_line}
        </button>
        <button className="button button--primary" type="submit" data-testid="bom-save">
          {TERM.bom_save_version}
        </button>
      </div>
    </Form>
  );
}

export default function CatalogPage() {
  const data = useLoaderData<typeof catalogLoader>();
  const actionData = useActionData<typeof catalogAction>();
  const me = useOutletContext<Me>();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<CatalogTab>("partner");
  const [page, setPage] = useState(1);
  const visiblePartners =
    data.screen === "refused"
      ? []
      : data.partners.filter((partner) => {
          if (query.trim() === "") return true;
          const q = query.trim().toLowerCase();
          return (
            partner.name.toLowerCase().includes(q) ||
            partner.code.toLowerCase().includes(q) ||
            (partner.taxCode !== null && partner.taxCode.toLowerCase().includes(q))
          );
        });
  const { wrapRef, pageSize, padY } = useFitPagination(tab === "partner");
  const [drawerState, setDrawerState] = useState<
    | { mode: "create" }
    | { mode: "view"; partner: PartnerRow }
    | { mode: "edit"; partner: PartnerRow }
    | null
  >(null);

  const canEditCustomer = me.actions.includes("create_or_edit_partner_customer_role");
  const canEditSupplier = me.actions.includes("create_or_edit_partner_supplier_role_or_material");
  const canEditPartner = canEditCustomer || canEditSupplier;
  const canDeactivatePartner = me.actions.includes("deactivate_partner");
  const canEditMasters = me.actions.includes("create_or_edit_partner_supplier_role_or_material");
  const canEditProduct = me.actions.includes("create_or_edit_product_spec_or_bom");
  const canUnlock = me.actions.includes("unlock_locked_account");

  useEffect(() => {
    if (actionData && actionData.status >= 200 && actionData.status < 300) {
      setDrawerState(null);
    }
  }, [actionData]);

  useEffect(() => {
    setPage(1);
  }, [query, tab]);

  if (data.screen === "refused") return <ScreenRefusal screen="catalog" />;

  const totalRows = visiblePartners.length;
  const pageCount = Math.max(1, Math.ceil(totalRows / pageSize));
  const safePage = Math.min(Math.max(1, page), pageCount);
  const pagedPartners = visiblePartners.slice((safePage - 1) * pageSize, safePage * pageSize);
  const paginationItems = getPageItems(safePage, pageCount);

  return (
    <main className="page page--catalog">
      <div className="catalog-toolbar">
        <div className="tabs" role="tablist" data-testid="catalog-tabs">
          {CATALOG_TABS.filter((item) => item.id !== "employee" || canUnlock).map((item) => (
            <button
              key={item.id}
              className="tabs__tab"
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              data-testid={item.testId}
              onClick={() => {
                setTab(item.id);
                setDrawerState(null);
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
                onClick={() => setDrawerState({ mode: "create" })}
                data-testid="open-create-partner"
              >
                + {TERM.create_partner}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {actionData ? <ActionStrip actionData={actionData} /> : null}

      <div className={tab === "partner" ? "catalog-panel catalog-panel--fit" : "catalog-panel"}>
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
                        onClick={() => setDrawerState({ mode: "view", partner })}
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

          <div className="catalog-pagination" data-testid="partner-pagination">
              <div className="pagination-bar">
                <button
                  type="button"
                  className="pagination-btn"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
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
                      onClick={() => setPage(Number(item))}
                    >
                      {item}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  className="pagination-btn"
                  disabled={safePage >= pageCount}
                  onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                >
                  Sau
                </button>
              </div>
            </div>

        </section>
      ) : null}

      {tab === "employee" && canUnlock ? (
        <section data-testid="unlock-section" className="unlock-panel">
          <Form method="post" className="partner-form unlock-form" data-testid="unlock-account">
            <input type="hidden" name="intent" value="unlock" />
            <input
              className="field__input field__input--compact"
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
              {TERM.unlock_locked_account}
            </button>
          </Form>
        </section>
      ) : null}

      {tab === "material" ? (
      <section>
        <h2 className="page__title">{LABEL.material}</h2>
        {canEditMasters ? (
          <div className="card">
            <Form method="post" className="partner-form" data-testid="create-material">
              <input type="hidden" name="intent" value="create_material" />
              <div className="partner-form__row">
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
        <div className="partner-list" data-testid="material-list">
          {data.materials.map((material) => (
            <div
              key={material.id}
              className="card"
              data-testid="material-row"
              data-material-code={material.code}
              data-material-id={material.id}
              data-item-id={material.id}
            >
              <code className="partner-row__code">{material.code}</code>
              {canEditMasters ? (
                <Form
                  method="post"
                  className="partner-form"
                  data-testid="edit-material"
                  key={`${material.id}:${material.name}`}
                >
                  <input type="hidden" name="intent" value="update_material" />
                  <input type="hidden" name="id" value={material.id} />
                  <div className="partner-form__row">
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
                <div className="partner-form__row">
                  <span>{material.name}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
      ) : null}

      {tab === "product" ? (
      <section data-testid="product-section">
        <h2 className="page__title">{LABEL.product}</h2>
        {canEditProduct ? (
          <div className="card">
            <ProductForm scope="create-product" intent="create_product" product={null} />
          </div>
        ) : null}
        <div className="partner-list" data-testid="product-list">
          {data.products.map((product) => (
            <div
              key={product.id}
              className="card"
              data-testid="product-row"
              data-product-code={product.code}
              data-product-id={product.id}
              data-product-group={product.productGroup}
              data-lanes={product.lanes ?? ""}
              data-accessory-steps={product.accessorySteps.join(",")}
            >
              <div className="partner-form__row">
                <code className="partner-row__code">{product.code}</code>
                <span>{product.name}</span>
                <span>{PRODUCT_GROUP_LABEL[product.productGroup]}</span>
                <span data-testid="product-lanes">
                  {TERM.lanes}: {product.lanes ?? "—"}
                </span>
                <span data-testid="product-accessory-steps">
                  {TERM.accessory_steps}:{" "}
                  {product.accessorySteps.length === 0
                    ? "—"
                    : product.accessorySteps
                        .map((step) => ACCESSORY_STEP_LABEL[step])
                        .join(", ")}
                </span>
              </div>
              {canEditProduct ? (
                <ProductForm
                  key={`${product.id}:${JSON.stringify(product)}`}
                  scope="edit-product"
                  intent="update_product"
                  product={product}
                />
              ) : null}
              <div className="bom" data-testid="bom-panel">
                <h3 className="bom__title">{TERM.bom}</h3>
                <BomVersionList product={product} />
                {canEditProduct ? (
                  <BomEditor
                    key={`${product.id}:${product.bom[0]?.version ?? 0}`}
                    product={product}
                    materials={data.materials}
                  />
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </section>
      ) : null}

      {tab === "print-tool" ? (
      <section data-testid="print-tool-section">
        <div className="sheet-create">
          <PrintToolForm
            scope="create-print-tool"
            intent="create_print_tool"
            tool={null}
            customers={printToolCustomers(data.partners, null)}
          />
        </div>
        <div className="sheet" data-testid="print-tool-list">
          <div className="sheet__grid sheet__head">
            <span>Mã</span>
            <span>{LABEL.customer}</span>
            <span>{TERM.print_tool_quantity}</span>
            <span>{TERM.print_tool_unit_price}</span>
            <span>{TERM.print_tool_location}</span>
            <span>Tiền trục</span>
            <span />
          </div>
          {data.printTools.length === 0 ? (
            <p className="sheet__empty">Không có dữ liệu phù hợp</p>
          ) : (
            data.printTools.map((tool) => (
              <PrintToolLine
                key={`${tool.id}:${tool.partnerId}:${tool.quantity}:${tool.unitPrice}:${tool.location}`}
                tool={tool}
                customers={printToolCustomers(data.partners, tool.partnerId)}
              />
            ))
          )}
        </div>
      </section>
      ) : null}

      {actionData?.history && actionData.history.length > 0 ? (
        <ul className="change-log" data-testid="change-log">
          {actionData.history.map((row, index) => (
            <li
              className="change-log__row"
              key={`${row.field}:${row.at}:${index}`}
              data-testid="change-log-row"
            >
              <span>{row.actorName ?? row.actorId}</span>
              <code className="code">{row.field}</code>
              <span>{row.before ?? "—"}</span>
              <span>→</span>
              <span>{row.after ?? "—"}</span>
            </li>
          ))}
        </ul>
      ) : null}
      </div>

      <Drawer
        isOpen={drawerState !== null}
        title={
          drawerState?.mode === "create"
            ? "Thêm đối tác"
            : drawerState?.partner.name ?? ""
        }
        onClose={() => setDrawerState(null)}
      >
        {drawerState?.mode === "create" ? (
          <PartnerForm
            scope="create-partner"
            intent="create_partner"
            partner={null}
            salespeople={data.salespeople}
            onCancel={() => setDrawerState(null)}
          />
        ) : drawerState?.mode === "edit" ? (
          <PartnerForm
            scope="edit-partner"
            intent="update_partner"
            partner={drawerState.partner}
            salespeople={data.salespeople}
            onCancel={() => setDrawerState({ mode: "view", partner: drawerState.partner })}
          />
        ) : drawerState?.mode === "view" ? (
          <PartnerViewDrawer
            partner={drawerState.partner}
            salespeople={data.salespeople}
            canEdit={canEditPartner}
            canDeactivate={canDeactivatePartner}
            onClose={() => setDrawerState(null)}
            onEdit={() => setDrawerState({ mode: "edit", partner: drawerState.partner })}
          />
        ) : null}
      </Drawer>
    </main>
  );
}
