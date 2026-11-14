import { SCREEN_LABEL } from "./labels.ts";
import "./screens.css";

export default function MePage() {
  return (
    <main className="page">
      <h1 className="page__title">{SCREEN_LABEL.luong}</h1>
    </main>
  );
}
