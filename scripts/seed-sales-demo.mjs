// Dev-only demo seed: one draft and one confirmed no_print (orderType null)
// sale through the sales API. Skips when any DH order exists, so reruns
// change nothing. Targets the local dev server only; never production data.
const BASE = "http://localhost:5173";
const DIRECTOR_PHONE = "0901000003";
const DRAFT_CUSTOMER_CODE = "DT-00002";
const SALE_CUSTOMER_CODE = "DT-00001";
const DRAFT_PRODUCT_CODE = "SP-00001";
const SALE_PRODUCT_CODE = "SP-00025";

async function session(phone) {
  const response = await fetch(`${BASE}/api/dev/session`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ phone }),
  });
  if (!response.ok) throw new Error(`dev session for ${phone} answered ${response.status}`);
  return (response.headers.getSetCookie?.() ?? []).map((header) => header.split(";")[0]).join("; ");
}

async function call(cookie, method, pathname, body) {
  const response = await fetch(`${BASE}${pathname}`, {
    method,
    headers: {
      origin: BASE,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(cookie ? { cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await response.json().catch(() => ({}));
  return { status: response.status, json };
}

function must(response, name) {
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`${name} answered ${response.status}: ${JSON.stringify(response.json).slice(0, 200)}`);
  }
  return response.json;
}

const cookie = await session(DIRECTOR_PHONE);

const existing = must(await call(cookie, "GET", "/api/sales/orders"), "list orders");
if ((existing.orders ?? []).length > 0) {
  console.log(`seed-sales-demo: ${(existing.orders ?? []).length} order(s) present, skipping`);
  process.exit(0);
}

const partners = must(await call(cookie, "GET", "/api/catalog/partners"), "list partners").partners ?? [];
const products = must(await call(cookie, "GET", "/api/catalog/products"), "list products").products ?? [];
const byCode = (rows, code) => rows.find((row) => row.code === code);
const draftCustomer = byCode(partners, DRAFT_CUSTOMER_CODE);
const saleCustomer = byCode(partners, SALE_CUSTOMER_CODE);
const draftProduct = byCode(products, DRAFT_PRODUCT_CODE);
const saleProduct = byCode(products, SALE_PRODUCT_CODE);
if (!draftCustomer || !saleCustomer || !draftProduct || !saleProduct) {
  throw new Error("seed-sales-demo: a demo customer or product code is missing from the dev catalog");
}

const bom = must(await call(cookie, "GET", `/api/catalog/products/${saleProduct.id}/bom`), "read bom");
if ((bom.bom ?? []).length === 0) {
  const materials =
    must(await call(cookie, "GET", "/api/catalog/materials"), "list materials").materials ?? [];
  if (materials.length === 0) throw new Error("seed-sales-demo: the dev catalog holds no material");
  must(
    await call(cookie, "POST", `/api/catalog/products/${saleProduct.id}/bom`, {
      lines: [{ materialId: materials[0].id, quantity: "1" }],
    }),
    "add bom",
  );
  console.log(`seed-sales-demo: bom added to ${SALE_PRODUCT_CODE} from ${materials[0].code}`);
}

const draft = must(
  await call(cookie, "POST", "/api/sales/orders", {
    customerId: draftCustomer.id,
    brand: "Demo",
    lines: [{ productId: draftProduct.id, quantity: 1000 }],
  }),
  "create draft",
);
if (draft.order.state !== "draft") throw new Error(`seed-sales-demo: expected draft, got ${draft.order.state}`);

const sale = must(
  await call(cookie, "POST", "/api/sales/orders", {
    customerId: saleCustomer.id,
    brand: "Demo",
    designFileKey: "demo/no-print.png",
    lines: [{ productId: saleProduct.id, quantity: 10, unitPrice: saleProduct.sellingPrice }],
  }),
  "create sale",
);
if (sale.order.state !== "sale") throw new Error(`seed-sales-demo: expected sale, got ${sale.order.state}`);

console.log(`seed-sales-demo: draft ${draft.order.code} (${DRAFT_CUSTOMER_CODE})`);
console.log(`seed-sales-demo: sale ${sale.order.code} (${SALE_CUSTOMER_CODE}, no_print)`);
