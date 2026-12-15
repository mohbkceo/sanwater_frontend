// Starting points for an administrator's permissions. A template only fills
// the checkboxes of the permission editor: permissions stay individually
// configurable and the server keeps checking each one. Super administrators
// remain a separate account role.
import { PERMISSIONS as P } from './permissions.js';

const E = P.ECOMMERCE;
const view = [E.VIEW];
export const ROLE_TEMPLATES = {
  store_manager: [
    E.VIEW, E.VIEW_ALL, E.CREATE, E.EDIT, E.CONFIRM, E.CANCEL, E.FULFILL, E.SHIP, E.ASSIGN, E.ISSUE, E.RESOLVE, E.PAYMENT, E.INVENTORY,
    E.IMPORT, E.CUSTOMERS, E.REPORTS, E.OVERRIDE_PRICE, E.SETTINGS, E.RETURNS, E.FINANCE, E.DISCOUNTS, E.MARKETING,
    P.PRODUCTS.VIEW, P.PRODUCTS.MANAGE, P.ANALYTICS.SALES, P.ANALYTICS.PRODUCTS, P.ANALYTICS.MARKETING,
  ],
  confirmation_agent: [...view, E.CREATE, E.EDIT, E.CONFIRM, E.CANCEL, E.ISSUE, E.CUSTOMERS],
  fulfillment_agent: [...view, E.VIEW_ALL, E.FULFILL, E.ISSUE, E.RESOLVE, E.INVENTORY, P.PRODUCTS.VIEW],
  logistics_agent: [...view, E.VIEW_ALL, E.SHIP, E.ISSUE, E.RESOLVE, E.RETURNS],
  finance_admin: [...view, E.VIEW_ALL, E.PAYMENT, E.FINANCE, E.REPORTS],
  product_manager: [P.PRODUCTS.VIEW, P.PRODUCTS.MANAGE, E.INVENTORY, E.DISCOUNTS, P.ANALYTICS.PRODUCTS, ...view],
  marketing_manager: [...view, E.REPORTS, E.MARKETING, E.DISCOUNTS, P.ANALYTICS.MARKETING, P.ANALYTICS.OVERVIEW, P.CONTENT.VIEW, P.CONTENT.MANAGE],
  support_agent: [...view, E.VIEW_ALL, E.CUSTOMERS, E.EDIT, E.ISSUE, E.RESOLVE, E.RETURNS, P.SUBMISSIONS.VIEW, P.SUBMISSIONS.MANAGE],
};
