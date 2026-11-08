import { Form, Link, NavLink, Outlet, redirect, useLoaderData } from "react-router";

import { maybe, obj, readJson } from "../../platform/public.ts";

import { ScreenIcon, SignOutIcon } from "./icons.tsx";
import { LABEL, SCREEN_LABEL } from "./labels.ts";
import { SCREEN_PATH } from "./screens.ts";
import "./screens.css";

import { decodeMe, type Me } from "./me.ts";

export type { Me } from "./me.ts";

const decodeDevSession = obj<{ me?: Me }>({ me: maybe(decodeMe) });

export async function shellLoader() {
  let response = await fetch("/api/access/me", { credentials: "include" });
  if (response.status === 401) {
    const opened = await fetch("/api/dev/session", { method: "POST", credentials: "include" });
    if (opened.ok) {
      const body = await readJson(opened, decodeDevSession);
      if (body.me !== undefined) return body.me;
      response = await fetch("/api/access/me", { credentials: "include" });
    }
  }
  if (response.status === 401) throw redirect("/sign-in");
  if (response.status === 409) throw redirect("/change-password");
  if (!response.ok) throw new Response(null, { status: response.status });
  return readJson(response, decodeMe);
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

export default function ShellLayout() {
  const me = useLoaderData<typeof shellLoader>();
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar__top">
          <Link className="sidebar__brand" to="/">
            <img className="sidebar__mark" src="/brand/logo-vanphat-mark.svg" alt="" aria-hidden />
            <span className="sidebar__wordmark">Vạn Phát</span>
          </Link>
          <nav className="nav">
            {me.screens.map((screen) => {
              const path = SCREEN_PATH[screen];
              return path === undefined ? (
                <span key={screen} className="nav__item nav__item--off" data-screen={screen} aria-disabled="true">
                  <span className="nav__icon">
                    <ScreenIcon screen={screen} />
                  </span>
                  <span className="nav__label">{SCREEN_LABEL[screen]}</span>
                </span>
              ) : (
                <NavLink
                  key={screen}
                  to={path}
                  className={({ isActive }) => (isActive ? "nav__item nav__item--active" : "nav__item")}
                  data-screen={screen}
                >
                  <span className="nav__icon">
                    <ScreenIcon screen={screen} />
                  </span>
                  <span className="nav__label">{SCREEN_LABEL[screen]}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>
        <div className="sidebar__footer">
          <span className="sidebar__name" title={me.employee.short_name}>
            {me.employee.short_name}
          </span>
          <Form method="post" action="/">
            <button
              className="sidebar__sign-out"
              type="submit"
              aria-label={LABEL.sign_out}
              title={LABEL.sign_out}
            >
              <SignOutIcon />
            </button>
          </Form>
        </div>
      </aside>
      <main className="shell__main">
        <Outlet context={me} />
      </main>
    </div>
  );
}
