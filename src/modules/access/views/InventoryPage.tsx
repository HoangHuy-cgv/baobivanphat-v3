import { Form, redirect, useActionData } from "react-router";

import type { ActionCode } from "../model/permissions.ts";
import { LABEL, SCREEN_LABEL } from "./labels.ts";
import "./screens.css";

const CHECKED_ACTION: ActionCode = "post_receipt";

export type InventoryActionData = { status: number };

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
  const actionData = useActionData<typeof inventoryAction>();
  return (
    <main className="screen">
      <h1>{SCREEN_LABEL.inventory}</h1>
      <p className="code">
        <code>{CHECKED_ACTION}</code>
      </p>
      <Form method="post">
        <button type="submit" className="code">
          {CHECKED_ACTION}
        </button>
      </Form>
      {actionData === undefined ? null : actionData.status === 200 ? (
        <p className="result" role="status">
          <code>ok</code>
        </p>
      ) : actionData.status === 403 ? (
        <p className="result" role="status">
          {LABEL.no_permission} <code>{actionData.status}</code>
        </p>
      ) : (
        <p className="result" role="status">
          <code>{actionData.status}</code>
        </p>
      )}
    </main>
  );
}
