import { useState } from "react";

import type { PartnerRow } from "../../model/partner.ts";
import { Drawer } from "../Drawer.tsx";
import { CatalogPagination } from "../Pagination.tsx";
import { useTablePage } from "../table-page.ts";
import { PartnerViewDrawer } from "./Drawers.tsx";
import { PartnerForm } from "./Form.tsx";
import { filterPartners } from "./list.ts";
import { PartnerTable } from "./Table.tsx";

export function PartnerPage({
  partners,
  salespeople,
  query,
  canEdit,
  canDeactivate,
}: {
  partners: PartnerRow[];
  salespeople: { id: string; name: string }[];
  query: string;
  canEdit: boolean;
  canDeactivate: boolean;
}) {
  const [drawer, setDrawer] = useState<
    { mode: "view" | "edit"; partner: PartnerRow } | null
  >(null);
  const visible = filterPartners(partners, query);
  const { wrapRef, padY, pageSize, safePage, pageCount, start, setPage, pageItems } =
    useTablePage(visible.length, query);

  return (
    <>
      <section className="catalog-section" data-testid="partner-section">
        <PartnerTable
          partners={visible.slice(start, start + pageSize)}
          total={visible.length}
          salespeople={salespeople}
          start={start}
          wrapRef={wrapRef}
          padY={padY}
          onSelect={(partner) => setDrawer({ mode: "view", partner })}
        />
        <CatalogPagination
          safePage={safePage}
          pageCount={pageCount}
          pageItems={pageItems}
          onPageChange={setPage}
          testId="partner-pagination"
        />
      </section>

      <Drawer
        isOpen={drawer !== null}
        title={drawer === null ? "" : drawer.partner.name}
        onClose={() => setDrawer(null)}
      >
        {drawer?.mode === "edit" ? (
          <PartnerForm
            scope="edit-partner"
            intent="update_partner"
            partner={drawer.partner}
            salespeople={salespeople}
            onCancel={() => setDrawer({ mode: "view", partner: drawer.partner })}
          />
        ) : drawer?.mode === "view" ? (
          <PartnerViewDrawer
            partner={drawer.partner}
            salespeople={salespeople}
            canEdit={canEdit}
            canDeactivate={canDeactivate}
            onClose={() => setDrawer(null)}
            onEdit={() => setDrawer({ mode: "edit", partner: drawer.partner })}
          />
        ) : null}
      </Drawer>
    </>
  );
}
