import { DatabaseSync } from "node:sqlite";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { freshDatabase } from "../../../testing/db.ts";
import type { Role } from "../../access/public.ts";
import type { Actor, Env } from "../../platform/public.ts";

const holders = vi.hoisted(() => ({
  session: null as {
    actor: Actor;
    role: Role;
    employeeId: string;
  } | null,
}));

vi.mock("../../access/public.ts", async () => {
  const actual = await vi.importActual<typeof import("../../access/public.ts")>(
    "../../access/public.ts",
  );
  return { ...actual, resolveEmployeeSession: async () => holders.session };
});

import { inventoryScreen } from "./screen.ts";

const NOW = Math.floor(Date.now() / 1000);

function signIn(role: Role): void {
  holders.session = {
    actor: { userId: `user-${role}`, phone: null, name: role },
    role,
    employeeId: `employee-${role}`,
  };
}

type ScreenRow = { id: string; group: string; closingQuantity: number };

async function screen(
  query: string,
): Promise<{ status: number; rows: ScreenRow[]; scrapSales: unknown[] }> {
  const response = await inventoryScreen(
    env,
    new Request(`http://local/api/inventory/screen${query}`),
    "van_phat",
  );
  const body = (await response.json()) as {
    balance: { rows: ScreenRow[] };
    scrapSales: unknown[];
  };
  return {
    status: response.status,
    rows: body.balance.rows,
    scrapSales: body.scrapSales,
  };
}

let db: DatabaseSync;
let env: Env;

beforeEach(() => {
  ({ db, env } = freshDatabase("v3-inventory-screen-"));
  db.exec("pragma foreign_keys = on");
  db.exec(
    `insert into material (id, code, name, name_key, material_group, material_unit, status, created_at, updated_at) values ` +
      `('m-scrap', 'NVL-90001', 'Phe lieu mang', 'phe lieu mang', 'scrap', 'kg', 'active', 1, 1), ` +
      `('m-glue', 'NVL-90002', 'Keo dan', 'keo dan', 'chemical', 'kg', 'active', 1, 1)`,
  );
  db.exec(
    `insert into stock_ledger_entry (id, move, material_id, product_id, warehouse, unit, quantity_micros, reference_type, reference_id, reference_line_id, created_by, created_at) values ` +
      `('led-scrap', 'scrap_in', 'm-scrap', null, 'van_phat', 'kg', 42000000, 'receipt', 'receipt-0', null, 'employee-accountant', ${NOW}), ` +
      `('led-glue', 'receipt', 'm-glue', null, 'van_phat', 'kg', 5000000, 'receipt', 'receipt-1', null, 'employee-accountant', ${NOW})`,
  );
});

describe("inventory screen tabs", () => {
  it("resolves ?view=scrap to the scrap balance for a screen opener", async () => {
    signIn("accountant");
    const result = await screen("?view=scrap");
    expect(result.status).toBe(200);
    expect(result.rows.map((row) => row.id)).toEqual(["m-scrap"]);
    expect(result.rows[0]?.group).toBe("scrap");
    expect(result.rows[0]?.closingQuantity).toBe(42);
    expect(result.scrapSales).toEqual([]);
  });

  it("keeps the supplies balance on its own tab group", async () => {
    signIn("director");
    const result = await screen("?group=supplies");
    expect(result.status).toBe(200);
    expect(result.rows.map((row) => row.id)).toEqual(["m-glue"]);
    expect(result.rows[0]?.group).toBe("supplies");
  });
});
