import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CatalogTable } from "./CatalogTable.tsx";

describe("CatalogTable", () => {
  it("renders scoped headers and the accessible table label", () => {
    const html = renderToStaticMarkup(
      <CatalogTable
        testId="probe-list"
        total={1}
        label="Danh sách đối tác"
        headers={[
          <th scope="col" key="name">
            Tên
          </th>,
        ]}
      >
        <tr>
          <td>Acme</td>
        </tr>
      </CatalogTable>,
    );
    expect(html).toContain('aria-label="Danh sách đối tác"');
    expect(html).toContain('<th scope="col">Tên</th>');
  });
});
