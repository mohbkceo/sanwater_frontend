# E-commerce administration and storefront

The existing dashboard now contains E-commerce Overview, Orders, Products, Customers, Import Orders, Reports and Settings. Navigation and actions use the existing permission system, including permission assignment in User Management. The B2B technical catalog, Request Quote, Leads and Quotations remain in place.

## Working flow

1. Products → New Product: enter name, reference, base price and optional category/images/description. An optionless product receives a real default SKU/variant. Publish explicitly.
2. Expand Variants to add color/size/etc. and generate combinations. Expand Inventory to adjust an individual variant's price/image/SKU/stock or availability. Optional Offers are evaluated in a server-backed price preview. Catalog/e-commerce/both all share the same Product identity.
3. Customers can browse `/shop` and order from the existing `/products/landing_product/:serialNumber` URL. Choose an exact variant, quantity and delivery, review server totals, then submit without an account. A safe reference and totals are shown. Changed inputs invalidate the reviewed quote; stale submissions require a fresh review. Retries use a persistent idempotency key. FR/AR switching is available directly on checkout.
4. Orders supports server search, status/stage/source/date/employee filters, attention filters, sorting and pagination. New Order supports multiple lines, customer lookup by normalized phone, eligible offers, shipping and explicitly permitted price overrides. A manufacturing option can be set for an individual staff order.
5. The order detail page combines confirmation attempts/follow-ups, preparation/optional production, issues, manual shipment, payments, notes and timeline. One primary action follows server availability; secondary exceptions are progressively disclosed. Record a real agency/reference before shipping. Delivery and cash collection are separate operations.
6. Existing Lead details and approved Quotation details offer deliberate conversion to a new Order. Customer/product quantities are prefilled; staff selects exact sellable variants and reviews prices/delivery. Conversions are linked and idempotent.
7. Import supports CSV/XLS/XLSX upload, column/product/variant/location mapping, eligible row selection and per-row results/history. Re-preview after changing a mapping. Existing orders are skipped by default; opt-in edits are restricted to NEW imported orders with edit permission. Historical states and terminal records are protected.
8. Customers shows authorized history, realized purchases, secondary phone, notes and follow-ups. Reports use actual Orders, with visible cohort and denominator definitions. Settings shows rollout/transaction/payment capabilities and links to existing shipping configuration.

## Layout and localization

Shared styles are scoped in `src/components/ecommerce/commerce.css`; mobile tables scroll inside their container. FR/AR strings are in `i18n_commerce.js`, domain error translations in `commerceErrors.js`; checkout and the dashboard follow document RTL/LTR. Money and timestamps are localized, with business timestamps displayed in Africa/Algiers. Report date ranges are explicitly UTC. Optional technical configuration stays collapsed.

## Checks

- `pnpm test`: existing Node tests.
- `pnpm test:ui`: existing UI tests plus checkout, stale totals, exact variants, idempotency, Arabic direction, translation parity and reopening a simple persisted product.
- `pnpm lint`: full frontend ESLint.
- `pnpm check:admin-i18n`: existing localization gate.
- `pnpm build`: Vite production bundle.

Browser QA used the real API and a disposable replica-set database: product creation; 390px public checkout; desktop order creation/list/detail; confirmation → preparation → ready → manual shipment → delivery; and 390px Arabic order details. No production order, courier call, online payment, or live image upload was made. Evidence is in `docs/qa/`.

Backend rollout, backup, dry-run, migration, permission scopes and rollback instructions are in the backend's `docs/ECOMMERCE.md`. Checkout stays disabled until the server's explicit cutover flag is enabled. Do not treat passing local checks as verification of production infrastructure.
