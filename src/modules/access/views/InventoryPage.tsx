import { Form, redirect, useActionData, useLoaderData } from "react-router";

import type { ActionCode } from "../model/permissions.ts";
import { LABEL, SCREEN_LABEL } from "./labels.ts";
import ScreenRefusal from "./ScreenRefusal.tsx";
import { screenIsOpen } from "./screen-access.ts";
import "./screens.css";

const CHECKED_ACTION: ActionCode = "post_receipt";

export type InventoryData = { screen: "ok" } | { screen: "refused" };

export type InventoryActionData = { status: number };

export async function inventoryLoader(): Promise<InventoryData> {
  if (!(await screenIsOpen("inventory"))) return { screen: "refused" };
  return { screen: "ok" };
}

export async function inventoryAction(): Promise<InventoryActionData | Response> {
  const response = await fetch("/api/access/check-action", {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: CHECKED_ACTION }),
  });
  if (response.status === 401) return redirect("/sign-in");
  return { status: response.status };
}

export default function InventoryPage() {
  const data = useLoaderData<typeof inventoryLoader>();
  const actionData = useActionData<typeof inventoryAction>();

  if (data.screen === "refused") return <ScreenRefusal screen="inventory" />;

  return (
    <main className="page">
      <header className="page__header">
        <h1 className="page__title">{SCREEN_LABEL.inventory}</h1>
      </header>
      <div className="card">
        <div className="action-row">
          <Form method="post">
            <button className="button button--primary button--code" type="submit">
              <code>{CHECKED_ACTION}</code>
            </button>
          </Form>
        </div>
        {actionData === undefined ? null : actionData.status === 200 ? (
          <p className="strip strip--success" role="status">
            <code className="code">ok</code>
          </p>
        ) : actionData.status === 403 ? (
          <p className="strip strip--danger" role="status">
            {LABEL.no_permission} <code className="code">{actionData.status}</code>
          </p>
        ) : (
          <p className="strip" role="status">
            <code className="code">{actionData.status}</code>
          </p>
        )}
      </div>
    </main>
  );
}
