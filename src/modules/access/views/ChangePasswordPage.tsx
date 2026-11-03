import { Form, redirect, useActionData, type ActionFunctionArgs } from "react-router";

import { LABEL } from "./labels.ts";
import "./screens.css";

export type ChangePasswordActionData = {
  error: "password_mismatch" | "current_password_wrong" | "change_password_failed";
};

export async function changePasswordAction({ request }: ActionFunctionArgs) {
  const form = await request.formData();
  const currentPassword = String(form.get("currentPassword") ?? "");
  const newPassword = String(form.get("newPassword") ?? "");
  const confirmPassword = String(form.get("confirmPassword") ?? "");
  if (newPassword !== confirmPassword) {
    return { error: "password_mismatch" } satisfies ChangePasswordActionData;
  }
  const response = await fetch("/api/auth/change-password", {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ currentPassword, newPassword, revokeOtherSessions: false }),
  });
  if (response.status === 401) return redirect("/sign-in");
  if (response.ok) return redirect("/");
  if (response.status === 400) {
    const payload = (await response.json().catch(() => ({}))) as { code?: string };
    if (payload.code === "INVALID_PASSWORD") {
      return { error: "current_password_wrong" } satisfies ChangePasswordActionData;
    }
  }
  return { error: "change_password_failed" } satisfies ChangePasswordActionData;
}

export default function ChangePasswordPage() {
  const actionData = useActionData<typeof changePasswordAction>();
  return (
    <main className="sign-in">
      <Form className="sign-in__card" method="post">
        <h1 className="page__title">{LABEL.change_password}</h1>
        <p className="page__role">{LABEL.must_change_password}</p>
        <label className="field" htmlFor="currentPassword">
          <span className="field__label">{LABEL.current_password}</span>
          <input
            className="field__input"
            id="currentPassword"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        <label className="field" htmlFor="newPassword">
          <span className="field__label">{LABEL.new_password}</span>
          <input
            className="field__input"
            id="newPassword"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            required
          />
        </label>
        <label className="field" htmlFor="confirmPassword">
          <span className="field__label">{LABEL.confirm_password}</span>
          <input
            className="field__input"
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
          />
        </label>
        {actionData?.error ? (
          <span className="sign-in__error" role="alert">
            {LABEL[actionData.error]}
          </span>
        ) : null}
        <button className="button button--primary" type="submit">
          {LABEL.change_password}
        </button>
      </Form>
    </main>
  );
}
