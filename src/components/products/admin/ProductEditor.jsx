import { useTranslation } from "@/lib/i18n";
import { Action, Field, Input, Section } from "./EditorControls";
import useProductEditor from "./useProductEditor";
import ProductClassification from "./ProductClassification";
import ProductMediaManager from "./ProductMediaManager";
import ProductVariantBuilder from "./ProductVariantBuilder";
import ProductAdditionalDetails from "./ProductAdditionalDetails";
import ProductPublishing from "./ProductPublishing";
import { productPublicLink } from "@/lib/productPublicLink";
export default function ProductEditor({ product = null }) {
  const { t } = useTranslation();
  const c = (key) => t(`catalog.${key}`);
  const editor = useProductEditor(product);
  const { form, change, busy, saving, save, errors } = editor;
  const editing = Boolean(product?.serialNumber);
  const preview = product && productPublicLink(product);
  return (
    <form
      data-product-editor
      className="mx-auto max-w-7xl space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[var(--sw-canvas,#f8fafc)] py-3">
        <div className="min-w-0">
          <button
            type="button"
            onClick={editor.back}
            disabled={saving}
            className="min-h-10 text-sm font-medium text-blue-800 hover:underline"
          >
            {c("back")}
          </button>
          <h1 className="break-words text-xl font-semibold">
            {editing
              ? product.name || t("admin.products.edit_product")
              : t("admin.products.create_product")}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {editor.dirty && (
            <span
              role="status"
              className="hidden self-center text-xs text-slate-600 sm:inline"
            >
              {t("admin.products.unsaved_changes")}
            </span>
          )}
          <Action disabled={busy} onClick={() => save("draft")}>
            {c("saveDraft")}
          </Action>
          <Action
            type="submit"
            primary
            disabled={busy || (editing && !editor.dirty)}
          >
            {saving
              ? c("saving")
              : editing
                ? t("admin.products.save_changes")
                : t("admin.products.create_product")}
          </Action>
          {form.status !== "published" && (
            <Action primary disabled={busy} onClick={() => save("publish")}>
              {c("publish")}
            </Action>
          )}
        </div>
      </header>
      {editor.error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800"
        >
          {editor.error}
          {Object.keys(errors).length > 0 && (
            <ul className="mt-2 list-inside list-disc">
              {Object.entries(errors).map(([key, value]) => (
                <li key={key}>{value}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      <fieldset
        disabled={saving}
        className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]"
      >
        <div className="min-w-0 space-y-4">
          <Section title={c("basic")} id="basic">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label={t("admin.products.product_name")}
                error={errors.name}
              >
                <Input
                  name="name"
                  required
                  maxLength={150}
                  value={form.name}
                  aria-invalid={!!errors.name}
                  onChange={(e) => change({ name: e.target.value })}
                />
              </Field>
              <Field
                label={t("admin.products.sku_product_id")}
                error={errors.productId}
              >
                <Input
                  name="productId"
                  required
                  maxLength={50}
                  value={form.productId}
                  aria-invalid={!!errors.productId}
                  onChange={(e) => change({ productId: e.target.value })}
                />
              </Field>
              <ProductClassification
                form={form}
                onChange={change}
                onBusy={editor.setFamilyBusy}
                errors={errors}
              />
              <Field
                label={t("admin.products.product_price")}
                error={errors.price || errors["prices.productPrice"]}
              >
                <Input
                  name="productPrice"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={form.prices.productPrice}
                  onChange={(e) =>
                    change({ prices: { productPrice: e.target.value } })
                  }
                />
              </Field>
            </div>
          </Section>
          <Section title={c("images")} id="images">
            <ProductMediaManager
              gallery={editor.gallery}
              setGallery={editor.setGallery}
              variants={form.variantsV2}
              onVariantsChange={(variantsV2) => change({ variantsV2 })}
              onUploading={editor.setUploading}
              legacyImages={
                form.variantSchemaVersion !== 2
                  ? (product?.commerce?.variants || [])
                      .map((v) => v.image)
                      .filter(Boolean)
                  : []
              }
            />
          </Section>
          <Section title={c("variants")} id="variants" collapsible>
            <>
              {errors.variantsV2 && (
                <p role="alert" className="text-sm text-rose-700">
                  {errors.variantsV2}
                </p>
              )}
              <ProductVariantBuilder
                form={form}
                product={product}
                gallery={editor.gallery}
                onChange={change}
                onPendingChange={editor.setPendingOptions}
              />
            </>
          </Section>
          <ProductAdditionalDetails
            form={form}
            onChange={change}
            productId={product?._id}
          />
        </div>
        <aside className="min-w-0 space-y-4">
          <Section title={c("publication")}>
            <ProductPublishing
              form={form}
              gallery={editor.gallery}
              onChange={change}
            />
            <div className="mt-4 flex flex-wrap gap-2">
              {editing && (
                <>
                  <Action disabled={busy} onClick={() => save("hide")}>
                    {c("hide")}
                  </Action>
                  <Action
                    danger
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(`${c("archive")}?`)) save("archive");
                    }}
                  >
                    {c("archive")}
                  </Action>
                </>
              )}
              {preview && (
                <a
                  className="flex min-h-11 items-center text-sm font-semibold text-blue-800 underline"
                  href={preview}
                  target="_blank"
                  rel="noreferrer"
                >
                  {c("preview")}
                </a>
              )}
            </div>
          </Section>
        </aside>
      </fieldset>
    </form>
  );
}
