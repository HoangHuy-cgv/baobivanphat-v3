import { useState } from "react";
import { useRevalidator } from "react-router";

import { apiFetch } from "../../platform/public.ts";

export function SettingsTab({ vatRate, canEdit }: { vatRate: number; canEdit: boolean }) {
  const [value, setValue] = useState(String(vatRate));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const revalidator = useRevalidator();
  const parsed = Number(value);
  const valid = Number.isInteger(parsed) && parsed >= 0 && parsed <= 100;

  async function save() {
    if (!valid || saving) return;
    setSaving(true);
    setError(null);
    const response = await apiFetch("/api/settings", { method: "PATCH", json: { vatRate: parsed } });
    setSaving(false);
    if (!response.ok) {
      setError("Không lưu được. Kiểm tra lại quyền hoặc số VAT.");
      return;
    }
    revalidator.revalidate();
  }

  return (
    <div className="settings-panel" data-testid="catalog-settings">
      <label className="settings-panel__field">
        <span>VAT mặc định (%)</span>
        <input
          type="number"
          min={0}
          max={100}
          step={1}
          value={value}
          disabled={!canEdit || saving}
          onChange={(event) => setValue(event.target.value)}
          data-testid="settings-vat-rate"
        />
      </label>
      <p className="settings-panel__hint">
        Áp dụng cho mọi đơn hàng mới và mọi màn hình tính tiền. Đơn đã chốt giữ mức đã chốt.
      </p>
      {error === null ? null : <p className="settings-panel__error">{error}</p>}
      <button type="button" className="button button--primary" disabled={!canEdit || !valid || saving} onClick={save}>
        {saving ? "Đang lưu" : "Lưu"}
      </button>
    </div>
  );
}
