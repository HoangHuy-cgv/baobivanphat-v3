import type { ReactNode } from "react";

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
