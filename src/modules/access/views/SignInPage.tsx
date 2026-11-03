import { Form, redirect, useActionData, type ActionFunctionArgs } from "react-router";

import { LABEL } from "./labels.ts";
import "./screens.css";

export type SignInActionData = { error: "wrong_credentials" | "account_locked" };

export async function signInAction({ request }: ActionFunctionArgs) {
  const form = await request.formData();
  const response = await fetch("/api/auth/sign-in/phone-number", {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      phoneNumber: String(form.get("phoneNumber") ?? ""),
      password: String(form.get("password") ?? ""),
    }),
  });
  if (response.ok) return redirect("/");
  const payload: { error?: string } = await response.json();
  const error = payload.error === "account_locked" ? "account_locked" : "wrong_credentials";
  return { error } satisfies SignInActionData;
}

export default function SignInPage() {
  const actionData = useActionData<typeof signInAction>();
  return (
    <main className="screen screen--sign-in">
      <h1>{LABEL.sign_in}</h1>
      <Form method="post" className="form">
        <label htmlFor="phoneNumber">{LABEL.phone_number}</label>
        <input
          id="phoneNumber"
          name="phoneNumber"
          type="tel"
          autoComplete="username"
          inputMode="numeric"
          required
        />
        <label htmlFor="password">{LABEL.password}</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
        <button type="submit">{LABEL.sign_in}</button>
      </Form>
      {actionData?.error ? <p className="alert">{LABEL[actionData.error]}</p> : null}
    </main>
  );
}
