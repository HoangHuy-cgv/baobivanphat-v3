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
    <main className="sign-in">
      <Form className="sign-in__card" method="post">
        <h1 className="sign-in__title">{LABEL.sign_in}</h1>
        <div className="sign-in__brand">
          <img className="sign-in__mark" src="/brand/logo-vanphat-mark.svg" alt="" aria-hidden />
          <span className="sign-in__wordmark">BAO BÌ VẠN PHÁT</span>
        </div>
        <label className="field" htmlFor="phoneNumber">
          <span className="field__label">{LABEL.phone_number}</span>
          <input
            className="field__input"
            id="phoneNumber"
            name="phoneNumber"
            type="tel"
            autoComplete="username"
            inputMode="numeric"
            required
          />
        </label>
        <label className="field" htmlFor="password">
          <span className="field__label">{LABEL.password}</span>
          <input
            className="field__input"
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        {actionData?.error ? (
          <span className="sign-in__error" role="alert">
            {LABEL[actionData.error]}
          </span>
        ) : null}
        <button className="button button--primary" type="submit">
          {LABEL.sign_in}
        </button>
      </Form>
    </main>
  );
}
