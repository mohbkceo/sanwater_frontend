import { useEffect, useRef, useState } from "react";
import {
  useBeforeUnload,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { toast } from "sonner";
import { useTranslation } from "@/lib/i18n";
import {
  createProduct,
  updateProduct,
} from "@/services/products/productServices";
import { SANWATERGROUPROUTES as routes } from "@/configs/routes/routesConfig";
import useAdminNavigationGuard from "@/hooks/useAdminNavigationGuard";
import { readiness, validateVariants } from "@/lib/productVariants";
import { isCommerceEnabled } from "@/lib/landingLinks";
const drafts = new Map();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const split = (value) =>
  value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
export function initialProduct(product, params = new URLSearchParams()) {
  const p = product || {};
  return {
    name: p.name || "",
    productId: p.productId || "",
    family: p.family?._id || p.family || "",
    subFamily: p.subFamily?._id || p.subFamily || "",
    // Effective channel: stored "both" and legacy flags read as E-commerce,
    // matching the public visibility policy.
    isEcommerce: product ? isCommerceEnabled(p) : params.get("isEcommerce") === "true",
    isActive: p.isActive ?? false,
    status: p.status || "draft",
    prices: { productPrice: p.prices?.productPrice ?? "" },
    tags: (p.tags || []).join(", "),
    finishes: (p.finishes || []).join(", "),
    applications: (p.applications || []).join(", "),
    shortDescription: p.shortDescription || "",
    description: p.description || "",
    material: p.material || "",
    dimensions: p.dimensions || "",
    installation: p.installation || "",
    specifications: p.specifications || [],
    documents: p.documents || [],
    relatedProducts: (p.relatedProducts || []).filter(Boolean),
    variantSchemaVersion: p.variantSchemaVersion || (!product ? 2 : undefined),
    variantOptions: p.variantOptions || [],
    variantsV2: p.variantsV2 || [],
  };
}
export default function useProductEditor(product) {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const key = `${localStorage.getItem("public_id") || ""}:${product?.serialNumber || "new"}`;
  const [initial] = useState(
    () =>
      drafts.get(key) || {
        form: initialProduct(product, params),
        gallery: product?.gallery || [],
        revision: product?.catalogRevision || 0,
      },
  );
  const [baseline, setBaseline] = useState(
    () => initial.baseline || { form: initial.form, gallery: initial.gallery },
  );
  const [form, setForm] = useState(initial.form);
  const [gallery, setGallery] = useState(initial.gallery);
  const [revision, setRevision] = useState(initial.revision);
  const [pendingOptions, setPendingOptions] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [familyBusy, setFamilyBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const dirty =
    uploading ||
    pendingOptions ||
    !same(form, baseline.form) ||
    !same(gallery, baseline.gallery);
  const busy = saving || uploading || familyBusy || pendingOptions;
  const filters = new URLSearchParams(params);
  filters.delete("serialNumber");
  const listPath = {
    pathname: routes.products.list.fullPath,
    search: filters.toString(),
  };
  useAdminNavigationGuard(dirty && !saving, t("catalog.unsaved"));
  useBeforeUnload((event) => {
    if (dirty) {
      event.preventDefault();
      event.returnValue = "";
    }
  });
  useEffect(() => {
    if (dirty) drafts.set(key, { form, gallery, baseline, revision });
    else drafts.delete(key);
  }, [key, dirty, form, gallery, baseline, revision]);
  useEffect(() => {
    if (!dirty) return;
    const url = window.location.href,
      state = window.history.state;
    function guard(event) {
      if (!window.confirm(t("catalog.unsaved"))) {
        event.stopImmediatePropagation();
        window.history.pushState(state, "", url);
      }
    }
    window.addEventListener("popstate", guard, true);
    return () => window.removeEventListener("popstate", guard, true);
  }, [dirty, t]);
  const change = (changes) => {
    setForm((previous) => ({ ...previous, ...changes }));
    setError("");
    setErrors({});
  };
  function back() {
    if (saving || uploading || familyBusy) return;
    if (dirty && !window.confirm(t("catalog.unsaved"))) return;
    drafts.delete(key);
    navigate(listPath);
  }
  async function save(intent) {
    if (lock.current || busy) return;
    if (
      intent === "draft" &&
      product?.status === "published" &&
      product?.isActive &&
      !window.confirm(t("catalog.draftConfirm"))
    )
      return;
    const invalid = {};
    if (!form.name.trim()) invalid.name = t("catalog.name");
    if (!form.productId.trim()) invalid.productId = t("catalog.productId");
    if (
      form.family &&
      !form.subFamily &&
      (!product?.serialNumber ||
        form.family !== baseline.form.family ||
        form.subFamily !== baseline.form.subFamily)
    )
      invalid.subFamily = t("admin.products.sub_family");
    if (
      form.prices.productPrice === "" ||
      !Number.isFinite(Number(form.prices.productPrice)) ||
      Number(form.prices.productPrice) < 0
    )
      invalid.price = t("catalog.price");
    if (Object.keys(invalid).length) {
      setErrors(invalid);
      setError(t("catalog.failed"));
      return;
    }
    const current = {
      ...form,
      ...(intent === "draft"
        ? { status: "draft", isActive: false }
        : intent === "publish"
          ? { status: "published", isActive: true }
          : intent === "hide"
            ? { isActive: false }
            : intent === "archive"
              ? { status: "archived", isActive: false }
              : {}),
    };
    const payload = {
      ...current,
      gallery,
      name: current.name.trim(),
      productId: current.productId.trim(),
      family: current.family || null,
      subFamily: current.subFamily || null,
      prices: {
        ...product?.prices,
        productPrice: Number(current.prices.productPrice),
      },
      tags: split(current.tags),
      finishes: split(current.finishes),
      applications: split(current.applications),
      specifications: current.specifications
        .filter((s) => s.label.trim() && s.value.trim())
        .map(({ label, value }) => ({ label, value })),
      documents: current.documents
        .filter((d) => d.title.trim() && d.url.trim())
        .map(({ title, url, type, language, addedAt }) => ({
          title,
          url,
          type,
          language,
          addedAt,
        })),
      relatedProducts: current.relatedProducts.map((p) => p._id || p),
      salesMode: current.isEcommerce ? "ecommerce" : "catalog",
    };
    try {
      if (current.variantSchemaVersion === 2)
        validateVariants(current.variantOptions, current.variantsV2, gallery);
      if (current.status === "published" && !readiness(payload).ready) {
        const missing = Object.entries(readiness(payload).required).filter(
          ([, valid]) => !valid,
        );
        setErrors(
          Object.fromEntries(
            missing.map(([field]) => [field, t(`catalog.${field}`)]),
          ),
        );
        setError(t("catalog.failed"));
        return;
      }
    } catch (err) {
      setError(err.message);
      return;
    }
    lock.current = true;
    setSaving(true);
    setError("");
    setErrors({});
    try {
      let response;
      if (product?.serialNumber) {
        const updates = Object.fromEntries(
          Object.entries(payload).filter(([field]) =>
            field === "gallery"
              ? !same(gallery, baseline.gallery)
              : !same(current[field], baseline.form[field]),
          ),
        );
        // The channel is sent only when the admin changes it, so an untouched
        // stored "both" product keeps its value.
        delete updates.salesMode;
        if ("isEcommerce" in updates) updates.salesMode = payload.salesMode;
        if ("family" in updates || "subFamily" in updates) {
          updates.family = payload.family;
          updates.subFamily = payload.subFamily;
        }
        if (
          ["variantSchemaVersion", "variantOptions", "variantsV2"].some(
            (field) => field in updates,
          )
        ) {
          updates.variantSchemaVersion = 2;
          updates.variantOptions = current.variantOptions;
          updates.variantsV2 = current.variantsV2;
        }
        if (Object.keys(updates).length)
          response = await updateProduct(product.serialNumber, {
            ...updates,
            ...(current.variantSchemaVersion === 2
              ? { catalogRevision: revision }
              : {}),
          });
        setRevision(response?.data?.catalogRevision ?? revision);
        setForm(current);
        setBaseline({ form: current, gallery });
        drafts.delete(key);
      } else {
        response = await createProduct(payload);
        drafts.delete(key);
        setBaseline({ form: current, gallery });
        if (response?.data?.serialNumber) {
          filters.set("serialNumber", response.data.serialNumber);
          navigate(
            {
              pathname: routes.products.edit.fullPath,
              search: filters.toString(),
            },
            { replace: true },
          );
        } else navigate(listPath, { replace: true });
      }
      toast.success(t("catalog.saved"));
    } catch (err) {
      const conflict = err.response?.status === 409;
      setError(
        conflict
          ? t("catalog.conflict")
          : err.response?.data?.message || t("catalog.failed"),
      );
      setErrors(err.response?.data?.fields || {});
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  return {
    form,
    change,
    gallery,
    setGallery,
    dirty,
    busy,
    saving,
    save,
    back,
    errors,
    error,
    setPendingOptions,
    setUploading,
    setFamilyBusy,
  };
}
