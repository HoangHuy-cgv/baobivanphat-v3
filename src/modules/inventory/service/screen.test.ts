import { DatabaseSync } from "node:sqlite";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { freshDatabase } from "../../../testing/db.ts";
import type { Role } from "../../access/public.ts";
import type { Actor, Env } from "../../platform/public.ts";

const holders = vi.hoisted(() => ({
  session: null as { actor: Actor; role: Role; employeeId: string } | null,
}));

vi.mock("../../access/public.ts", async () => {
  const actual = await vi.importActual<typeof import("../../access/public.ts")>(
    "../../access/public.ts",
  );
  return { ...actual, resolveEmployeeSession: async () => holders.session };
});

import { createScrapSale } from "./scrap-sales.ts";
import { inventoryScreen } from "./screen.ts";

const SCRAP = "scrap-kg-screen";
const FILM = "film-kg-screen";
const GLUE = "glue-screen";

function signIn(role: Role): void {
  holders.session = {
    actor: { userId: `user-${role}`, phone: null, name: role },
    role,
    employeeId: `employee-${role}`,
  };
}

function screenRequest(query = ""): Request {
  return new Request(`http://local/api/inventory/screen${query}`);
}

describe("inventory screen scrap view within screen access", () => {
  let db: DatabaseSync;
  let env: Env;

  beforeEach(() => {
    ({ db, env } = freshDatabase("v3-inventory-screen-"));
    db.exec("pragma foreign_keys = on");
    db.exec(
      `insert into material (id, code, name, name_key, material_group, material_unit, status, created_at, updated_at) values ` +
        `('${SCRAP}', 'NVL-00911', 'Phe lieu screen', 'phe lieu screen', 'scrap', 'kg', 'active', 1, 1), ` +
        `('${FILM}', 'NVL-00912', 'Mang screen', 'mang screen', 'film', 'kg', 'active', 1, 1), ` +
        `('${GLUE}', 'NVL-00913', 'Keo screen', 'keo screen', 'chemical', 'kg', 'active', 1, 1)`,
    );
    db.exec(
      `insert into stock_ledger_entry (id, move, material_id, product_id, warehouse, unit, quantity_micros, reference_type, reference_id, reference_line_id, created_by, created_at) values ` +
        `('ledger-scrap-vp', 'adjustment', '${SCRAP}', null, 'van_phat', 'kg', 100000000, 'adjustment', 'adj-scrap-1', null, 'employee-director', 1), ` +
        `('ledger-scrap-bm', 'adjustment', '${SCRAP}', null, 'blowing_machine', 'kg', 50000000, 'adjustment', 'adj-scrap-2', null, 'employee-director', 1), ` +
        `('ledger-film-vp', 'adjustment', '${FILM}', null, 'van_phat', 'kg', 80000000, 'adjustment', 'adj-1', null, 'employee-director', 1), ` +
        `('ledger-glue-vp', 'adjustment', '${GLUE}', null, 'van_phat', 'kg', 40000000, 'adjustment', 'adj-2', null, 'employee-director', 1)`,
    );
    signIn("accountant");
  });

  it("refuses the screen to roles denied /inventory access", async () => {
    for (const role of ["sales", "warehouse", "workshop_manager"] as const) {
      signIn(role);
      const response = await inventoryScreen(
        env,
        screenRequest("?view=scrap"),
        "van_phat",
      );
      expect(response.status).toBe(403);
    }
  });

  it("serves the scrap stock balance on ?view=scrap to a scrap seller", async () => {
    const response = await inventoryScreen(
      env,
      screenRequest("?view=scrap"),
      "van_phat",
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      balance: {
        rows: { id: string; warehouse: string; closingQuantity: number }[];
      };
      scrapSales: unknown[];
    };
    expect(Array.isArray(body.scrapSales)).toBe(true);
    expect(body.balance.rows.map((row) => row.id)).toEqual([SCRAP]);
    expect(body.balance.rows[0]?.closingQuantity).toBe(100);
  });

  it("resolves ?group=scrap without view to the same scrap screen", async () => {
    const response = await inventoryScreen(
      env,
      screenRequest("?group=scrap"),
      "van_phat",
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      balance: { rows: { id: string }[] };
      scrapSales: unknown[];
    };
    expect(body.balance.rows.map((row) => row.id)).toEqual([SCRAP]);
    expect(Array.isArray(body.scrapSales)).toBe(true);
  });

  it("keeps scrap sales in the screen payload only for scrap sellers", async () => {
    const response = await inventoryScreen(
      env,
      screenRequest("?view=scrap"),
      "van_phat",
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as { scrapSales: unknown[] };
    expect(Array.isArray(body.scrapSales)).toBe(true);
  });

  it("refuses scrap-sale creation for a role without scrap-sale permission", async () => {
    signIn("sales");
    const response = await createScrapSale(
      env,
      new Request("http://local/api/inventory/scrap-sales", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          materialId: SCRAP,
          warehouse: "van_phat",
          quantity: 10,
          amount: 50000,
          account: "cash",
        }),
      }),
    );
    expect(response.status).toBe(403);
  });

  it("serves only blowing scrap rows on the blowing scrap view", async () => {
    const response = await inventoryScreen(
      env,
      screenRequest("?view=scrap"),
      "blowing_machine",
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      balance: { rows: { id: string; warehouse: string }[] };
      scrapSales: unknown[];
    };
    expect(Array.isArray(body.scrapSales)).toBe(true);
    expect(body.balance.rows).toEqual([
      expect.objectContaining({ id: SCRAP, warehouse: "blowing_machine" }),
    ]);
  });
});
