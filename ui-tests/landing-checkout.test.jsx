import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { I18nProvider } from "@/lib/i18n";
import Checkout from "@/components/landing/Checkout";
import { normalizePhone } from "@/components/landing/checkoutState";

const api = vi.hoisted(() => ({ commerce: vi.fn(), getWilayas: vi.fn(), getCommunes: vi.fn(), getOffices: vi.fn() }));
vi.mock("@/services/ecommerce", () => ({ commerce: api.commerce, guestRequest: signal => ({ signal }) }));
vi.mock("@/services/shipping/shippingServices", () => api);
const variant = { id: "wide-blue", available: true, maxQuantity: 8, options: { Size: "Wide", Color: "Blue" }, sku: "BW", price: 0 };
const product = { _id: "507f1f77bcf86cd799439011", name: "Shelf", variants: [variant], prices: { productPrice: 999 } };
const quote = { quoteFingerprint: "a".repeat(64), items: [{ unitPrice: 100 }], financials: { subtotal: 200, discount: 20, shippingFee: 50, total: 230 } };
const receipt = { orderNumber: "SW-TEST-0001", commercialStatus: "NEW", financials: quote.financials };
const error = (status, code) => ({ response: { status, data: { code } } });
const calls = path => api.commerce.mock.calls.filter(call => call[0] === path);
const track = vi.fn();
function contents(props = {}) {
  return <MemoryRouter><I18nProvider><Checkout product={product} variant={variant} quantity={2} track={track} {...props} /></I18nProvider></MemoryRouter>;
}
function change(label, value) { fireEvent.change(screen.getByLabelText(label), { target: { value } }); }
const submit = () => screen.getByRole("button", { name: "Place order" });
async function fill(method = "home") {
  await screen.findByText("North");
  change("Wilaya", "w1");
  await screen.findByText("Town");
  change("Commune", "c1");
  fireEvent.click(screen.getByRole("radio", { name: method === "home" ? "Home delivery" : "Pickup office" }));
  if (method === "home") change("Full address", "House 12");
  else {
    await screen.findByRole("option", { name: /Office A/ });
    fireEvent.change(screen.getByRole("combobox", { name: "Pickup office" }), { target: { value: "o1" } });
  }
  change("Full name", "Example Buyer");
  change("Phone", "(0550) 123-456");
  await screen.findByText(/230/);
}
beforeEach(() => {
  vi.resetAllMocks();
  localStorage.setItem("lang", "en");
  sessionStorage.clear();
  api.getWilayas.mockResolvedValue([{ code: "w1", name: "North" }, { code: "w2", name: "South" }]);
  api.getCommunes.mockResolvedValue([{ code: "c1", name: "Town", homeAvailable: true, stopDeskAvailable: true },
    { code: "c2", name: "Village", homeAvailable: false, stopDeskAvailable: false }]);
  api.getOffices.mockResolvedValue([{ code: "o1", name: "Office A", address: "Square" }]);
  api.commerce.mockImplementation(async path => path === "/quote" ? quote : receipt);
});
afterEach(cleanup);
describe("landing checkout", () => {
  it("uses server breakdown, normalized guest data, one exact item, and shows the confirmed receipt once", async () => {
    render(contents());
    await fill();
    fireEvent.focus(screen.getByLabelText("Phone"));
    fireEvent.focus(screen.getByLabelText("Full name"));
    expect(track.mock.calls.filter(([name]) => name === "landing_checkout_started")).toHaveLength(1);
    expect(screen.getByText(/−.*20/)).toBeTruthy();
    const button = submit();
    fireEvent.click(button); fireEvent.click(button);
    expect(await screen.findByText(receipt.orderNumber)).toBeTruthy();
    expect(calls("/checkout")).toHaveLength(1);
    expect(screen.getByText("North · Town")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "What happens next" })).toBeTruthy();
    expect(screen.getByText("On delivery")).toBeTruthy();
    const stored = Object.keys(sessionStorage).map((name) => sessionStorage.getItem(name)).join(" ");
    expect(stored).toContain(receipt.orderNumber);
    expect(stored).not.toMatch(/Example Buyer|550|House 12/);
    const [, , body, key] = calls("/checkout")[0];
    expect(body).toEqual({ items: [{ productId: product._id, variantId: variant.id, quantity: 2 }],
      delivery: { deliveryType: "home", wilayaCode: "w1", communeCode: "c1", address: "House 12" },
      expectedQuote: quote.quoteFingerprint, customer: { name: "Example Buyer", phone: "+213550123456" }, source: "landing", website: "" });
    expect(key).toMatch(/^[a-zA-Z0-9:_-]{16,200}$/);
    expect(track.mock.calls.filter(([name]) => name === "landing_checkout_succeeded")).toHaveLength(1);
    expect(JSON.stringify(track.mock.calls)).not.toMatch(/Example Buyer|House 12|550123456/);
    expect(sessionStorage.getItem("sanwater-landing-order:" + product._id)).not.toContain("House 12");
    expect(document.activeElement.textContent).toBe("Order received");
    cleanup();
    render(contents({ product: { ...product, variants: [] }, variant: null }));
    expect(screen.getByText(receipt.orderNumber)).toBeTruthy();
  });
  it("uses Stop Desk offices and invalidates the quote and method on destination changes", async () => {
    render(contents());
    await fill("stopDesk");
    const delivery = calls("/quote").at(-1)[2].delivery;
    expect(delivery).toEqual({ wilayaCode: "w1", communeCode: "c1", deliveryType: "stopDesk", officeCode: "o1" });
    change("Commune", "c2");
    expect(screen.queryByText(/230/)).toBeNull();
    expect(screen.queryByLabelText("Pickup office")).toBeNull();
    expect(screen.getByText("Delivery is unavailable in this commune.")).toBeTruthy();
    change("Wilaya", "w2");
    expect(screen.getByLabelText("Commune").value).toBe("");
  });
  it("ignores slow location responses after a wilaya change and retries failed loads", async () => {
    let release;
    api.getCommunes.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }))
      .mockRejectedValueOnce(error(503)).mockResolvedValueOnce([{ code: "fresh", name: "New town", homeAvailable: true }]);
    render(contents());
    await screen.findByText("North"); change("Wilaya", "w1");
    await waitFor(() => expect(release).toBeTypeOf("function"));
    change("Wilaya", "w2");
    await screen.findByText("Destinations could not be loaded.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText("New town");
    await act(async () => release([{ code: "old", name: "Old town" }]));
    expect(screen.queryByText("Old town")).toBeNull();
    change("Commune", "fresh");
    expect(screen.getByRole("radio", { name: "Home delivery" }).checked).toBe(true);
    expect(screen.queryByRole("radio", { name: "Pickup office" })).toBeNull();
  });
  it("validates phone and address inline, and does not quote invalid quantity or incomplete variants", async () => {
    const view = render(contents());
    await fill();
    change("Phone", "123"); change("Full address", "1");
    fireEvent.click(submit());
    expect(screen.getByText("Enter a valid Algerian phone number.")).toBeTruthy();
    expect(screen.getByText(/Enter a complete address/)).toBeTruthy();
    expect(document.activeElement.id).toBe("address");
    expect(calls("/checkout")).toHaveLength(0);
    change("Full address", "House 12"); view.rerender(contents({ quantity: null }));
    expect(submit().disabled).toBe(true);
    view.rerender(contents({ variant: null }));
    expect(screen.queryByText(/230/)).toBeNull();
    expect(submit().disabled).toBe(true);
  });
  it("discards an old quote when the selected variant changes", async () => {
    const view = render(contents());
    await fill();
    let release;
    api.commerce.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
    view.rerender(contents({ quantity: 3 }));
    expect(screen.queryByText(/230/)).toBeNull();
    await waitFor(() => expect(release).toBeTypeOf("function"));
    view.rerender(contents({ variant: { ...variant, id: "other" } }));
    await screen.findByText(/230/);
    await act(async () => release({ ...quote, financials: { ...quote.financials, total: 9999 } }));
    expect(screen.queryByText(/9,999/)).toBeNull();
    expect(calls("/quote").at(-1)[2].items[0].variantId).toBe("other");
  });
  it("requires a new click after a stale quote and key changes for the new fingerprint", async () => {
    let revision = 0;
    api.commerce.mockImplementation(async path => {
      if (path === "/quote") return revision ? { ...quote, quoteFingerprint: "b".repeat(64), financials: { ...quote.financials, total: 345 } } : quote;
      if (!revision++) throw error(409, "STALE_CHECKOUT_QUOTE");
      return receipt;
    });
    render(contents());
    await fill(); fireEvent.click(submit());
    await screen.findByText(/Review the new total/);
    expect(screen.queryByText(/230/)).toBeNull();
    await screen.findByText(/345/);
    expect(calls("/checkout")).toHaveLength(1);
    fireEvent.click(submit());
    await screen.findByText(receipt.orderNumber);
    const [first, second] = calls("/checkout");
    expect(first[3]).not.toEqual(second[3]);
    expect(second[2].expectedQuote).toBe("b".repeat(64));
  });
  it("recovers a lost response after reload even when the selected variant has sold out", async () => {
    render(contents());
    await fill();
    api.commerce.mockRejectedValueOnce(new Error("timeout"));
    fireEvent.click(submit());
    await screen.findByText(/Confirmation has not arrived/);
    cleanup();
    render(contents({ product: { ...product, variants: [] }, variant: null }));
    api.commerce.mockRejectedValueOnce(error(429));
    fireEvent.click(screen.getByRole("button", { name: "Check my order" }));
    await screen.findByText(/Too many requests/);
    fireEvent.click(screen.getByRole("button", { name: "Check my order" }));
    await screen.findByText(receipt.orderNumber);
    const posted = calls("/checkout");
    expect(posted).toHaveLength(3);
    expect(posted[0].slice(2,4)).toEqual(posted[1].slice(2,4));
    expect(posted[0].slice(2,4)).toEqual(posted[2].slice(2,4));
  });
  it.each([
    [503, "CHECKOUT_DISABLED", "Ordering is temporarily unavailable."],
    [429, "", "Too many requests."],
    [409, "OUT_OF_STOCK", "Availability changed."],
    [409, "IDEMPOTENCY_CONFLICT", "This attempt is linked"],
  ])("handles %i %s without reporting success or rotating keys automatically", async (status, code, message) => {
    const refresh = vi.fn();
    render(contents({ onAvailabilityChange: refresh }));
    await fill();
    api.commerce.mockRejectedValueOnce(error(status, code));
    fireEvent.click(submit());
    await screen.findByText(text => text.startsWith(message));
    expect(calls("/checkout")).toHaveLength(1);
    expect(screen.queryByText(receipt.orderNumber)).toBeNull();
    if (code === "OUT_OF_STOCK") expect(refresh).toHaveBeenCalledOnce();
    if (code === "IDEMPOTENCY_CONFLICT") expect(screen.queryByRole("button", { name: /order/i })).toBeNull();
  });
  it("accepts the backend's Algerian mobile, landline and IP phone formats", () => {
    for (const number of ["0550 123 456", "+213 (0)550123456", "00213-550-123-456", "550123456"])
      expect(normalizePhone(number)).toBe("+213550123456");
    expect(normalizePhone("021123456")).toBe("+21321123456");
    expect(normalizePhone("0961123456")).toBe("+213961123456");
    expect(normalizePhone("abc")).toBeNull();
  });
});
