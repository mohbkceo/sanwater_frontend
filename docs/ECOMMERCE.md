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

## Product landing checkout deployment

The public product page uses the existing `/products/landing_product/:serialNumber` URL and resolves that serial number through `GET /ecommerce/products/:reference?by=serial`. The detail response supplies the published product, exact sellable variant IDs, variant gallery images, technical specifications and SEO metadata. Quotes use `POST /ecommerce/quote`, followed by `POST /ecommerce/checkout` with source `landing` and a stable `Idempotency-Key`. Order records use the existing EcommerceOrder collection, permissions and lifecycle. The receipt keeps only the order reference, product, quantity, delivery method and destination in session storage, never contact details.

E-commerce products (sales mode E-commerce or both, or the legacy flag) are not part of the public catalog: the landing page is their only public page. `/shop` no longer lists them and redirects to the catalog. In the product editor the "Sell online through the product landing page" switch sends an explicit sales channel; a stored "both" product shows as E-commerce and is left untouched unless the switch changes.

**Get Landing Product.** Products → product actions (⋯) → *Get Landing Product* opens `LandingProductLinkBuilder`. It shows the product, a readiness checklist computed from the saved record and confirmed against the public landing lookup, and a warning when the server has checkout switched off. Admins pick where the link will be shared (Instagram/Facebook/TikTok ads or organic, Google Search Ads, WhatsApp, QR code, email, influencer, or a custom source with a listed traffic type), name the campaign, optionally add content, keyword and campaign ID, and copy the URL. `src/lib/landingLinks.js` is the only place that builds landing URLs: configured public origin (`VITE_PUBLIC_SITE_ORIGIN`, else the current origin), encoded serial number, normalized UTM values (`Summer Promotion` → `summer_promotion`). Nothing is saved; the preview link opens without tracking tags. A product that is not ready gets no purchase link.

Order lists and details show each order's acquisition (source, campaign, channel, content, attribution model) and can be filtered by channel, campaign and traffic source. Sales reports add campaign and channel tables.

Keep `ECOMMERCE_CHECKOUT_ENABLED` unset or false until published products, destination tariffs, CSRF, the storefront API origin and staff `ecommerce.viewAll` access have been verified on the intended deployment. The landing page does not enable checkout or change environment files. Set `VITE_PUBLIC_SITE_ORIGIN` when the admin is served from a different host than the public site. Analytics accept the landing funnel event names and an allowlist of product, variant, quantity, delivery type, error category and category slug, without customer contact or address fields.

The application remains client-rendered. Product titles and metadata are updated from the API after navigation, while fully rendered crawl metadata still depends on the existing hosting or prerender setup. Core Web Vitals targets require field measurement after deployment.

## Store settings

E-commerce → Settings shows online checkout and partial payments as switches for staff with **Manage store settings** (`ecommerce.settings`) and as read-only values for everyone else. Turning checkout on or off asks for confirmation because it affects customers immediately. Each switch says whether its value is still the server default or who changed it and when. Database transactions is a status, not a switch: it depends on the MongoDB deployment, and checkout cannot be turned on without it.
