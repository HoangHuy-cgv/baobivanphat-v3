import { useState, type ReactNode } from "react";

import { createSucceeded, type CatalogActionData } from "./catalog-action.ts";

export function useCreateDrawer(actionData: CatalogActionData | undefined) {
  const [createOpenedOn, setCreateOpenedOn] = useState<CatalogActionData | undefined>(undefined);
  const [creating, setCreating] = useState(false);
  return {
    open: creating && !createSucceeded(createOpenedOn, actionData),
    openCreate: () => {
      setCreateOpenedOn(actionData);
      setCreating(true);
    },
    closeCreate: () => setCreating(false),
  };
}

export function CatalogToolbar({
  searchLabel,
  placeholder,
  query,
  onQuery,
  children,
}: {
  searchLabel: string;
  placeholder: string;
  query: string;
  onQuery: (query: string) => void;
  children?: ReactNode;
}) {
  return (
    <div className="catalog-toolbar__actions">
      <div className="catalog-search">
        <input
          type="search"
          className="field__input catalog-search__input"
          data-testid="catalog-search"
          placeholder={placeholder}
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          aria-label={searchLabel}
        />
      </div>
      {children}
    </div>
  );
}
