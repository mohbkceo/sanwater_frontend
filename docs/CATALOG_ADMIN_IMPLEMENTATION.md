# San Water E-commerce administration implementation report

23 November 2026. Changes were implemented in the existing local `client` and `server` repositories. Substantial pre-existing uncommitted work was preserved. No deployment, production migration or live transaction was performed.

## A. Architecture changes

The product model now supports an authoritative V2 option/combination representation with immutable option, value and variant IDs. Combinations are generated from IDs rather than display labels, preserving SKU, price, stock, image and availability across renaming/reordering. Limits are 4 options, 20 values per option and 100 complete combinations.

SKUs retain the database's **global case-sensitive uniqueness** policy. New generated values are uppercase; existing spelling is preserved. The unique commerce SKU index protects concurrent writes, while service validation handles duplicates inside one product. Prices remain DZD major units with at most two decimal places; `null` inherits base price and `0` remains an explicit override. Tracked zero stock is unavailable; untracked stock never invents an inventory restriction.

Legacy groups remain readable without conversion. Explicit conversion preserves the original groups in a snapshot and maintains deterministic legacy/public commerce projections. Revision checks prevent stale changes from overwriting variants or inventory. Existing verified order inventory operations synchronize both representations; product views and inquiries never deduct stock.

The backend supplies generated metadata from actual product content/site configuration without erasing stored SEO or stable canonical URLs. No SEO controls or manual SEO payloads are exposed in the editor. Full API and rollout details are in `server/docs/PRODUCT_VARIANTS_V2.md` in the sibling backend repository.

## B. UI/UX improvements

| Area | Implemented behavior |
| --- | --- |
| Product editor | Small orchestration component; separate state hook, classification, publication, additional details, variants and media modules. Direct name/reference/classification/base-price editing, sticky actions, draft/publish/hide/archive, required-content checklist and independent optional recommendations. Descriptions, technical specifications, documents and related products remain available through expandable sections. |
| Editing reliability | Prefill; changed-field payloads; retained unsaved drafts during navigation; browser unload/Back protection; duplicate-submit lock; field errors; HTTP 409 conflict feedback that keeps input; no speculative autosave. Document language/timestamps and existing price metadata are preserved. |
| Variant builder | Color swatches with names, custom hex colors, apparel presets plus explicit mm/cm/m values, editable custom options, automatic combination generation, count/limits, removal review, stable identity and inline editing. Bulk price inheritance/override, stock, tracking, availability and shared-image assignment. Responsive combination cards avoid page-wide mobile overflow. |
| Media | Multiple selection/drop; two concurrent Cloudinary uploads; per-file progress/error/retry; duplicate-file checks; previews and actual resolution; keyboard-accessible reorder and primary selection. Removing a referenced image confirms/remaps overrides. Legacy assigned images require conversion before removal. Removing references never destroys shared Cloudinary assets. JPEG/PNG/WebP, 10 MiB per file, 30 images. |
| Product list | Server pagination and debounced search; URL-preserved family/subfamily, scope, publication, active, variants, tracked-stock and sorting controls. Rows show effective price/range and real variant counts or explicitly labeled legacy option groups. Context menus include accurate public links, duplication and visibility actions. Selection enables permission-checked bounded bulk actions with confirmation and partial-failure details. |
| Families | Search includes family and subfamily names; actual existing hierarchy/counts and assignment/move/delete workflows remain. More compact hierarchy spacing and named icon controls. Missing families/subfamilies can be created and selected within the editor without losing input. Family-image replacement/deletion no longer destroys a possibly shared asset. |
| Shipping | Searchable commune editor with clear effective home/desk rates, inheritance, missing versus disabled versus explicit free delivery, per-commune exceptions and expandable pickup offices. Drafts persist across wilaya selection; unsaved navigation/reload/import protection. Existing revision checks, CSV export and validated import remain; import previews display rates and counts before applying. Editing a default does not overwrite commune exceptions. |
| Analytics | Existing order reports remain backed by their real definitions. Product engagement adds actual viewer, intent and qualified-inquiry data, product drill-down, a top-viewed comparison and paginated data table. Required-content completeness comes from a database aggregation. Staff with product analytics permission can access engagement without requesting privileged order reports. |
| Navigation | The established sidebar/topbar, deep links, return context, query restoration, existing motion and reduced-motion support remain. The editor owns its sticky return action, avoiding a duplicate shell return block. Existing functional Orders/Customers were retained; no placeholder business modules were created. EN/FR/AR controls and RTL are supported. |

### Design references

Progressive disclosure informed the separation of basic and advanced fields; optional quality advice is distinguished from required publishing fields. [Nielsen Norman Group: Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/).

Information density and purposeful controls informed the list/editor organization. [Nielsen Norman Group: Aesthetic and Minimalist Design](https://www.nngroup.com/articles/aesthetic-minimalist-design/), [Shopify Polaris](https://shopify.dev/docs/api/polaris).

Image, option and filtering priorities were reviewed against established commerce research. [Baymard: Product Pages](https://baymard.com/research/product-page), [Baymard: Product Lists and Filtering](https://baymard.com/research/ecommerce-product-lists).

Named controls, associated validation errors, visible keyboard focus, responsive layout and non-color-only variant labels target accessible operation. [WCAG 2.2](https://www.w3.org/TR/WCAG22/). This work does not claim a complete WCAG conformance audit or measured conversion improvement.

## C. Main modified files

Frontend:

- `src/components/products/ProductForm.jsx` and `ProductGalleryUpload.jsx`: compatibility entry points to the modular editor and queue.
- `src/components/products/admin/`: ProductEditor, useProductEditor, EditorControls, ProductClassification, ProductPublishing, ProductAdditionalDetails, ProductVariantBuilder, VariantOptionSelector, VariantCombinationTable, ProductMediaManager, ProductUploadQueue, ProductBulkActions, ShippingCommunes and ProductEngagementReport.
- `src/lib/productVariants.js`, `productPublicLink.js`, `i18n_catalog.js`, and the catalog registration in `i18n.jsx`.
- `src/components/products/ProductRow.jsx` and `src/routes/sanwatergroup/products/ProductsList.jsx`.
- `src/routes/sanwatergroup/products/families/FamiliesControlPage.jsx` and `ShippingPricesPage.jsx`.
- `src/routes/sanwatergroup/ecommerce/CommerceAnalytics.jsx`, `src/components/dashboard/Sidebar.jsx`, `admin.css`, and the scoped analytics permission route in `src/routes/sanwatergroup/main.jsx`.
- `src/services/products/productServices.js`; catalog UI tests, translation test, browser fixture and `scripts/qa-catalog-browser.mjs`.

Backend:

- `src/models/product.model.js` and `src/models/shared/productVariants.schema.js`.
- `src/services/products/variants.js`, `catalog.js`, `metadata.js` and `migrateVariants.js`.
- `src/controllers/products/productControler.js`, `catalogActions.js` and `src/routes/product.routes.js`.
- Product Joi schema, validation middleware and error middleware.
- Existing commerce catalog write protection and transactional inventory synchronization.
- `src/scripts/migrate-product-variants.js`, `test/product-variants.test.js`, `test/product-catalog.integration.test.js` and `docs/PRODUCT_VARIANTS_V2.md`.

No unrelated public page was visually redesigned, and no production dependencies were added.

## D. Test results

| Check | Result |
| --- | --- |
| Backend `npm test` | 134 passed; includes real disposable MongoDB integration, concurrent SKU collision and conflicting saves |
| Backend `npm run check` | Passed |
| Frontend `npm test` | 14 passed, including CSV and complete EN/FR/AR catalog key coverage |
| Frontend `npm run test:ui` | 68 passed |
| Frontend `npm run check:admin-i18n` | 0 issues |
| Frontend `npm run lint` | 0 errors; 5 existing hook-dependency warnings |
| Frontend `npm run build` | Passed; existing large-chunk warnings remain |
| Browser QA | 13 layout checks: editor at 1440/768/390px in EN/FR/AR, plus mobile Products/Families/Shipping/Analytics; no page overflow, visible keyboard focus and no editor runtime errors |

Browser fixtures use isolated test data and block requests to external hosts. They do not replace application data. Screenshots and machine-readable results are in `docs/catalog-qa/`; representative files are `en-desktop.png`, `ar-mobile.png`, `ar-mobile-variants.png`, `shipping-mobile.png`, `analytics-mobile.png` and `results.json`.

For local reproduction, start Vite at port 5179 and run `node scripts/qa-catalog-browser.mjs` with Playwright available. `PLAYWRIGHT_MODULE` can point to an existing Playwright module when it is not installed in the repository. This optional QA tool adds no production dependency.

## E. Migration instructions

From the backend repository, after backup and staging review:

```powershell
node src/scripts/migrate-product-variants.js --dry-run
# Review results and the target database before applying:
node src/scripts/migrate-product-variants.js --apply
```

Dry run is the default and disables automatic index/collection writes. Apply explicitly builds the declared indexes and converts eligible records without deleting legacy snapshots. It is idempotent, reports each conversion/failure and skips valid V2 records. Reserved inventory and malformed operational combinations require manual review. Re-running recovers remaining eligible records after resolving failures. See the backend rollout document for the complete procedure.

**No migration was run against the existing application database.** Migration behavior was verified only with test data in disposable databases.

## F. Remaining limitations and unverified behavior

- Real Cloudinary credentials/uploads and deployment-specific configuration were not exercised. Upload queue, retry and storage-adapter behavior were tested with mocks; actual provider/network behavior still needs a staging smoke test.
- Existing order/payment/customer infrastructure was preserved and regression-tested, not redesigned or expanded. No claim is made that an inquiry or product view represents an order or reserves stock. New simple purchase rows are untracked unless a real structured stock representation is configured.
- Engagement inherits the established analytics service's historical identity definitions and bounded product reporting coverage. No fabricated revenue, stock history or conversion trend is introduced. Catalog health counts required content, with variant validation enforced during editing/publishing.
- Unsaved drafts are held in memory for the active app session, not durable cross-device drafts. Browser refresh/close warns before leaving. There is no autosave.
- Metadata is generated by the backend API; this work does not introduce a new server-rendered public product-page system.
- Targeted keyboard/RTL/responsive checks passed. A comprehensive assistive-technology/WCAG audit and production performance/load test remain unverified.
- Global existing bundle-size warnings and five pre-existing lint warnings remain outside this scoped implementation.

## Optional classification and public pages

Use the family tree to view direct and descendant counts. Click a name to open the filtered product list. Select products, choose Move products and search for a family or subfamily. Remove from subfamily retains each parent. Unassigned clears both references. A single delete confirmation reports the affected count. The API preserves products and orders.

Catalog products need neither a price nor a classification. Switch on e-commerce to edit prices and keep unfinished offers as drafts. A blank variant price inherits the base. Public catalog cards, search, comparisons and product detail pages omit prices. Landing URLs retain the original serial number. Ordinary product links accept both slugs and serials.

## Website content

Open `/sanwater/admins/secure/content` with content management permission. Edit the relevant section, choose a language for translated text, and use Preview to inspect the unsaved version in a separate tab. Save publishes the whole document. Reload after a revision conflict and reapply the intended edits.

- Text falls back to the selected language, French, English, Arabic, then the built-in copy. Enter rotating hero phrases on separate lines.
- Images and destinations are shared across languages. Image descriptions are translated. Removing an override restores the bundled asset when one exists. Uploads use the existing Cloudinary image service and remain available to other pages.
- Use HTTPS profile links for social accounts. WhatsApp also accepts an international number. Disable to keep a link private or remove it entirely.
- Contact links to the Sales editor for offices, phone lists and maps. News articles and vacancies retain their own editors.
- Website settings load once for the app, revalidate on focus and refresh after a save. The API and UI share the documented field names. Add new editor fields in `src/lib/siteFields.js` and in the server validation schema.
