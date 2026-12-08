import { Navigate, useOutletContext } from "react-router";

import { SCREEN_PATH } from "./screens.ts";
import type { Me } from "./ShellLayout.tsx";

export default function HomePage() {
  const me = useOutletContext<Me>();
  const targetScreen = me.screens.includes("sales")
    ? "sales"
    : me.screens.find((screen) => SCREEN_PATH[screen] !== undefined);
  const targetPath =
    targetScreen !== undefined ? SCREEN_PATH[targetScreen] : undefined;

  if (targetPath !== undefined) {
    return <Navigate to={targetPath} replace />;
  }

  return (
    <div className="page page--home">
      <header className="page__header">
        <h1 className="page__title sr-only" data-testid="home-title">
          Trang chủ
        </h1>
        <p className="page__role">
          Xin chào, {me.employee.name} · {me.employee.roleLabel}
        </p>
      </header>
    </div>
  );
}
