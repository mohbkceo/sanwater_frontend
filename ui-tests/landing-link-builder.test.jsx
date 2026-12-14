import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { I18nProvider } from "@/lib/i18n";
import {
  SHARE_PRESETS, buildLandingUrl, landingPageUrl, landingReadiness, normalizeToken, trackingParameters,
} from "@/lib/landingLinks";
import LandingProductLinkBuilder from "@/components/products/LandingProductLinkBuilder";
import ProductRow from "@/components/products/ProductRow";
import ProductCard from "@/components/products/ProductCard";

const api = vi.hoisted(() => ({ getLandingProduct: vi.fn(), commerce: vi.fn(), updateProduct: vi.fn() }));
vi.mock("@/services/ecommerce", () => ({ getLandingProduct: api.getLandingProduct, commerce: api.commerce, guestRequest: (signal) => ({ signal }) }));
vi.mock("@/services/products/productServices", () => ({ updateProduct: api.updateProduct }));
vi.mock("@/hooks/usePermissions", () => ({ usePermissions: () => ({ can: () => true }) }));

const ORIGIN = "https://www.sanwater-dz.test";
const ready = {
  _id: "p1", serialNumber: "SW-EXAMPLE-001", name: "Mitigeur Arc", productId: "ARC-1", isActive: true, status: "published",
  salesMode: "ecommerce", isEcommerce: true, gallery: ["https://res.cloudinary.com/demo/arc.jpg"], prices: { productPrice: 12500 },
  commerce: { published: true, variants: [{ id: "v1", sku: "ARC-B", enabled: true, price: null, trackStock: false, quantity: 0, options: { Color: "Black" } }] },
};
const presets = {
  instagram_ads: ["instagram", "paid_social"], instagram_organic: ["instagram", "organic_social"],
  facebook_ads: ["facebook", "paid_social"], facebook_organic: ["facebook", "organic_social"],
  tiktok_ads: ["tiktok", "paid_social"], tiktok_organic: ["tiktok", "organic_social"],
  google_search_ads: ["google", "cpc"], whatsapp: ["whatsapp", "messaging"], qr_code: ["qr_code", "offline"],
  email: ["email", "email"], influencer: ["influencer", "influencer"],
};

function renderBuilder(product = ready, props = {}) {
  return render(<MemoryRouter><I18nProvider>
    <LandingProductLinkBuilder product={product} editTo="/edit?serialNumber=x" onClose={vi.fn()} {...props} />
  </I18nProvider></MemoryRouter>);
}
const preset = (name) => fireEvent.click(screen.getByRole("radio", { name: new RegExp(`^${name}`) }));
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const copyButton = () => screen.getByRole("button", { name: /Copy Landing Page URL|Link copied/ });

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("VITE_PUBLIC_SITE_ORIGIN", ORIGIN);
  localStorage.setItem("lang", "en");
  HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function close() { this.removeAttribute("open"); };
  api.getLandingProduct.mockResolvedValue({ _id: "p1" });
  api.commerce.mockResolvedValue({ checkoutEnabled: true });
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

describe("landing link generation", () => {
  it("maps every share preset to consistent UTM source and medium values", () => {
    for (const [id, [source, medium]] of Object.entries(presets)) {
      const { valid, values } = trackingParameters({ presetId: id, campaign: "Summer Promotion" });
      expect(valid, id).toBe(true);
      expect([values.utm_source, values.utm_medium], id).toEqual([source, medium]);
    }
    expect(SHARE_PRESETS.map((item) => item.id)).toEqual([...Object.keys(presets), "custom"]);
  });

  it("normalizes campaign and content names into readable URL tokens", () => {
    expect(normalizeToken("Summer Promotion")).toBe("summer_promotion");
    expect(normalizeToken("  Été 2026 !! Black-Friday ")).toBe("ete_2026_black_friday");
    expect(normalizeToken("Reel 01")).toBe("reel_01");
    expect(normalizeToken("عرض الصيف")).toBe("عرض_الصيف");
    expect(normalizeToken("x".repeat(140), 100)).toHaveLength(100);
    expect(trackingParameters({ presetId: "email", campaign: "!!!" }).errors).toEqual(["campaign"]);
    expect(trackingParameters({ campaign: "Launch" }).errors).toEqual(["preset"]);
  });

  it("validates custom sources and only accepts listed traffic types", () => {
    expect(trackingParameters({ presetId: "custom", customSource: "Partner Site", customMedium: "referral", campaign: "Launch" }).values)
      .toMatchObject({ utm_source: "partner_site", utm_medium: "referral" });
    expect(trackingParameters({ presetId: "custom", customSource: "  ", customMedium: "referral", campaign: "Launch" }).errors).toEqual(["customSource"]);
    expect(trackingParameters({ presetId: "custom", customSource: "sms", customMedium: "anything&x=1", campaign: "Launch" }).errors).toEqual(["customMedium"]);
  });

  it("builds an encoded URL on the configured public origin with ordered, unique parameters", () => {
    const tracking = trackingParameters({ presetId: "google_search_ads", campaign: "November Campaign", content: "Ad B", term: "Robinet Cuisine", utmId: "CMP-42" });
    const url = buildLandingUrl("SW 01/é", tracking.params);
    expect(url).toBe(`${ORIGIN}/products/landing_product/SW%2001%2F%C3%A9?utm_source=google&utm_medium=cpc&utm_campaign=november_campaign&utm_content=ad_b&utm_term=robinet_cuisine&utm_id=cmp-42`);
    const parsed = new URL(url);
    expect(parsed.searchParams.getAll("utm_source")).toHaveLength(1);
    expect(landingPageUrl("SW-EXAMPLE-001")).toBe(`${ORIGIN}/products/landing_product/SW-EXAMPLE-001`);
    window.history.pushState({}, "", "/sanwater/admins/secure/products?utm_source=stale&utm_campaign=old#x");
    expect(buildLandingUrl("SW-EXAMPLE-001", trackingParameters({ presetId: "whatsapp", campaign: "Launch" }).params))
      .toBe(`${ORIGIN}/products/landing_product/SW-EXAMPLE-001?utm_source=whatsapp&utm_medium=messaging&utm_campaign=launch`);
    window.history.pushState({}, "", "/");
  });

  it("derives readiness from real product data without treating a zero price as missing", () => {
    expect(landingReadiness(ready).ready).toBe(true);
    const zero = { ...ready, prices: {}, commerce: { ...ready.commerce, variants: [{ ...ready.commerce.variants[0], price: 0 }] } };
    expect(landingReadiness(zero).ready).toBe(true);
    const failing = (product) => landingReadiness(product).checks.filter((check) => !check.ok).map((check) => check.id);
    expect(failing({ ...ready, isActive: false })).toEqual(["active"]);
    expect(failing({ ...ready, salesMode: undefined })).toEqual(["channel"]);
    expect(failing({ ...ready, commerce: { ...ready.commerce, published: false } })).toEqual(["published"]);
    expect(failing({ ...ready, prices: {} })).toEqual(["prices"]);
    expect(failing({ ...ready, gallery: [] })).toEqual(["content"]);
    const soldOut = { ...ready, commerce: { ...ready.commerce, variants: [{ ...ready.commerce.variants[0], trackStock: true, quantity: 0 }] } };
    expect(failing(soldOut)).toEqual(["stock"]);
    expect(landingReadiness(soldOut).ready).toBe(true);
  });
});

describe("Get Landing Product builder", () => {
  it("guides a non-technical admin from preset to a copied campaign URL", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    renderBuilder();
    expect(screen.getByRole("heading", { name: "Get Landing Product" })).toBeTruthy();
    expect(screen.getByText("Mitigeur Arc")).toBeTruthy();
    expect(screen.getByText("SW-EXAMPLE-001")).toBeTruthy();
    expect(await screen.findByText("Ready to share")).toBeTruthy();
    expect(screen.queryByText(/utm_/)).toBeNull();
    expect(copyButton().disabled).toBe(true);

    preset("Instagram Ads");
    type("Campaign name", "Summer Promotion");
    type("Content / Ad placement", "Reel 01");
    const expected = `${ORIGIN}/products/landing_product/SW-EXAMPLE-001?utm_source=instagram&utm_medium=paid_social&utm_campaign=summer_promotion&utm_content=reel_01`;
    expect(screen.getByLabelText("Generated link").value).toBe(expected);
    expect(screen.getByRole("link", { name: /Landing page preview/ }).getAttribute("href")).toBe(`${ORIGIN}/products/landing_product/SW-EXAMPLE-001`);

    fireEvent.click(copyButton());
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expected));
    expect(await screen.findByRole("button", { name: /Link copied/ })).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.queryByText(/Couldn't copy/)).toBeNull();
    // Nothing is persisted: only the read-only public lookup and settings were requested.
    expect(api.commerce.mock.calls.every(([path, method]) => path === "/settings" && method === "get")).toBe(true);
    expect(api.updateProduct).not.toHaveBeenCalled();
  });

  it("keeps advanced options closed by default and adds the search keyword for Google", async () => {
    renderBuilder();
    await screen.findByText("Ready to share");
    expect(screen.getByText("More tracking options").closest("details").open).toBe(false);
    preset("Google Search Ads");
    type("Campaign name", "Black Friday");
    type("Search keyword", "Mitigeur noir");
    fireEvent.click(screen.getByText("More tracking options"));
    type("Campaign ID", "120208");
    expect(screen.getByLabelText("Generated link").value).toContain("utm_source=google&utm_medium=cpc&utm_campaign=black_friday&utm_term=mitigeur_noir&utm_id=120208");
  });

  it("uses the selection fallback and never claims success when copying is refused", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
    document.execCommand = vi.fn(() => false);
    renderBuilder();
    await screen.findByText("Ready to share");
    preset("WhatsApp");
    type("Campaign name", "Launch");
    fireEvent.click(copyButton());
    expect(await screen.findByText(/Couldn't copy automatically/)).toBeTruthy();
    expect(document.execCommand).toHaveBeenCalledWith("copy");
    expect(screen.queryByRole("button", { name: /Link copied/ })).toBeNull();

    document.execCommand = vi.fn(() => true);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
    fireEvent.click(copyButton());
    expect(await screen.findByRole("button", { name: /Link copied/ })).toBeTruthy();
  });

  it("explains what is missing for an unready product and never builds a purchase link", async () => {
    api.getLandingProduct.mockRejectedValue({ response: { status: 404 } });
    const draft = { ...ready, isActive: false, salesMode: "catalog", isEcommerce: false, commerce: { published: false, variants: [] } };
    renderBuilder(draft);
    expect(screen.getByText("Not ready yet")).toBeTruthy();
    expect(screen.getByText("Turn on “Active product” in the product editor.")).toBeTruthy();
    expect(screen.getByText("Enable online sales in the product editor, then save.")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Edit product/ }).getAttribute("href")).toBe("/edit?serialNumber=x");
    preset("Email");
    type("Campaign name", "Newsletter");
    expect(screen.queryByLabelText("Generated link")?.tagName).not.toBe("TEXTAREA");
    expect(screen.getByText(/checklist is complete/)).toBeTruthy();
    expect(copyButton().disabled).toBe(true);
    expect(screen.queryByRole("link", { name: /Landing page preview/ })).toBeNull();
    expect(api.updateProduct).not.toHaveBeenCalled();
    expect(draft.isActive).toBe(false);
  });

  it("trusts the server when the saved product looks ready but its landing page is not public", async () => {
    api.getLandingProduct.mockRejectedValue({ response: { status: 404 } });
    renderBuilder();
    expect(await screen.findByText(/isn't reachable yet/)).toBeTruthy();
    preset("QR Code");
    type("Campaign name", "Showroom");
    expect(copyButton().disabled).toBe(true);
  });

  it("warns when checkout is switched off on the server", async () => {
    api.commerce.mockResolvedValue({ checkoutEnabled: false });
    renderBuilder();
    expect(await screen.findByText(/checkout is switched off/i)).toBeTruthy();
  });
});

describe("product action menus", () => {
  const renderRow = (product) => render(<MemoryRouter><I18nProvider><table><tbody>
    <ProductRow product={product} editTo="/edit" canManage onDelete={vi.fn()} onToggle={vi.fn()} />
  </tbody></table></I18nProvider></MemoryRouter>);

  it("opens the builder from the product list menu and drops the direct landing copy", async () => {
    renderRow(ready);
    fireEvent.click(screen.getByLabelText(/actions/i));
    expect(screen.queryByRole("button", { name: "Copy product link" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Get Landing Product" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("SW-EXAMPLE-001")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("product cards expose Edit, Get Landing Product and Delete without a hardcoded site URL", async () => {
    const { container } = render(<MemoryRouter><I18nProvider><ProductCard product={ready} /></I18nProvider></MemoryRouter>);
    expect(container.innerHTML).not.toContain("sanwater-dz.com");
    fireEvent.click(screen.getByLabelText(/more product actions/i));
    const items = ["Edit product", "Get Landing Product", "Delete product"];
    for (const name of items) expect(screen.getByRole("button", { name: new RegExp(name, "i") })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Get Landing Product/ }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });
});
