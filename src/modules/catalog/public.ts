export type { CustomerRow } from "./model/customer.ts";
export {
  createCustomerMaster,
  customerHistory,
  deactivateCustomerMaster,
  listCustomerMaster,
  updateCustomerMaster,
} from "./service/customer.ts";
export { default as CatalogPage, catalogAction, catalogLoader } from "./views/CatalogPage.tsx";
