import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vitest";

const migrationsDirectory = path.resolve(import.meta.dirname, "../../../../drizzle");

const NAME_MIGRATION = "0027_employee_name_full_name.sql";

function migrationFiles(): string[] {
  return readdirSync(migrationsDirectory)
    .filter((file) => file.endsWith(".sql"))
    .sort();
}

function applyMigrations(db: DatabaseSync, files: readonly string[]): void {
  for (const file of files) {
    const sql = readFileSync(path.join(migrationsDirectory, file), "utf8");
    for (const statement of sql.split("--> statement-breakpoint")) {
      const trimmed = statement.trim();
      if (trimmed !== "") db.exec(trimmed);
    }
  }
}

function openAtBeforeName(): { db: DatabaseSync; remaining: string[] } {
  const directory = mkdtempSync(path.join(os.tmpdir(), "v3-employee-name-"));
  const db = new DatabaseSync(path.join(directory, "name.sqlite"));
  const files = migrationFiles();
  const boundary = files.indexOf(NAME_MIGRATION);
  applyMigrations(db, files.slice(0, boundary));
  return { db, remaining: files.slice(boundary) };
}

describe("employee name migration", () => {
  it("names the employee short and the legal name whole, and labels the actor the same way", () => {
    const { db, remaining } = openAtBeforeName();
    db.exec(
      `insert into "user" (id, name, email, email_verified, created_at, updated_at) values ('user-1', 'Trần Văn Hùng', 'user-1@x.invalid', 0, 0, 0)`,
    );
    db.exec(
      `insert into employee (id, code, name, short_name, phone, role, user_id, status, created_at) values ('e1', 'NV-00001', 'Trần Văn Hùng', 'Hùng', '0901000001', 'warehouse', 'user-1', 'active', 0)`,
    );

    applyMigrations(db, remaining);

    const row = db.prepare("select name, full_name from employee where id = 'e1'").get() as {
      name: string;
      full_name: string | null;
    };
    expect(row).toEqual({ name: "Hùng", full_name: "Trần Văn Hùng" });
    const actor = db.prepare(`select name from "user" where id = 'user-1'`).get() as {
      name: string;
    };
    expect(actor.name).toBe("Hùng");
    const columns = (
      db.prepare("select name from pragma_table_info('employee')").all() as { name: string }[]
    ).map((column) => column.name);
    expect(columns).toContain("full_name");
    expect(columns).not.toContain("short_name");
  });
});
