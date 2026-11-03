import { Form, Link, redirect, useLoaderData } from "react-router";

import type { ActionCode } from "../model/permissions.ts";
import type { Role, ScreenCode } from "../model/roles.ts";
import { LABEL, SCREEN_LABEL } from "./labels.ts";
import "./screens.css";

export type Me = {
  employee: { code: string; name: string; role: Role; roleLabel: string };
  screens: ScreenCode[];
  actions: ActionCode[];
};

export async function homeLoader() {
  const response = await fetch("/api/access/me", { credentials: "include" });
  if (response.status === 401) throw redirect("/sign-in");
  if (!response.ok) throw new Response(null, { status: response.status });
  const me: Me = await response.json();
  return me;
}

export async function signOutAction() {
  await fetch("/api/auth/sign-out", {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  return redirect("/sign-in");
}

export default function HomePage() {
  const me = useLoaderData<typeof homeLoader>();
  return (
    <main className="screen">
      <header className="screen__header">
        <h1>{me.employee.name}</h1>
        <p className="screen__role">{me.employee.roleLabel}</p>
        <Form method="post">
          <button type="submit" className="link">
            {LABEL.sign_out}
          </button>
        </Form>
      </header>
      <ul className="screens">
        {me.screens.map((screen) => (
          <li key={screen}>{SCREEN_LABEL[screen]}</li>
        ))}
      </ul>
      {me.screens.includes("inventory") ? (
        <Link className="link" to="/inventory">
          {SCREEN_LABEL.inventory}
        </Link>
      ) : null}
    </main>
  );
}
