import { Link, useOutletContext } from "react-router";

import { ScreenIcon } from "./icons.tsx";
import { SCREEN_LABEL } from "./labels.ts";
import { SCREEN_PATH } from "./screens.ts";
import type { Me } from "./ShellLayout.tsx";

export default function HomePage() {
  const me = useOutletContext<Me>();
  return (
    <main className="page">
      <header className="page__header">
        <h1 className="page__title">{me.employee.name}</h1>
        <p className="page__role">{me.employee.roleLabel}</p>
      </header>
      <div className="cards">
        {me.screens.map((screen) => {
          const path = SCREEN_PATH[screen];
          return path === undefined ? (
            <span key={screen} className="card card--off" data-screen={screen} aria-disabled="true">
              <span className="card__icon">
                <ScreenIcon screen={screen} />
              </span>
              <span className="card__label">{SCREEN_LABEL[screen]}</span>
            </span>
          ) : (
            <Link key={screen} className="card card--link" to={path} data-screen={screen}>
              <span className="card__icon">
                <ScreenIcon screen={screen} />
              </span>
              <span className="card__label">{SCREEN_LABEL[screen]}</span>
            </Link>
          );
        })}
      </div>
    </main>
  );
}

// probe-a: ui trigger comment, no behavior change
