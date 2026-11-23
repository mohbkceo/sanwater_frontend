import { useTranslation } from "@/lib/i18n";
import RelatedProductsField from "../RelatedProductsField";
import {
  Action,
  Field,
  Input,
  Select,
  Section,
  Textarea,
} from "./EditorControls";
const documentTypes = [
  "catalogue",
  "technical_sheet",
  "installation_guide",
  "warranty",
  "presentation",
  "other",
];
export default function ProductAdditionalDetails({
  form,
  onChange,
  productId,
}) {
  const { t } = useTranslation();
  const updateRow = (key, index, field, value) =>
    onChange({
      [key]: form[key].map((row, i) =>
        i === index ? { ...row, [field]: value } : row,
      ),
    });
  const remove = (key, index) =>
    onChange({ [key]: form[key].filter((_, i) => i !== index) });
  return (
    <>
      <Section
        title={t("admin.products.product_content")}
        id="content"
        collapsible
      >
        <Field label={t("admin.products.tags")}>
          <Input
            name="tags"
            value={form.tags}
            onChange={(e) => onChange({ tags: e.target.value })}
          />
        </Field>
        <Field label={t("admin.products.short_description")}>
          <Textarea
            name="shortDescription"
            maxLength={300}
            value={form.shortDescription}
            onChange={(e) => onChange({ shortDescription: e.target.value })}
          />
        </Field>
        <Field label={t("admin.products.full_description")}>
          <Textarea
            name="description"
            rows={6}
            value={form.description}
            onChange={(e) => onChange({ description: e.target.value })}
          />
        </Field>
      </Section>
      <Section
        title={t("admin.products.technical_information")}
        id="technical"
        collapsible
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            "material",
            "finishes",
            "dimensions",
            "installation",
            "applications",
          ].map((key) => (
            <Field key={key} label={t(`admin.products.${key}`)}>
              <Input
                name={key}
                value={form[key]}
                onChange={(e) => onChange({ [key]: e.target.value })}
              />
            </Field>
          ))}
        </div>
        <div className="space-y-2">
          <h3 className="font-medium">{t("admin.products.specifications")}</h3>
          {form.specifications.map((row, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <Field label={t("catalog.label")}>
                <Input
                  value={row.label}
                  onChange={(e) =>
                    updateRow("specifications", index, "label", e.target.value)
                  }
                />
              </Field>
              <Field label={t("catalog.value")}>
                <Input
                  value={row.value}
                  onChange={(e) =>
                    updateRow("specifications", index, "value", e.target.value)
                  }
                />
              </Field>
              <Action
                danger
                onClick={() => remove("specifications", index)}
                className="self-end"
              >
                {t("catalog.remove")}
              </Action>
            </div>
          ))}
          <Action
            onClick={() =>
              onChange({
                specifications: [
                  ...form.specifications,
                  { label: "", value: "" },
                ],
              })
            }
          >
            {t("admin.products.add_specification")}
          </Action>
        </div>
      </Section>
      <Section title={t("admin.products.documents")} id="documents" collapsible>
        {form.documents.map((row, index) => (
          <div
            key={index}
            className="grid gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-2"
          >
            <Field label={t("catalog.title")}>
              <Input
                value={row.title}
                onChange={(e) =>
                  updateRow("documents", index, "title", e.target.value)
                }
              />
            </Field>
            <Field label={t("catalog.type")}>
              <Select
                value={row.type}
                onChange={(e) =>
                  updateRow("documents", index, "type", e.target.value)
                }
              >
                {documentTypes.map((type) => (
                  <option key={type} value={type}>
                    {t(`admin.products.document_type_${type}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("catalog.url")}>
              <Input
                type="url"
                value={row.url}
                onChange={(e) =>
                  updateRow("documents", index, "url", e.target.value)
                }
              />
            </Field>
            <Action
              danger
              onClick={() => remove("documents", index)}
              className="self-end"
            >
              {t("catalog.remove")}
            </Action>
          </div>
        ))}
        <Action
          onClick={() =>
            onChange({
              documents: [
                ...form.documents,
                { title: "", url: "", type: "technical_sheet" },
              ],
            })
          }
        >
          {t("admin.products.add_document")}
        </Action>
      </Section>
      <Section
        title={t("admin.news.related_products")}
        id="related-products"
        collapsible
      >
        <RelatedProductsField
          value={form.relatedProducts}
          currentId={productId}
          onChange={(relatedProducts) => onChange({ relatedProducts })}
        />
      </Section>
    </>
  );
}
