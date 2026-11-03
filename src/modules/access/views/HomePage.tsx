import { Link, useOutletContext } from "react-router";

import { ScreenIcon } from "./icons.tsx";
import { SCREEN_LABEL } from "./labels.ts";
import type { Me } from "./ShellLayout.tsx";
import "./screens.css";

export default function HomePage() {
  const me = useOutletContext<Me>();
  return (
    <main className="page">
      <header className="page__header">
        <h1 className="page__title">{me.employee.short_name}</h1>
        <p className="page__role">{me.employee.roleLabel}</p>
      </header>
      <div className="cards">
        {me.screens.map((screen) =>
          screen === "inventory" ? (
            <Link key={screen} className="card card--link" to="/inventory" data-screen={screen}>
              <span className="card__icon">
                <ScreenIcon screen={screen} />
              </span>
              <span className="card__label">{SCREEN_LABEL[screen]}</span>
            </Link>
          ) : (
            <span key={screen} className="card card--off" data-screen={screen} aria-disabled="true">
              <span className="card__icon">
                <ScreenIcon screen={screen} />
              </span>
              <span className="card__label">{SCREEN_LABEL[screen]}</span>
            </span>
          ),
        )}
      </div>
    </main>
  );
}
