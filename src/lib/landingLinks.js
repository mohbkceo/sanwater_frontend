import { publicSiteUrl } from "./publicLinks";

// One authoritative place for product landing URLs and campaign tagging.
// Nothing here is persisted: the campaign lives in the URL's UTM values and
// the existing analytics session records it when a visitor opens the link.

export const LANDING_PATH = "/products/landing_product/";

// Friendly share destinations mapped to consistent utm_source / utm_medium
// values. The server classifies each pair into a channel
// (server/src/services/analytics/tracking.js classifyChannel).
export const SHARE_PRESETS = Object.freeze([
  { id: "instagram_ads", source: "instagram", medium: "paid_social", icon: "ads" },
  { id: "instagram_organic", source: "instagram", medium: "organic_social", icon: "social" },
  { id: "facebook_ads", source: "facebook", medium: "paid_social", icon: "ads" },
  { id: "facebook_organic", source: "facebook", medium: "organic_social", icon: "social" },
  { id: "tiktok_ads", source: "tiktok", medium: "paid_social", icon: "ads" },
  { id: "tiktok_organic", source: "tiktok", medium: "organic_social", icon: "social" },
  { id: "google_search_ads", source: "google", medium: "cpc", icon: "search", search: true },
  { id: "whatsapp", source: "whatsapp", medium: "messaging", icon: "message" },
  { id: "qr_code", source: "qr_code", medium: "offline", icon: "qr" },
  { id: "email", source: "email", medium: "email", icon: "email" },
  { id: "influencer", source: "influencer", medium: "influencer", icon: "creator" },
  { id: "custom", custom: true, icon: "custom" },
]);

// Traffic types offered for a custom source. Values match the server's
// channel rules, so custom links still land in a meaningful channel.
export const CUSTOM_MEDIUMS = Object.freeze([
  "referral", "paid_social", "organic_social", "cpc", "display", "email",
  "messaging", "offline", "affiliate", "influencer",
]);

export const LIMITS = Object.freeze({ source: 60, campaign: 100, content: 100, term: 100, utmId: 100 });

// Readable, URL-safe token: lowercase letters and digits from any script,
// accents removed, every other run of characters becomes one underscore.
// "Summer Promotion" -> "summer_promotion", "Été 2026!" -> "ete_2026".
export function normalizeToken(value, max = 100, keep = "") {
  const other = new RegExp(`[^\\p{L}\\p{N}${keep}]+`, "gu");
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(other, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, max)
    .replace(/_+$/g, "");
}
const normalizeId = (value) => normalizeToken(value, LIMITS.utmId, "\\-");

export function presetById(id) {
  return SHARE_PRESETS.find((preset) => preset.id === id) || null;
}

// Turns the builder's form state into ordered UTM parameters, or reports
// what is missing. `errors` holds field names, never user-entered text.
export function trackingParameters({ presetId, customSource = "", customMedium = "", campaign = "", content = "", term = "", utmId = "" } = {}) {
  const preset = presetById(presetId);
  const errors = [];
  let source = "";
  let medium = "";
  if (!preset) errors.push("preset");
  else if (preset.custom) {
    source = normalizeToken(customSource, LIMITS.source);
    medium = CUSTOM_MEDIUMS.includes(customMedium) ? customMedium : "";
    if (!source) errors.push("customSource");
    if (!medium) errors.push("customMedium");
  } else {
    ({ source, medium } = preset);
  }
  const values = {
    utm_source: source,
    utm_medium: medium,
    utm_campaign: normalizeToken(campaign, LIMITS.campaign),
    utm_content: normalizeToken(content, LIMITS.content),
    utm_term: normalizeToken(term, LIMITS.term),
    utm_id: normalizeId(utmId),
  };
  if (!values.utm_campaign) errors.push("campaign");
  const params = Object.entries(values).filter(([, value]) => value);
  return { valid: errors.length === 0, errors, params, values };
}

// Clean landing page URL: configured public origin, encoded serial number,
// no query string or fragment carried over from anywhere.
export function landingPageUrl(serialNumber) {
  if (typeof serialNumber !== "string" || !serialNumber.trim()) throw new Error("Serial number required");
  const url = new URL(publicSiteUrl(LANDING_PATH + encodeURIComponent(serialNumber)));
  url.search = "";
  url.hash = "";
  return url.href;
}

export function buildLandingUrl(serialNumber, params = []) {
  const url = new URL(landingPageUrl(serialNumber));
  for (const [key, value] of params) url.searchParams.set(key, value);
  return url.href;
}

const COMMERCE_MODES = ["ecommerce", "both"];
export const isCommerceEnabled = (product) =>
  Boolean(product && (COMMERCE_MODES.includes(product.salesMode) || product.isEcommerce === true));

// Mirrors the server's sale-eligibility contract (domain.priceItem and
// GET /ecommerce/products/:reference) using the admin product record.
// `required` checks block link generation; `stock` is advisory.
export function landingReadiness(product = {}) {
  const variants = (product.commerce?.variants || []).filter((variant) => variant.enabled);
  const basePrice = product.prices?.productPrice;
  const priced = (variant) => {
    const price = variant.price ?? basePrice;
    return typeof price === "number" && Number.isFinite(price) && price >= 0;
  };
  const checks = [
    { id: "active", ok: product.isActive === true },
    { id: "channel", ok: COMMERCE_MODES.includes(product.salesMode) },
    { id: "published", ok: product.commerce?.published === true },
    { id: "variants", ok: variants.length > 0 },
    { id: "prices", ok: variants.length > 0 && variants.every(priced) },
    { id: "content", ok: Boolean(String(product.name || "").trim()) && (product.gallery || []).length > 0 },
    { id: "stock", ok: variants.some((variant) => !variant.trackStock || variant.quantity > 0), advisory: true },
  ];
  return { ready: checks.every((check) => check.ok || check.advisory), checks };
}
