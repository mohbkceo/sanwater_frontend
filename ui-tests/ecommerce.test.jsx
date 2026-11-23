import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { I18nProvider } from "../src/lib/i18n";
import OrderForm from "../src/components/ecommerce/OrderForm";
import { commerceTranslations } from "../src/lib/i18n_commerce";
const mocks = vi.hoisted(() => ({
  api: vi.fn(),
  permissions: vi.fn(() => ({ can: () => false })),
}));
vi.mock("../src/services/ecommerce", () => ({ commerce: mocks.api }));
vi.mock("../src/hooks/usePermissions", () => ({
  usePermissions: mocks.permissions,
}));
vi.mock("../src/services/shipping/shippingServices", () => ({
  getWilayas: async () => [{ code: "16", name: "Alger" }],
  getCommunes: async () => [{ code: "01", name: "Centre" }],
  getOffices: async () => [{ code: "A", name: "Bureau A" }],
}));
const product = {
  _id: "507f1f77bcf86cd799439011",
  name: "Shelf",
  variants: [
    {
      id: "black-60",
      sku: "SH-B60",
      options: { Color: "Black", Size: "60" },
      available: true,
    },
    {
      id: "grey-60",
      sku: "SH-G60",
      options: { Color: "Grey", Size: "60" },
      available: false,
    },
  ],
};
const quote = {
  quoteFingerprint: "a".repeat(64),
  financials: { subtotal: 100, discount: 10, shippingFee: 300, total: 390 },
  items: [{ unitPrice: 100, discount: 10, lineTotal: 90 }],
};
beforeEach(() => {
  mocks.api.mockReset();
  mocks.permissions.mockClear();
  localStorage.clear();
  sessionStorage.clear();
  mocks.api.mockImplementation(async (path) =>
    path === "/quote"
      ? quote
      : { orderNumber: "SW-2026-0000001", financials: quote.financials },
  );
});
afterEach(cleanup);
function mount(lang = "fr") {
  localStorage.setItem("lang", lang);
  return render(
    <MemoryRouter>
      <I18nProvider>
        <main className="commerce">
          <OrderForm product={product} />
        </main>
      </I18nProvider>
    </MemoryRouter>,
  );
}
async function fill(lang = "fr") {
  const t = commerceTranslations[lang];
  fireEvent.change(screen.getByLabelText(t.variant), {
    target: { value: "black-60" },
  });
  fireEvent.change(screen.getByLabelText(t.name), {
    target: { value: "Test Buyer" },
  });
  fireEvent.change(screen.getByLabelText(t.phone), {
    target: { value: "0550123456" },
  });
  await screen.findByText("Alger");
  fireEvent.change(screen.getByLabelText(t.wilaya), {
    target: { value: "16" },
  });
  await screen.findByText("Centre");
  fireEvent.change(screen.getByLabelText(t.commune), {
    target: { value: "01" },
  });
  fireEvent.change(screen.getByLabelText(t.address), {
    target: { value: "123 Rue Exemple" },
  });
  return t;
}
describe("public e-commerce checkout", () => {
  it("quotes on server, sends exact variant and idempotency key, and displays safe reference", async () => {
    mount();
    const t = await fill();
    expect(screen.getByRole("button", { name: t.place }).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: t.review }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: t.place }).disabled).toBe(
        false,
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: t.place }));
    expect(await screen.findByText("SW-2026-0000001")).toBeTruthy();
    const checkout = mocks.api.mock.calls.find((c) => c[0] === "/checkout");
    expect(checkout[2]).toMatchObject({
      items: [{ productId: product._id, variantId: "black-60", quantity: 1 }],
      expectedQuote: quote.quoteFingerprint,
      source: "landing",
    });
    expect(checkout[3]).toMatch(/^[0-9a-f-]{36}$/);
    expect(mocks.permissions).not.toHaveBeenCalled();
  });
  it("invalidates reviewed total after quantity changes and disables unavailable variants", async () => {
    mount();
    const t = await fill();
    expect(screen.getByRole("option", { name: /Grey/ }).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: t.review }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: t.place }).disabled).toBe(
        false,
      ),
    );
    fireEvent.change(screen.getByLabelText(t.quantity), {
      target: { value: 2 },
    });
    expect(screen.getByRole("button", { name: t.place }).disabled).toBe(true);
  });
  it("handles stale checkout with a new review and keeps Arabic direction and labels", async () => {
    mocks.api.mockImplementation(async (path) => {
      if (path === "/checkout") {
        const e = new Error("Prices changed");
        e.response = { status: 409, data: { message: "Prices changed" } };
        throw e;
      }
      return quote;
    });
    mount("ar");
    const t = await fill("ar");
    expect(document.documentElement.dir).toBe("rtl");
    fireEvent.click(screen.getByRole("button", { name: t.review }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: t.place }).disabled).toBe(
        false,
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: t.place }));
    await screen.findByRole("alert");
    expect(screen.getByRole("button", { name: t.place }).disabled).toBe(true);
    expect(
      mocks.api.mock.calls.filter((c) => c[0] === "/checkout"),
    ).toHaveLength(1);
  });
  it("contains the same complete FR/AR translation vocabulary", () => {
    expect(Object.keys(commerceTranslations.ar).sort()).toEqual(
      Object.keys(commerceTranslations.fr).sort(),
    );
    expect(
      Object.values(commerceTranslations.ar).every(
        (v) => typeof v === "string" && v.length > 0,
      ),
    ).toBe(true);
  });
});
// The standalone "simplified product editor" (ecommerce/Products.jsx) that
// this suite used to cover here has been retired — the E-commerce workspace
// now reuses the real product catalog (ProductForm.jsx, covered by
// ui-tests/product-form.test.jsx) instead of a separate duplicate editor.
// See §4 of the admin UI/UX restructuring plan.
