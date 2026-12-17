import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { SUPPORTED_LANGUAGES, useTranslation, defaultText } from "@/lib/i18n";
import { localized } from "@/lib/i18n_groups";
import { areas, fields, fieldKey, platforms } from "@/lib/siteFields";
import { localizedText, previewContent } from "@/lib/website";
import { icons } from "@/lib/socialIcons";
import {
  Action,
  Input,
  Select,
  Check,
  Textarea,
  Field,
} from "@/components/products/admin/EditorControls";
import {
  getPageContent,
  updatePageContent,
} from "@/services/contents/pageContent";
import { getFamilies } from "@/services/products/familyServices";
import { uploadImage } from "@/services/contents/imageHandler";
import { SANWATERGROUPROUTES as routes } from "@/configs/routes/routesConfig";

const labels = {
  ...areas,
  preview: ["Aperçu", "معاينة", "Preview"],
  alt: ["Texte alternatif", "النص البديل", "Alternative text"],
  visible: ["Visible", "ظاهر", "Visible"],
  dirty: [
    "Modifications non enregistrées",
    "تغييرات غير محفوظة",
    "Unsaved changes",
  ],
  saved: ["Enregistré", "تم الحفظ", "Saved"],
  language: ["Langue", "اللغة", "Language"],
  offices: [
    "Bureaux, cartes et téléphones commerciaux",
    "المكاتب والخرائط وهواتف المبيعات",
    "Offices, maps and sales phones",
  ],
  conflict: [
    "La page a changé. Rechargez avant de réessayer.",
    "تغيرت الصفحة. أعد تحميلها.",
    "Page changed. Reload before saving.",
  ],
  invalid: [
    "Vérifiez les liens et les champs.",
    "تحقق من الروابط والحقول.",
    "Check the links and fields.",
  ],
  featured: ["Produits à la une", "المنتجات المميزة", "Featured products"],
};
const paths = {
  about: "/about",
  catalog: "/products",
  contact: "/contact-sales",
  other: "/hiring",
};
const sections = {
  home: ["home", "featured", "about", "highlights", "reviews", "contact"],
};
const defaults = {
  logo: "/logo.svg",
  whiteLogo: "/logo-white.svg",
  favicon: "/logo-white.svg",
  heroImage: "/products/p1.webp",
  preview1: "/system/des1.webp",
  preview2: "/system/des2.webp",
  preview3: "/system/des3.webp",
  featureImage: "/system/img.webp",
};

export default function WebsiteEditor() {
  const { t, lang } = useTranslation();
  const [locale, setLocale] = useState(lang);
  const [area, setArea] = useState("general");
  const [original, setOriginal] = useState();
  const [page, setPage] = useState();
  const [families, setFamilies] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const l = localized(labels, lang);
  const [previewPath, setPreviewPath] = useState("/hiring");
  const dirty = JSON.stringify(original) !== JSON.stringify(page);
  useEffect(() => {
    getPageContent("admin/website")
      .then((value) => {
        setOriginal(value);
        setPage(value);
      })
      .catch(() => setError("load"));
  }, []);
  useEffect(() => {
    if (area === "home")
      getFamilies()
        .then((res) => setFamilies(res.data.families))
        .catch(() => setError(t("catalog.failed")));
  }, [area, t]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  if (!page)
    return (
      <p role="status">
        {t(error ? "catalog.failed" : "admin.common.loading")}
      </p>
    );
  function change(group, key, value) {
    setError("");
    setPage((prev) => {
      const data = { ...prev[group], [key]: value };
      if (value === undefined) delete data[key];
      return { ...prev, [group]: data };
    });
  }
  async function upload(key, file) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError(t("admin.families.image_must_be_10_mb_or_smaller"));
      return;
    }
    setBusy(true);
    try {
      change(
        "settings",
        key,
        (await uploadImage(file, { folder: "content" })).data.path,
      );
    } catch {
      setError(t("admin.families.image_upload_failed"));
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    setBusy(true);
    setError("");
    try {
      const whatsapp = page.social?.WhatsApp;
      const number = whatsapp?.url.replace(/[ ()+-]/g, "");
      const payload =
        number && /^\d+$/.test(number)
          ? {
              ...page,
              social: {
                ...page.social,
                WhatsApp: { ...whatsapp, url: "https://wa.me/" + number },
              },
            }
          : page;
      const saved = await updatePageContent("website", payload);
      setPage(saved);
      setOriginal(saved);
      window.dispatchEvent(
        new CustomEvent("websiteSaved", { detail: saved.revision }),
      );
      toast.success(l.saved);
    } catch (err) {
      const status = err.response?.status || err.status;
      setError(
        status === 409
          ? l.conflict
          : status === 400
            ? l.invalid
            : t("catalog.failed"),
      );
    } finally {
      setBusy(false);
    }
  }
  function field([path, fr, ar, en, type = "text"]) {
    const label = localized({ label: [fr, ar, en] }, lang).label;
    const key = fieldKey(path);
    const translated = ["textarea", "text"].includes(type);
    const group = translated ? locale : "settings";
    const value = page[group]?.[key] ?? "";
    const placeholder = translated
      ? localizedText(page, locale, path) || defaultText(locale, path)
      : "";
    const props = {
      value,
      dir: translated && locale === "ar" ? "rtl" : "ltr",
      placeholder: Array.isArray(placeholder)
        ? placeholder.join("\n")
        : placeholder,
      onChange: (e) => change(group, key, e.target.value),
    };
    if (type === "image")
      return (
        <div key={key} className="rounded-lg border border-slate-200 p-3">
          <div className="flex flex-wrap items-center gap-2">
            {(value || defaults[key]) && (
              <img
                alt={label}
                src={value || defaults[key]}
                className="size-16 rounded bg-slate-200 object-contain"
              />
            )}
            <label className="min-w-0 flex-1 text-sm font-semibold">
              {label}
              <input
                className="block w-full py-2 text-xs"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => upload(key, e.target.files[0])}
              />
            </label>
            {value && (
              <Action
                danger
                aria-label={t("groups.remove")}
                onClick={() => change("settings", key, "")}
              >
                <Trash2 size={16} />
              </Action>
            )}
          </div>
          {key !== "favicon" && (
            <Input
              dir={locale === "ar" ? "rtl" : "ltr"}
              value={page[locale]?.[key + "Alt"] || ""}
              placeholder={l.alt}
              aria-label={label + " · " + l.alt}
              onChange={(e) => change(locale, key + "Alt", e.target.value)}
            />
          )}
        </div>
      );
    return (
      <Field key={key} label={label}>
        {type === "textarea" ? (
          <Textarea {...props} />
        ) : type === "family" ? (
          <Select {...props}>
            <option value="">{t("products.all_families")}</option>
            {families.map((f) => (
              <option key={f._id} value={f._id}>
                {f.name}
              </option>
            ))}
          </Select>
        ) : (
          <Input {...props} type={type === "link" ? "text" : type} />
        )}
      </Field>
    );
  }
  return (
    <section className="my-5 rounded-xl border border-slate-200 bg-white">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-t-xl border-b border-slate-200 bg-white p-3">
        <div>
          <Select
            aria-label={l.language}
            value={locale}
            onChange={(e) => setLocale(e.target.value)}
          >
            {SUPPORTED_LANGUAGES.map((code) => (
              <option key={code} value={code}>
                {{ fr: "Français", en: "English", ar: "العربية" }[code]}
              </option>
            ))}
          </Select>
        </div>
        <span className="me-auto text-sm text-amber-800">
          {dirty && l.dirty}
        </span>
        {area === "other" && (
          <div>
            <Select
              aria-label={l.preview}
              value={previewPath}
              onChange={(e) => setPreviewPath(e.target.value)}
            >
              <option value="/hiring">{t("nav.hiring")}</option>
              <option value="/news">{t("nav.news")}</option>
            </Select>
          </div>
        )}
        <Action
          onClick={() => {
            if (
              !previewContent(
                page,
                locale,
                area === "other" ? previewPath : paths[area] || "/",
              )
            )
              setError(l.invalid);
          }}
        >
          {l.preview}
        </Action>
        <Action primary disabled={!dirty || busy} onClick={save}>
          {t(busy ? "admin.common.saving" : "admin.common.save")}
        </Action>
        {error && (
          <p className="w-full text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="grid gap-4 p-4 lg:grid-cols-[12rem_minmax(0,1fr)]">
        <nav className="flex flex-wrap content-start gap-1 lg:flex-col">
          {Object.keys(areas).map((key) => (
            <button
              key={key}
              aria-pressed={area === key}
              onClick={() => setArea(key)}
              className="rounded-lg px-3 py-2 text-start text-sm font-medium hover:bg-slate-100 aria-pressed:bg-blue-50 aria-pressed:text-blue-800"
            >
              {l[key]}
            </button>
          ))}
        </nav>
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          <h2 className="font-semibold">{l[area]}</h2>
          {area === "contact" && (
            <Link
              className="sw-text-link"
              to={routes.content.children.sales.fullPath}
            >
              {l.offices}
            </Link>
          )}
          {sections[area] && (
            <div className="flex flex-wrap gap-x-3">
              {sections[area].map((key) => (
                <Check
                  key={key}
                  label={l[key]}
                  checked={!page.hidden?.[key]}
                  onChange={(e) => change("hidden", key, !e.target.checked)}
                />
              ))}
            </div>
          )}
          {area === "social" &&
            platforms.map((name) => {
              const Icon = icons[name],
                entry = page.social?.[name];
              return (
                <div
                  key={name}
                  className="flex flex-wrap items-center gap-3 border-t border-slate-100 py-1"
                >
                  <span className="flex w-28 items-center gap-2 text-sm">
                    <Icon size={20} />
                    {name}
                  </span>
                  <div className="min-w-40 flex-1">
                    <Input
                      aria-label={name}
                      type="url"
                      dir="ltr"
                      value={entry?.url || ""}
                      placeholder={
                        name === "WhatsApp" ? "https://wa.me/…" : "https://…"
                      }
                      onChange={(e) => {
                        const url = e.target.value.trim();
                        change(
                          "social",
                          name,
                          url
                            ? { enabled: entry?.enabled ?? true, url }
                            : undefined,
                        );
                      }}
                    />
                  </div>
                  <Check
                    label={l.visible}
                    disabled={!entry}
                    checked={!!entry?.enabled}
                    onChange={(e) =>
                      change("social", name, {
                        ...entry,
                        enabled: e.target.checked,
                      })
                    }
                  />
                  <Action
                    disabled={!entry}
                    aria-label={t("admin.common.delete") + " " + name}
                    onClick={() => change("social", name, undefined)}
                  >
                    <Trash2 size={16} />
                  </Action>
                </div>
              );
            })}
          {fields[area].map(field)}
        </fieldset>
      </div>
    </section>
  );
}
