import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { I18nProvider } from "../src/lib/i18n";
import ProductsList from "../src/routes/sanwatergroup/products/ProductsList";
import ShippingPricesPage from "../src/routes/sanwatergroup/products/ShippingPricesPage";
import ProductEngagementReport from "../src/components/products/admin/ProductEngagementReport";
import CommerceAnalytics from "../src/routes/sanwatergroup/ecommerce/CommerceAnalytics";
import { commerce } from "../src/services/ecommerce";
import { productPublicLink } from "../src/lib/productPublicLink";
const mocks = vi.hoisted(() => ({
  getProducts: vi.fn(),
  getFamilies: vi.fn(),
  duplicateProduct: vi.fn(),
  bulkUpdateProducts: vi.fn(),
  getAdminShipping: vi.fn(),
  saveWilaya: vi.fn(),
  saveBulkShipping: vi.fn(),
  getCatalogHealth: vi.fn(),
  fetchDomain: vi.fn(),
  permissions: [],
}));
vi.mock("../src/services/products/productServices", () => ({
  ...mocks,
  updateProduct: vi.fn(),
  deleteProduct: vi.fn(),
}));
vi.mock("../src/services/products/familyServices", () => ({
  getFamilies: mocks.getFamilies,
}));
vi.mock("../src/services/shipping/shippingServices", () => ({
  getAdminShipping: mocks.getAdminShipping,
  saveWilaya: mocks.saveWilaya,
  saveBulkShipping: mocks.saveBulkShipping,
}));
vi.mock("../src/services/analytics/analytics", () => ({
  fetchDomain: mocks.fetchDomain,
}));
vi.mock("../src/hooks/usePermissions", () => ({
  usePermissions: () => ({
    can: (permission) =>
      (Array.isArray(permission) ? permission : [permission]).some((p) =>
        mocks.permissions.includes(p),
      ),
  }),
}));
vi.mock("../src/components/dashboard/intelligence/Charts", () => ({
  ColumnChart: ({ rows, title }) => (
    <div data-testid="chart">
      {title}:{rows.length}
    </div>
  ),
  TimeSeriesChart: () => null,
  DistributionChart: () => null,
}));
vi.mock("../src/services/ecommerce", () => ({ commerce: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const product = {
  _id: "p1",
  serialNumber: "serial-one",
  name: "Shower column",
  productId: "SC-1",
  prices: { productPrice: 100 },
  catalogRevision: 2,
  status: "draft",
  isActive: false,
  isEcommerce: true,
};
const wilaya = {
  code: "16",
  name: "Alger",
  homePrice: 500,
  stopDeskPrice: 350,
  homeEnabled: true,
  stopDeskEnabled: true,
  communes: [
    {
      code: "01",
      name: "Centre",
      homePrice: null,
      stopDeskPrice: 0,
      homeEnabled: true,
      stopDeskEnabled: true,
      offices: [],
    },
    {
      code: "02",
      name: "Airport",
      homePrice: 600,
      stopDeskPrice: null,
      homeEnabled: false,
      stopDeskEnabled: true,
      offices: [],
    },
  ],
};
function Path() {
  const location = useLocation();
  return (
    <output data-testid="path">
      {location.pathname}
      {location.search}
    </output>
  );
}
function mount(element, path = "/") {
  return render(
    <I18nProvider>
      <MemoryRouter initialEntries={[path]}>
        {element}
        <Path />
      </MemoryRouter>
    </I18nProvider>,
  );
}
beforeEach(() => {
  localStorage.setItem("lang", "en");
  mocks.permissions = ["products.manage", "analytics.products.view"];
  mocks.getFamilies.mockResolvedValue({ data: { families: [] } });
  mocks.getProducts.mockResolvedValue({
    data: { products: [product], totalCount: 1, totalPages: 1 },
  });
  mocks.getAdminShipping.mockResolvedValue({
    revision: 1,
    wilayas: structuredClone([wilaya]),
  });
  mocks.getCatalogHealth.mockResolvedValue({
    total: 10,
    essentialsComplete: 7,
  });
  mocks.fetchDomain.mockResolvedValue({
    rows: [
      {
        productId: "p1",
        product: "Mixer",
        uniqueViews: 20,
        salesIntent: 3,
        qualifiedLeads: 1,
      },
    ],
  });
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});
describe("catalog management", () => {
  it("uses an accurate public URL for catalog and purchasable products and hides unavailable previews", () => {
    const visible = {
      ...product,
      isActive: true,
      isEcommerce: false,
      family: { isActive: true },
      subFamily: { isActive: true },
      slug: "stable-mixer",
    };
    expect(new URL(productPublicLink(visible)).pathname).toBe(
      "/products/view/stable-mixer",
    );
    expect(
      new URL(
        productPublicLink({
          ...visible,
          commerce: { published: true },
          salesMode: "ecommerce",
        }),
      ).pathname,
    ).toBe("/products/landing_product/serial-one");
    expect(productPublicLink({ ...visible, isActive: false })).toBeNull();
    // E-commerce products never get a catalog URL; without a published
    // landing page they have no public URL at all.
    expect(productPublicLink({ ...visible, isEcommerce: true })).toBeNull();
    expect(productPublicLink({ ...visible, salesMode: "both", commerce: { published: false } })).toBeNull();
    expect(
      new URL(productPublicLink({ ...visible, salesMode: "both", commerce: { published: true } })).pathname,
    ).toBe("/products/landing_product/serial-one");
    for (const family of [null, { isActive:false }, { isActive:true }]) {
      expect(productPublicLink({ ...visible, family, subFamily:null })).toBe(productPublicLink(visible));
    }
  });
  it("preserves list filters in editor links and sends advanced filters to the server", async () => {
    const path =
      "/sanwater/admins/secure/products?search=column&status=draft&hasVariants=true&sort=name:asc&page=2";
    mount(<ProductsList />, path);
    const link = await screen.findByRole("link", { name: /Shower column/ });
    expect(link.getAttribute("href")).toContain("status=draft");
    expect(link.getAttribute("href")).toContain("page=2");
    expect(link.getAttribute("href")).toContain("serialNumber=serial-one");
    expect(mocks.getProducts.mock.calls.at(-1)[0]).toMatchObject({
      search: "column",
      status: "draft",
      hasVariants: "true",
      sortBy: "name",
      sortOrder: "asc",
      page: 2,
    });
  });
  it("requires confirmation for safe draft duplication", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    mocks.duplicateProduct.mockResolvedValue({ data: {} });
    const { container } = mount(<ProductsList />);
    await screen.findByRole("link", { name: /Shower column/ });
    container.querySelector("tbody details").open = true;
    fireEvent.click(
      screen.getByRole("button", { name: "Duplicate", exact: true }),
    );
    await waitFor(() =>
      expect(mocks.duplicateProduct).toHaveBeenCalledWith("serial-one"),
    );
    expect(confirm).toHaveBeenCalled();
    confirm.mockRestore();
  });
  it("bulk updates preserve revisions and display partial failure details", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    mocks.bulkUpdateProducts.mockResolvedValue({
      data: {
        succeeded: 0,
        failed: 1,
        results: [
          {
            serialNumber: "serial-one",
            success: false,
            message: "Stale revision",
          },
        ],
      },
    });
    mount(<ProductsList />);
    await screen.findByRole("link", { name: /Shower column/ });
    fireEvent.click(screen.getByLabelText("Select all"));
    fireEvent.click(screen.getByRole("button", { name: "Apply changes" }));
    await waitFor(() =>
      expect(mocks.bulkUpdateProducts).toHaveBeenCalledWith(
        [{ serialNumber: "serial-one", catalogRevision: 2 }],
        { isActive: false },
      ),
    );
    expect(await screen.findByText(/serial-one: Stale revision/)).toBeTruthy();
    confirm.mockRestore();
  });
});
describe("shipping administration", () => {
  it("distinguishes inherited, explicit free, and unavailable rates and searches communes", async () => {
    mount(<ShippingPricesPage />);
    await screen.findByRole("heading", { name: "16 — Alger" });
    expect(
      screen.getByText(/Effective rate: DZD 500.00 · Inherited/),
    ).toBeTruthy();
    expect(screen.getByText(/Effective rate: DZD 0.00/)).toBeTruthy();
    expect(screen.getByText("Effective rate: Unavailable")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Search communes"), {
      target: { value: "Airport" },
    });
    expect(screen.queryByRole("heading", { name: "01 — Centre" })).toBeNull();
    expect(screen.getByRole("heading", { name: "02 — Airport" })).toBeTruthy();
  });
  it("preserves commune exceptions when saving defaults and keeps edits after a conflict", async () => {
    mocks.saveWilaya.mockRejectedValue({
      response: { data: { message: "Shipping revision conflict" } },
    });
    mount(<ShippingPricesPage />);
    const price = await screen.findByLabelText("Home price (DA)");
    fireEvent.change(price, { target: { value: "700" } });
    fireEvent.click(screen.getByRole("button", { name: "Save wilaya" }));
    await waitFor(() => expect(mocks.saveWilaya).toHaveBeenCalled());
    expect(mocks.saveWilaya.mock.calls[0][1].communes).toEqual(wilaya.communes);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(price.value).toBe("700");
  });
});
describe("product analytics integrity", () => {
  it("product reporting staff can use E-commerce analytics without requesting privileged order reports", async () => {
    mocks.permissions = ["analytics.products.view"];
    mount(<CommerceAnalytics />);
    expect(await screen.findByRole("link", { name: "Mixer" })).toBeTruthy();
    expect(commerce).not.toHaveBeenCalled();
  });
  it("uses real engagement data and readiness counts without calling an order report", async () => {
    mount(<ProductEngagementReport from="2026-11-01" to="2026-11-23" />);
    expect(await screen.findByRole("link", { name: "Mixer" })).toBeTruthy();
    expect(mocks.fetchDomain).toHaveBeenCalledWith("products", {
      from: "2026-11-01",
      to: "2026-11-23",
    });
    expect(screen.getByText("20")).toBeTruthy();
    expect(screen.getByText("Qualified inquiries")).toBeTruthy();
    expect(screen.getByText("Required fields complete")).toBeTruthy();
    expect(screen.queryByText("Revenue")).toBeNull();
  });
  it("never requests product engagement or health without the relevant permissions", async () => {
    mocks.permissions = [];
    mount(<ProductEngagementReport />);
    await waitFor(() => expect(mocks.fetchDomain).not.toHaveBeenCalled());
    expect(mocks.getCatalogHealth).not.toHaveBeenCalled();
  });
});
