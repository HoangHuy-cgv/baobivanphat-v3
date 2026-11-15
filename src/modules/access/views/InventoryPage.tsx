import { useLoaderData } from "react-router";

import { SCREEN_LABEL } from "./labels.ts";
import ScreenRefusal from "./ScreenRefusal.tsx";
import { screenIsOpen } from "./screen-access.ts";
import "./screens.css";

export type InventoryData = { screen: "ok" } | { screen: "refused" };

export async function inventoryLoader(): Promise<InventoryData> {
  if (!(await screenIsOpen("inventory"))) return { screen: "refused" };
  return { screen: "ok" };
}

export default function InventoryPage() {
  const data = useLoaderData<typeof inventoryLoader>();

  if (data.screen === "refused") return <ScreenRefusal screen="inventory" />;

  return (
    <main className="page">
      <header className="page__header">
        <h1 className="page__title">{SCREEN_LABEL.inventory}</h1>
      </header>
    </main>
  );
}
