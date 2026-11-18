import { useCallback, useState } from "react";
import { Form, Link, NavLink, Outlet, redirect, useLoaderData, useLocation } from "react-router";

import { apiFetch, maybe, obj, readJson } from "../../platform/public.ts";
import { labelFor } from "../../../labels/index.ts";
import type { ScreenCode } from "../model/roles.ts";

import { MenuIcon, ScreenIcon, SignOutIcon } from "./icons.tsx";
import { LABEL, SCREEN_LABEL } from "./labels.ts";
import { SCREEN_PATH } from "./screens.ts";

import { decodeMe, type Me } from "./me.ts";

export type { Me } from "./me.ts";

const decodeDevSession = obj<{ me?: Me }>({ me: maybe(decodeMe) });

export async function shellLoader() {
  let response = await apiFetch("/api/access/me");
  if (response.status === 401) {
    const opened = await apiFetch("/api/dev/session", { method: "POST" });
    if (opened.ok) {
      const body = await readJson(opened, decodeDevSession);
      if (body.me !== undefined) return body.me;
      response = await apiFetch("/api/access/me");
    }
  }
  if (response.status === 401) throw redirect("/sign-in");
  if (response.status === 409) throw redirect("/change-password");
  if (!response.ok) throw new Response(null, { status: response.status });
  return readJson(response, decodeMe);
}

export async function signOutAction() {
  await apiFetch("/api/auth/sign-out", {
    method: "POST",
    json: {},
  });
  return redirect("/sign-in");
}

function activeScreenLabel(pathname: string): string {
  if (pathname === "/me" || pathname.startsWith("/me/")) {
    return SCREEN_LABEL.me;
  }
  for (const [screen, path] of Object.entries(SCREEN_PATH) as [ScreenCode, string | undefined][]) {
    if (path !== undefined && (pathname === path || pathname.startsWith(`${path}/`))) {
      return SCREEN_LABEL[screen];
    }
  }
  return labelFor("accounting_unit", "van_phat");
}

export default function ShellLayout() {
  const me = useLoaderData<typeof shellLoader>();
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const screenTitle = activeScreenLabel(pathname);

  const openBackdrop = useCallback((node: HTMLDivElement | null) => {
    if (node === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) setMobileOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="shell">
      <header className="mobile-topbar">
        <div className="mobile-topbar__left">
          <button
            type="button"
            className="mobile-topbar__menu"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? labelFor("action", "close") : labelFor("accounting_unit", "van_phat")}
            onClick={() => setMobileOpen((open) => !open)}
          >
            <MenuIcon />
          </button>
          <img className="mobile-topbar__mark" src="/brand/logo-vanphat-mark.svg" alt="" aria-hidden />
          <span className="mobile-topbar__title">{screenTitle}</span>
        </div>
        <span className="mobile-topbar__user">{me.employee.name}</span>
      </header>
      {mobileOpen ? (
        <div
          ref={openBackdrop}
          className="mobile-nav-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      ) : null}
      <aside className={mobileOpen ? "sidebar sidebar--open" : "sidebar"}>
        <div className="sidebar__top">
          <Link className="sidebar__brand" to="/" onClick={() => setMobileOpen(false)}>
            <img className="sidebar__mark" src="/brand/logo-vanphat-mark.svg" alt="" aria-hidden />
            <span className="sidebar__wordmark">{labelFor("accounting_unit", "van_phat")}</span>
          </Link>
          <nav className="nav">
            {me.screens.map((screen) => {
              const path = SCREEN_PATH[screen];
              if (path === undefined) return null;
              return (
                <NavLink
                  key={screen}
                  to={path}
                  className={({ isActive }) => (isActive ? "nav__item nav__item--active" : "nav__item")}
                  data-screen={screen}
                  onClick={() => setMobileOpen(false)}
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
          <Link className="sidebar__name" to="/me" title={SCREEN_LABEL.me} onClick={() => setMobileOpen(false)}>
            {me.employee.name}
          </Link>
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
