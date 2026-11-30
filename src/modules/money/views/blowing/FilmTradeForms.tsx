import { useState } from "react";

import { labelFor } from "../../../../labels/index.ts";
import { Drawer } from "../../../platform/public.ts";
import type { MoneyCommand } from "../commands.ts";
import type { MaterialOption, PartyOption } from "../types.ts";
import { moneyErrorLabel } from "../labels.ts";
import { AmountBox, ComposeShell, NoteInput, Picker } from "../compose/choices.tsx";

type FormProps = {
  materials: readonly MaterialOption[];
  parties: readonly PartyOption[];
  submitting: boolean;
  error: string | null;
  onClose: () => void;
};

function customerParties(parties: readonly PartyOption[]): readonly PartyOption[] {
  return parties.filter((party) => party.stands.includes("customer"));
}

function ErrorStrip({ error }: { error: string | null }) {
  return error === null ? null : (
    <p className="strip strip--danger" role="alert">
      {moneyErrorLabel(error)}
    </p>
  );
}

export function FilmPurchaseForm({ materials, parties, submitting, error, onClose }: FormProps) {
  const customers = customerParties(parties);
  const [partnerId, setPartnerId] = useState("");
  const [materialId, setMaterialId] = useState(materials[0]?.id ?? "");
  const [quantity, setQuantity] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [note, setNote] = useState("");
  const price = Number(unitPrice);
  const command: MoneyCommand | null =
    partnerId === "" || materialId === "" || quantity.trim() === "" || !Number.isInteger(price) || price <= 0
      ? null
      : {
          kind: "create-film-purchase",
          partnerId,
          materialId,
          quantity: quantity.trim(),
          unitPrice: price,
          note: note.trim() || null,
        };
  return (
    <Drawer isOpen title={labelFor("action", "record_film_purchase")} onClose={onClose}>
      <ComposeShell
        command={command}
        disabled={submitting}
        label={labelFor("action", "record_film_purchase")}
        onClose={onClose}
      >
        <ErrorStrip error={error} />
        <Picker
          label={labelFor("field", "film_seller")}
          testId="film-purchase-partner"
          value={partnerId}
          options={customers.map((party) => ({ id: party.id, label: `${party.code} · ${party.name}` }))}
          onChange={setPartnerId}
        />
        <Picker
          label={labelFor("entity", "material")}
          testId="film-purchase-material"
          value={materialId}
          options={materials.map((material) => ({ id: material.id, label: `${material.code} · ${material.name}` }))}
          onChange={setMaterialId}
        />
        <input
          className="field__input"
          inputMode="decimal"
          aria-label={labelFor("field", "quantity")}
          data-testid="film-purchase-quantity"
          placeholder="0"
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
        />
        <AmountBox
          label={labelFor("field", "unit_price")}
          value={unitPrice}
          onChange={setUnitPrice}
          testId="film-purchase-price"
        />
        <NoteInput value={note} onChange={setNote} testId="film-purchase-note" />
      </ComposeShell>
    </Drawer>
  );
}

export function TueNhiSaleForm({ materials, parties, submitting, error, onClose }: FormProps) {
  const customers = customerParties(parties);
  const [partnerId, setPartnerId] = useState("");
  const [materialId, setMaterialId] = useState(materials[0]?.id ?? "");
  const [quantity, setQuantity] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [note, setNote] = useState("");
  const price = Number(unitPrice);
  const command: MoneyCommand | null =
    partnerId === "" || materialId === "" || quantity.trim() === "" || !Number.isInteger(price) || price <= 0
      ? null
      : {
          kind: "create-tue-nhi-film-sale",
          partnerId,
          materialId,
          quantity: quantity.trim(),
          unitPrice: price,
          note: note.trim() || null,
        };
  return (
    <Drawer isOpen title={labelFor("action", "record_tue_nhi_film_sale")} onClose={onClose}>
      <ComposeShell
        command={command}
        disabled={submitting}
        label={labelFor("action", "record_tue_nhi_film_sale")}
        onClose={onClose}
      >
        <ErrorStrip error={error} />
        <Picker
          label={labelFor("entity", "customer")}
          testId="tue-nhi-sale-partner"
          value={partnerId}
          options={customers.map((party) => ({ id: party.id, label: `${party.code} · ${party.name}` }))}
          onChange={setPartnerId}
        />
        <Picker
          label={labelFor("entity", "material")}
          testId="tue-nhi-sale-material"
          value={materialId}
          options={materials.map((material) => ({ id: material.id, label: `${material.code} · ${material.name}` }))}
          onChange={setMaterialId}
        />
        <input
          className="field__input"
          inputMode="decimal"
          aria-label={labelFor("field", "quantity")}
          data-testid="tue-nhi-sale-quantity"
          placeholder="0"
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
        />
        <AmountBox
          label={labelFor("field", "unit_price")}
          value={unitPrice}
          onChange={setUnitPrice}
          testId="tue-nhi-sale-price"
        />
        <NoteInput value={note} onChange={setNote} testId="tue-nhi-sale-note" />
      </ComposeShell>
    </Drawer>
  );
}
