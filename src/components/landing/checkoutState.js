import { useEffect, useState } from "react";
import { commerce, guestRequest } from "@/services/ecommerce";
import { getWilayas, getCommunes, getOffices } from "@/services/shipping/shippingServices";

// Mirrors the customer normalizer in server/src/services/ecommerce/domain.js.
export function normalizePhone(value) {
  let digits = value.replace(/[\s().-]/g, "").replace(/^(?:\+213|00213)0?/, "0");
  if (!digits.startsWith("0")) digits = "0" + digits;
  return /^0(?:[567]\d{8}|[234]\d{7}|9(?:61|82)\d{6})$/.test(digits)
    ? "+213" + digits.slice(1) : null;
}

export function checkoutIssue(error, submitting = false) {
  const status = error?.response?.status ?? error?.status;
  const { code, message = "" } = error?.response?.data || {};
  if (code === "IDEMPOTENCY_CONFLICT") return "conflict";
  if (["OUT_OF_STOCK", "PRODUCT_UNAVAILABLE", "VARIANT_UNAVAILABLE"].includes(code) || /stock|enabled variant|not available for sale/i.test(message)) return "stock";
  if (code === "STALE_CHECKOUT_QUOTE" || /expectedQuote|fingerprint/i.test(message) || status === 409) return "stale";
  if (code === "SHIPPING_UNAVAILABLE" || code === "INVALID_SHIPPING") return "shippingError";
  if (/Algerian phone/i.test(message)) return "phoneError";
  if (status === 429) return "limited";
  if (code === "CHECKOUT_DISABLED" || code === "TRANSACTIONS_REQUIRED" || status === 503) return "disabled";
  if (!status || status === 408 || status >= 500) return submitting ? "uncertain" : "quoteError";
  return submitting ? "invalid" : "quoteError";
}

const fetchers = {
  wilayas: (_, config) => getWilayas(config),
  communes: ([wilaya], config) => getCommunes(wilaya, config),
  offices: ([wilaya, commune], config) => getOffices(wilaya, commune, config),
  quote: (cart, config) => commerce("/quote", "post", cart, undefined, config),
};

// Key the rendered result as well as the effect, so an earlier destination or
// price is never shown in the render before the new effect runs.
export function useCheckoutResource(kind, args) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const key = args ? JSON.stringify([args, revision]) : "";
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const [input] = JSON.parse(key);
        const data = await fetchers[kind](input, guestRequest(controller.signal));
        if (!controller.signal.aborted) setResult({ key, data });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ key, error: checkoutIssue(error) });
      }
    }, kind === "quote" ? 250 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [kind, key]);
  return {
    data: key && result?.key === key ? result.data : null,
    error: key && result?.key === key ? result.error : null,
    loading: Boolean(key && result?.key !== key),
    retry: () => setRevision(v => v + 1),
  };
}

// A tab can reload between the POST and its response. Only the in-flight
// request is kept for exact replay. The receipt immediately replaces its PII.
const volatile = new Map();
export function readAttempt(storageKey) {
  try { return JSON.parse(sessionStorage.getItem(storageKey)) || volatile.get(storageKey); }
  catch { return volatile.get(storageKey); }
}
export function saveAttempt(storageKey, value) {
  try {
    if (value) sessionStorage.setItem(storageKey, JSON.stringify(value));
    else sessionStorage.removeItem(storageKey);
    volatile.delete(storageKey);
  } catch {
    if (value) volatile.set(storageKey, value);
    else volatile.delete(storageKey);
  }
}
