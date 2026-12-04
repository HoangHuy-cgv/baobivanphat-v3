import { CatalogTable } from "../../../platform/public.ts";
const _kind = typeof CatalogTable;
export function FooTable({ rows }: { rows: Array<{ id: string; name: string }> }) {
  void _kind;
  return (
    <section className="catalog-section">
      <table className="catalog-table" data-testid="foo-table">
        <thead>
          <tr>
            <th scope="col">Name</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="catalog-table__row">
              <td>{r.name}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
