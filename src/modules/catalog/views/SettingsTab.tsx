import { useState } from "react";
import { useRevalidator } from "react-router";

import { apiFetch } from "../../platform/public.ts";

export type VatPeriodRow = { effectiveFrom: string; rate: number };

function today() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function SettingsTab({
  vatRate,
  periods,
  canEdit,
}: {
  vatRate: number;
  periods: readonly VatPeriodRow[];
  canEdit: boolean;
}) {
  const [rate, setRate] = useState(String(vatRate));
  const [from, setFrom] = useState(today());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const revalidator = useRevalidator();
  const parsedRate = Number(rate);
  const validRate = Number.isInteger(parsedRate) && parsedRate >= 0 && parsedRate <= 100;
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(from);

  async function save() {
    if (!validRate || !validDate || saving) return;
    setSaving(true);
    setError(null);
    setSaved(null);
    const response = await apiFetch("/api/settings", {
      method: "PATCH",
      json: { vatRate: parsedRate, effectiveFrom: from },
    });
    setSaving(false);
    if (!response.ok) {
      setError("Không lưu được. Kiểm tra lại quyền, mức VAT hoặc ngày.");
      return;
    }
    setSaved(`Đã lưu: ${parsedRate}% từ ngày ${from}`);
    revalidator.revalidate();
  }

  return (
    <div className="settings-panel" data-testid="catalog-settings">
      <p className="settings-panel__hint">
        Mức VAT đang áp dụng hôm nay: <strong>{vatRate}%</strong>. Đổi mức VAT có hiệu lực từ một ngày;
        chứng từ trước ngày đó giữ mức cũ.
      </p>

      <table className="settings-panel__table">
        <thead>
          <tr>
            <th>Áp dụng từ ngày</th>
            <th>Mức VAT</th>
          </tr>
        </thead>
        <tbody>
          {periods.map((period) => (
            <tr key={period.effectiveFrom}>
              <td>{period.effectiveFrom}</td>
              <td>{period.rate}%</td>
            </tr>
          ))}
        </tbody>
      </table>

      <label className="settings-panel__field">
        <span>Mức VAT mới (%)</span>
        <input
          type="number"
          min={0}
          max={100}
          step={1}
          value={rate}
          disabled={!canEdit || saving}
          onChange={(event) => setRate(event.target.value)}
          data-testid="settings-vat-rate"
        />
      </label>

      <label className="settings-panel__field">
        <span>Áp dụng từ ngày</span>
        <input
          type="date"
          value={from}
          disabled={!canEdit || saving}
          onChange={(event) => setFrom(event.target.value)}
          data-testid="settings-vat-from"
        />
      </label>

      {error === null ? null : <p className="settings-panel__error">{error}</p>}
      {saved === null ? null : <p className="settings-panel__saved">{saved}</p>}

      <button
        type="button"
        className="button button--primary"
        disabled={!canEdit || !validRate || !validDate || saving}
        onClick={save}
      >
        {saving ? "Đang lưu" : "Lưu"}
      </button>
    </div>
  );
}
