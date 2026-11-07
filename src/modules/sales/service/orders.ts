import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import { listSalespeople } from "../../access/public.ts";
import { allocateCode, type Env } from "../../platform/public.ts";
import { salesOrder, salesOrderLine, salesQuantityLock } from "../schema.ts";
import {
  confirmGate,
  parseOrderType,
  parseQuantity,
  parseRoute,
  parseUnitPrice,
  SalesError,
  type OrderType,
  type ProductGroup,
  type PrintType,
  type Route,
  type SalesErrorCode,
} from "../model/order.ts";
import {
  listCustomers,
  readCustomer,
  readProducts,
  type CatalogProduct,
} from "./catalog-read.ts";
import {
  buildOrderView,
  type StoredLine,
  type StoredOrder,
} from "./order-view.ts";
import type { OrderView } from "../model/order.ts";
import {
  allowed,
  forbidden,
  json,
  mayOpen,
  readJson,
  sessionFor,
  unauthorized,
} from "./session.ts";

const DRAFT_ACTION = "create_or_edit_draft" as const;

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { salesOrder, salesOrderLine, salesQuantityLock } });
}

export function fail(error: SalesError): Response {
  if (error.code === "product_not_found" || error.code === "order_not_found") {
    return json({ error: error.code }, 404);
  }
  if (
    error.code === "reprint_lock_unresolved" ||
    error.code === "live_children" ||
    error.code === "quantity_lock_exists"
  ) {
    return json({ error: error.code }, 409);
  }
  return json({ error: error.code }, 400);
}

function failCode(code: SalesErrorCode): Response {
  return fail(new SalesError(code, code));
}

function asOrder(row: typeof salesOrder.$inferSelect): StoredOrder {
  return {
    id: row.id,
    code: row.code,
    customerId: row.customerId,
    brand: row.brand,
    paymentMode: row.paymentMode === "postpaid" ? "postpaid" : "prepaid",
    vatRate: row.vatRate,
    orderType: row.orderType as OrderType | null,
    designFileKey: row.designFileKey,
    state: row.state as StoredOrder["state"],
    createdAt: row.createdAt,
    sentAt: row.sentAt,
    firstSentAt: row.firstSentAt,
    purchaseNoted: row.purchaseNoted ?? false,
    cylinderQuantity: row.cylinderQuantity,
    cylinderUnitPrice: row.cylinderUnitPrice,
    plateFee: row.plateFee,
    updatedAt: row.updatedAt,
  };
}

function asLine(row: typeof salesOrderLine.$inferSelect): StoredLine {
  return {
    id: row.id,
    orderId: row.orderId,
    productId: row.productId,
    productName: row.productName,
    productGroup: row.productGroup as ProductGroup,
    printType: row.printType as PrintType,
    route: row.route as Route | null,
    quantity: row.quantity,
    unitPrice: row.unitPrice,
    deliveryDate: row.deliveryDate,
    specJson: row.specJson,
    bomVersion: row.bomVersion,
  };
}

export async function loadBundle(env: Env, orderId: string) {
  const db = dbFor(env);
  const found = await db.select().from(salesOrder).where(eq(salesOrder.id, orderId)).get();
  if (!found) return null;
  const order = asOrder(found);
  const lineRows = await db.select().from(salesOrderLine).where(eq(salesOrderLine.orderId, orderId)).all();
  const lines = lineRows.map(asLine);
  const lockRows = await db.select().from(salesQuantityLock).all();
  const locks = new Map<string, number>();
  for (const row of lockRows) {
    if (lines.some((line) => line.id === row.lineId)) locks.set(row.lineId, row.quantity);
  }
  return { order, lines, locks };
}

export async function viewOf(
  env: Env,
  bundle: { order: StoredOrder; lines: StoredLine[]; locks: Map<string, number> },
): Promise<OrderView> {
  const customers = await listCustomers(env);
  const customer = customers.find((entry) => entry.id === bundle.order.customerId);
  const people = await listSalespeople(env);
  const salesperson = people.find((person) => person.id === customer?.salespersonId)?.name ?? null;
  const products = await readProducts(env, bundle.lines.map((line) => line.productId));
  const codes = new Map<string, string>();
  for (const [id, product] of products) codes.set(id, product.code);
  return buildOrderView(
    bundle.order,
    {
      id: bundle.order.customerId,
      code: customer?.code ?? "",
      name: customer?.name ?? "",
    },
    salesperson,
    bundle.lines,
    bundle.locks,
    codes,
  );
}

export function ownOrder(
  role: string,
  employeeId: string,
  salespersonId: string | null,
): boolean {
  if (role !== "sales") return true;
  return salespersonId !== null && salespersonId === employeeId;
}

type ParsedLine = {
  product: CatalogProduct;
  quantity: number;
  unitPrice: number | null;
  route: Route | null;
  deliveryDate: string | null;
};

function parseDeliveryDate(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || value.trim() === "") return null;
  return value.trim();
}

function parseToolAmount(value: unknown): number {
  if (value === null || value === undefined || value === "") return 0;
  const amount = typeof value === "string" ? Number(value) : (value as number);
  if (!Number.isInteger(amount) || amount < 0) {
    throw new SalesError("invalid_tool_charge", "a tool amount is a whole number at zero or above");
  }
  return amount;
}

function parseLineInput(
  raw: unknown,
  products: Map<string, CatalogProduct>,
  role: string,
): ParsedLine {
  if (raw === null || typeof raw !== "object") {
    throw new SalesError("invalid_quantity", "a line names a product and a quantity");
  }
  const body = raw as Record<string, unknown>;
  const productId = typeof body.productId === "string" ? body.productId : "";
  const product = products.get(productId);
  if (!product) throw new SalesError("product_not_found", `${productId} names no stored product`);
  if (!product.active) {
    throw new SalesError("product_not_saleable", `${product.code} left the active list`);
  }
  const quantity = parseQuantity(body.quantity);
  const unitPrice = parseUnitPrice(body.unitPrice ?? null);
  if (
    role === "sales" &&
    product.productGroup === "tui_ngcs" &&
    product.sellingPrice !== null &&
    unitPrice !== null &&
    unitPrice < product.sellingPrice
  ) {
    throw new SalesError(
      "invalid_unit_price",
      "sales cannot price a tui_ngcs line below its catalog selling price",
    );
  }
  const price = unitPrice ?? product.sellingPrice;
  const route = product.productGroup === "laminated_pouch" ? parseRoute(body.route ?? null) : null;
  return { product, quantity, unitPrice: price, route, deliveryDate: parseDeliveryDate(body.deliveryDate) };
}

type CreateInput = {
  customer: NonNullable<Awaited<ReturnType<typeof readCustomer>>>;
  parsed: ParsedLine[];
  brand: string | null;
  orderType: OrderType | null;
  designFileKey: string | null;
  tool: { cylinderQuantity: number; cylinderUnitPrice: number; plateFee: number };
  state: "draft" | "sale";
};

function textOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

async function parseCreateInput(
  env: Env,
  session: { role: string; employeeId: string },
  raw: Record<string, unknown>,
): Promise<CreateInput> {
  if (typeof raw.customerId !== "string") {
    throw new SalesError("invalid_customer", "an order names its customer");
  }
  const customer = await readCustomer(env, raw.customerId);
  if (!customer || !customer.active) {
    throw new SalesError("invalid_customer", `${String(raw.customerId)} is no active customer`);
  }
  if (!ownOrder(session.role, session.employeeId, customer.salespersonId)) {
    throw new SalesError("invalid_customer", "that customer belongs to another book");
  }
  const rawLines = Array.isArray(raw.lines) ? raw.lines : [];
  if (rawLines.length === 0) throw new SalesError("empty_order", "an order carries at least one line");
  const ids = [...new Set(rawLines.map((line) => (line as Record<string, unknown>).productId as string))];
  const products = await readProducts(env, ids);
  const parsed = rawLines.map((line) => parseLineInput(line, products, session.role));
  const brand = textOrNull(raw.brand);
  const orderType = parseOrderType(raw.orderType ?? null);
  const designFileKey = textOrNull(raw.designFileKey);
  const tool = {
    cylinderQuantity: parseToolAmount(raw.cylinderQuantity),
    cylinderUnitPrice: parseToolAmount(raw.cylinderUnitPrice),
    plateFee: parseToolAmount(raw.plateFee),
  };
  let state: "draft" | "sale" = "draft";
  if (parsed.every((line) => line.unitPrice !== null)) {
    const gate = confirmGate(
      parsed.map((line) => ({
        productGroup: line.product.productGroup,
        printType: line.product.printType,
        route: line.route,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        productId: line.product.id,
      })),
      {
        brand,
        designFileKey,
        orderType,
        lockFileKey: null,
        products: new Map(
          parsed.map((line) => [
            line.product.id,
            {
              hasBom: line.product.bomVersion !== null,
              hasPrice: line.product.sellingPrice !== null,
              active: line.product.active,
            },
          ]),
        ),
      },
    );
    if (gate) throw new SalesError(gate, gate);
    state = "sale";
  }
  return { customer, parsed, brand, orderType, designFileKey, tool, state };
}

async function persistOrder(env: Env, input: CreateInput): Promise<string> {
  const id = crypto.randomUUID();
  const allocated = await allocateCode(env, {
    request: { kind: "document", prefix: "DH" },
    requestId: `sales-order:${id}`,
  });
  const now = new Date();
  const db = dbFor(env);
  await db.insert(salesOrder).values({
    id,
    code: allocated.code,
    customerId: input.customer.id,
    brand: input.brand,
    paymentMode: input.customer.paymentMode,
    vatRate: 8,
    orderType: input.orderType,
    designFileKey: input.designFileKey,
    state: input.state,
    purchaseNoted: false,
    cylinderQuantity: input.tool.cylinderQuantity,
    cylinderUnitPrice: input.tool.cylinderUnitPrice,
    plateFee: input.tool.plateFee,
    createdAt: now,
    updatedAt: now,
  });
  for (const line of input.parsed) {
    await db.insert(salesOrderLine).values({
      id: crypto.randomUUID(),
      orderId: id,
      productId: line.product.id,
      productName: line.product.name,
      productGroup: line.product.productGroup,
      printType: line.product.printType,
      route: line.route,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      deliveryDate: line.deliveryDate,
      specJson: line.product.specJson,
      bomVersion: line.product.bomVersion,
      createdAt: now,
      updatedAt: now,
    });
  }
  return id;
}

export async function listOrders(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  const db = dbFor(env);
  const rows = await db.select().from(salesOrder).orderBy(asc(salesOrder.code)).all();
  const customers = await listCustomers(env);
  const byCustomer = new Map(customers.map((entry) => [entry.id, entry]));
  const out: OrderView[] = [];
  for (const row of rows.reverse()) {
    const order = asOrder(row);
    const customer = byCustomer.get(order.customerId);
    if (!ownOrder(session.role, session.employeeId, customer?.salespersonId ?? null)) continue;
    const bundle = await loadBundle(env, order.id);
    if (!bundle) continue;
    out.push(await viewOf(env, bundle));
  }
  return json({ orders: out }, 200);
}

export async function getOrder(env: Env, request: Request, orderId: string): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  const bundle = await loadBundle(env, orderId);
  if (!bundle) return failCode("order_not_found");
  const customer = await readCustomer(env, bundle.order.customerId);
  if (!ownOrder(session.role, session.employeeId, customer?.salespersonId ?? null)) return forbidden();
  return json({ order: await viewOf(env, bundle) }, 200);
}

export async function createOrder(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!allowed(session, DRAFT_ACTION)) return forbidden();
  try {
    const raw = (await readJson(request)) as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") {
      throw new SalesError("invalid_customer", "an order names its customer");
    }
    let input: CreateInput;
    try {
      input = await parseCreateInput(env, session, raw);
    } catch (error) {
      if (error instanceof SalesError && error.code === "invalid_customer" && session.role === "sales") {
        const probe = await readCustomer(env, String(raw.customerId ?? ""));
        if (probe && probe.active && !ownOrder(session.role, session.employeeId, probe.salespersonId)) {
          return forbidden();
        }
      }
      throw error;
    }
    const id = await persistOrder(env, input);
    const bundle = await loadBundle(env, id);
    if (!bundle) return failCode("order_not_found");
    return json({ order: await viewOf(env, bundle) }, 201);
  } catch (error) {
    if (error instanceof SalesError) return fail(error);
    throw error;
  }
}
