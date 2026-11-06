import { useState, type ReactNode } from "react";

import { SearchField } from "../../platform/public.ts";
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
      <SearchField
        testId="catalog-search"
        searchLabel={searchLabel}
        placeholder={placeholder}
        query={query}
        onQuery={onQuery}
      />
      {children}
    </div>
  );
}
