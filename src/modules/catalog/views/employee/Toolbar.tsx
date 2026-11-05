import { CatalogToolbar } from "../CatalogToolbar.tsx";

export function EmployeeToolbar({
  query,
  onQuery,
}: {
  query: string;
  onQuery: (query: string) => void;
}) {
  return (
    <CatalogToolbar
      searchLabel="Tìm kiếm nhân viên"
      placeholder="Tìm nhân viên, SĐT..."
      query={query}
      onQuery={onQuery}
    />
  );
}
