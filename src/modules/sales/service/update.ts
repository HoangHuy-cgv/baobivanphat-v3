import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import type { Env } from "../../platform/public.ts";
import { salesOrder, salesOrderLine } from "../schema.ts";
import {
  lineLedger,
  parseQuantity,
  parseRoute,
  parseUnitPrice,
  SalesError,
  type Route,
} from "../model/order.ts";
import { readCustomer, readProducts, type CatalogProduct } from "../../catalog/public.ts";
import { fail, loadBundle, ownOrder, viewOf } from "./orders.ts";
import { recordFields } from "./order-view.ts";
import {
  allowed,
  forbidden,
  json,
  mayOpen,
  readJson,
  sessionFor,
  unauthorized,
  type SalesSession,
} from "./session.ts";

const SALE_ACTION = "update_items_on_confirmed_order" as const;
const DRAFT_ACTION = "create_or_edit_draft" as const;

type Bundle = NonNullable<Awaited<ReturnType<typeof loadBundle>>>;

type IncomingLine = {
  id: string | null;
  productId: string;
  quantity: number;
  unitPrice: number | null;
  route: Route | null;
  deliveryDate: string | null;
};

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { salesOrder, salesOrderLine } });
}

function textOf(value: unknown): string | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  return value.trim();
}

function parseIncoming(raw: unknown): IncomingLine {
  if (raw === null || typeof raw !== "object") {
    throw new SalesError("invalid_quantity", "a line names a product and a quantity");
  }
  const body = raw as Record<string, unknown>;
  return {
    id: typeof body.id === "string" ? body.id : null,
    productId: typeof body.productId === "string" ? body.productId : "",
    quantity: parseQuantity(body.quantity),
    unitPrice: parseUnitPrice(body.unitPrice ?? null),
    route: parseRoute(body.route ?? null),
    deliveryDate: textOf(body.deliveryDate),
  };
}

type LineContext = {
  db: ReturnType<typeof dbFor>;
  session: SalesSession;
  bundle: Bundle;
  reason: string | null;
  seen: Set<string>;
};

async function resolveIncoming(
  env: Env,
  line: IncomingLine,
  products: Map<string, CatalogProduct>,
  role: string,
) {
  const product = products.get(line.productId);
  if (!product) throw new SalesError("product_not_found", `${line.productId} names no stored product`);
  if (!product.active) throw new SalesError("product_not_saleable", `${product.code} left the active list`);
  if (
    role === "sales" &&
    product.productGroup === "tui_ngcs" &&
    product.sellingPrice !== null &&
    line.unitPrice !== null &&
    line.unitPrice < product.sellingPrice
  ) {
    throw new SalesError(
      "invalid_unit_price",
      "sales cannot price a tui_ngcs line below its catalog selling price",
    );
  }
  const price = line.unitPrice ?? product.sellingPrice;
  return { product, price, route: product.productGroup === "laminated_pouch" ? line.route : null };
}

async function addLine(
  env: Env,
  context: LineContext,
  line: IncomingLine,
  resolved: Awaited<ReturnType<typeof resolveIncoming>>,
): Promise<number> {
  const id = crypto.randomUUID();
  const now = new Date();
  await context.db.insert(salesOrderLine).values({
    id,
    orderId: context.bundle.order.id,
    productId: resolved.product.id,
    productName: resolved.product.name,
    productGroup: resolved.product.productGroup,
    printType: resolved.product.printType,
    route: resolved.route,
    quantity: line.quantity,
    unitPrice: resolved.price,
    deliveryDate: line.deliveryDate,
    specJson: JSON.stringify(resolved.product.spec),
    bomVersion: null,
    createdAt: now,
    updatedAt: now,
  });
  await recordFields(env, context.session.actor, "sales_order_line", id, [
    { field: "line", before: null, after: resolved.product.name },
  ], context.reason);
  return 1;
}

function lineEdits(
  stored: Bundle["lines"][number],
  line: IncomingLine,
  price: number | null,
  route: Route | null,
  productName: string,
  productId: string,
): { field: string; before: string | null; after: string | null }[] {
  const edits: { field: string; before: string | null; after: string | null }[] = [];
  if (stored.quantity !== line.quantity) {
    edits.push({ field: "quantity", before: String(stored.quantity), after: String(line.quantity) });
  }
  if (stored.unitPrice !== price) {
    edits.push({ field: "unit_price", before: stored.unitPrice === null ? null : String(stored.unitPrice), after: price === null ? null : String(price) });
  }
  if ((stored.deliveryDate ?? null) !== line.deliveryDate) {
    edits.push({ field: "delivery_date", before: stored.deliveryDate, after: line.deliveryDate });
  }
  if (stored.route !== route) {
    edits.push({ field: "route", before: stored.route, after: route });
  }
  if (stored.productId !== productId) {
    edits.push({ field: "product", before: stored.productName, after: productName });
  }
  return edits;
}

async function editLine(
  env: Env,
  context: LineContext,
  line: IncomingLine,
  resolved: Awaited<ReturnType<typeof resolveIncoming>>,
): Promise<number> {
  const stored = context.bundle.lines.find((entry) => entry.id === line.id);
  if (!stored) throw new SalesError("line_not_found", `${line.id} is no line of this order`);
  context.seen.add(stored.id);
  const edits = lineEdits(stored, line, resolved.price, resolved.route, resolved.product.name, resolved.product.id);
  if (edits.length === 0) return 0;
  await context.db
    .update(salesOrderLine)
    .set({
      productId: resolved.product.id,
      productName: resolved.product.name,
      productGroup: resolved.product.productGroup,
      printType: resolved.product.printType,
      route: resolved.route,
      quantity: line.quantity,
      unitPrice: resolved.price,
      deliveryDate: line.deliveryDate,
      specJson: JSON.stringify(resolved.product.spec),
      bomVersion: stored.productId === resolved.product.id ? stored.bomVersion : null,
      updatedAt: new Date(),
    })
    .where(eq(salesOrderLine.id, stored.id));
  await recordFields(env, context.session.actor, "sales_order_line", stored.id, edits, context.reason);
  return edits.length;
}

async function removeMissing(
  env: Env,
  context: LineContext,
  incoming: IncomingLine[],
): Promise<number> {
  let removed = 0;
  for (const stored of context.bundle.lines) {
    if (context.seen.has(stored.id) || incoming.some((line) => line.id === stored.id)) continue;
    const ledger = lineLedger(stored.quantity, { received: [], produced: [], delivered: [] });
    if (ledger.received > 0 || ledger.produced > 0 || ledger.delivered > 0) {
      throw new SalesError("line_locked_by_child", `${stored.productName} already moved`);
    }
    await context.db.delete(salesOrderLine).where(eq(salesOrderLine.id, stored.id));
    await recordFields(env, context.session.actor, "sales_order_line", stored.id, [
      { field: "line", before: stored.productName, after: null },
    ], context.reason);
    removed += 1;
  }
  return removed;
}

async function applyLineSet(
  env: Env,
  session: SalesSession,
  bundle: Bundle,
  incoming: IncomingLine[],
  reason: string | null,
): Promise<number> {
  const context: LineContext = { db: dbFor(env), session, bundle, reason, seen: new Set<string>() };
  const products = await readProducts(env, incoming.map((line) => line.productId));
  let changed = 0;
  for (const line of incoming) {
    const resolved = await resolveIncoming(env, line, products, session.role);
    changed += line.id === null ? await addLine(env, context, line, resolved) : await editLine(env, context, line, resolved);
  }
  return changed + (await removeMissing(env, context, incoming));
}

export async function updateOrder(env: Env, request: Request, orderId: string): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  try {
    const bundle = await loadBundle(env, orderId);
    if (!bundle) return fail(new SalesError("order_not_found", `${orderId} names no order`));
    const customer = await readCustomer(env, bundle.order.customerId);
    if (!ownOrder(session.role, session.employeeId, customer?.salespersonId ?? null)) return forbidden();
    if (bundle.order.state === "cancel") {
      return fail(new SalesError("invalid_order_state", "a cancelled order is never edited back to life"));
    }
    const raw = (await readJson(request)) as Record<string, unknown> | null;
    const body = raw !== null && typeof raw === "object" ? raw : {};
    if (bundle.order.state === "sale") return await editSale(env, session, bundle, body);
    return await editDraft(env, session, bundle, body);
  } catch (error) {
    if (error instanceof SalesError) return fail(error);
    throw error;
  }
}

async function editDraft(
  env: Env,
  session: SalesSession,
  bundle: Bundle,
  body: Record<string, unknown>,
): Promise<Response> {
  if (!allowed(session, DRAFT_ACTION)) return forbidden();
  const reason = textOf(body.reason);
  const edits: { field: string; before: string | null; after: string | null }[] = [];
  const patch: Partial<{ brand: string | null; customerId: string }> = {};
  if ("brand" in body) {
    const brand = textOf(body.brand);
    if (brand !== bundle.order.brand) {
      edits.push({ field: "brand", before: bundle.order.brand, after: brand });
      patch.brand = brand;
    }
  }
  if (typeof body.customerId === "string" && body.customerId !== bundle.order.customerId) {
    const next = await readCustomer(env, body.customerId);
    if (!next || !next.active) throw new SalesError("invalid_customer", `${body.customerId} is no active customer`);
    if (!ownOrder(session.role, session.employeeId, next.salespersonId)) return forbidden();
    edits.push({ field: "customer", before: bundle.order.customerId, after: next.id });
    patch.customerId = next.id;
  }
  if (Object.keys(patch).length > 0) {
    await dbFor(env)
      .update(salesOrder)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(salesOrder.id, bundle.order.id));
    await recordFields(env, session.actor, "sales_order", bundle.order.id, edits, reason);
  }
  let changed = edits.length;
  if (Array.isArray(body.lines)) {
    changed += await applyLineSet(env, session, bundle, body.lines.map(parseIncoming), reason);
  }
  const fresh = await loadBundle(env, bundle.order.id);
  if (!fresh) return fail(new SalesError("order_not_found", `${bundle.order.id} names no order`));
  return json({ order: await viewOf(env, fresh), changed }, 200);
}

async function editSale(
  env: Env,
  session: SalesSession,
  bundle: Bundle,
  body: Record<string, unknown>,
): Promise<Response> {
  if (!allowed(session, SALE_ACTION)) return forbidden();
  if (bundle.order.purchaseNoted) {
    throw new SalesError("line_locked_by_child", "order is locked after a child document");
  }
  const reason = textOf(body.reason);
  if (reason === null) throw new SalesError("missing_reason", "an edit of a confirmed order carries its reason");
  const edits: { field: string; before: string | null; after: string | null }[] = [];
  const patch: Partial<{ brand: string | null; customerId: string }> = {};
  if ("brand" in body) {
    const brand = textOf(body.brand);
    if (brand !== bundle.order.brand) {
      edits.push({ field: "brand", before: bundle.order.brand, after: brand });
      patch.brand = brand;
    }
  }
  if (typeof body.customerId === "string" && body.customerId !== bundle.order.customerId) {
    const next = await readCustomer(env, body.customerId);
    if (!next || !next.active) throw new SalesError("invalid_customer", `${body.customerId} is no active customer`);
    if (!ownOrder(session.role, session.employeeId, next.salespersonId)) return forbidden();
    edits.push({ field: "customer", before: bundle.order.customerId, after: next.id });
    patch.customerId = next.id;
  }
  if (Object.keys(patch).length > 0) {
    await dbFor(env)
      .update(salesOrder)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(salesOrder.id, bundle.order.id));
    await recordFields(env, session.actor, "sales_order", bundle.order.id, edits, reason);
  }
  let changed = edits.length;
  if (Array.isArray(body.lines)) {
    changed += await applyLineSet(env, session, bundle, body.lines.map(parseIncoming), reason);
  }
  const fresh = await loadBundle(env, bundle.order.id);
  if (!fresh) return fail(new SalesError("order_not_found", `${bundle.order.id} names no order`));
  return json({ order: await viewOf(env, fresh), changed }, 200);
}
