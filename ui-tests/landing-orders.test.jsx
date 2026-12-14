import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { commerceRoutes } from "../src/configs/routes/routesConfig";
import { I18nProvider } from "../src/lib/i18n";
import { commerceTranslations } from "../src/lib/i18n_commerce";
import { commerce } from "../src/services/ecommerce";
import { OrderDetails, Orders } from "../src/routes/sanwatergroup/ecommerce/Orders";

vi.mock("../src/services/ecommerce", () => ({ commerce: vi.fn() }));
const permissions = new Set();
vi.mock("../src/hooks/usePermissions", () => ({
  usePermissions: () => ({ can: (permission) => permissions.has(permission) }),
}));

const t = commerceTranslations.fr;
const base = commerceRoutes.orders;
const sample = {
  _id: "507f1f77bcf86cd799439010", orderNumber: "SW-2026-0000001", source: "landing",
  createdAt: "2026-03-12T09:32:05Z", revision: 0, commercialStatus: "NEW",
  customer: { name: "Client Test", phone: "+213550000001" },
  items: [{
    productId: "507f1f77bcf86cd799439011", name: "Étagère", variantId: "noir-60",
    sku: "ET-N60", options: { Finition: "Noir", Taille: "60 cm" }, quantity: 2,
    unitPrice: 2000, discount: 0, lineTotal: 4000,
  }],
  delivery: {
    wilayaName: "Alger", communeName: "Hydra", deliveryType: "stopDesk",
    office: { name: "Bureau Centre", address: "Rue de la Poste" },
  },
  financials: { total: 4200, subtotal: 4000, shippingFee: 200, discount: 0 },
  payment: { paid: 0, collected: 0, refunded: 0 }, outstandingBalance: 4200,
  fulfillment: { stage: "PENDING" }, confirmation: { attempts: [] },
  events: [], internalNotes: [], issues: [], availableActions: [], availableOperations: [],
};

beforeEach(() => {
  commerce.mockReset();
  permissions.clear();
  permissions.add("ecommerce.view");
  permissions.add("ecommerce.viewAll");
  localStorage.setItem("lang", "fr");
});
afterEach(cleanup);

function open(path = base) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <I18nProvider>
        <Routes>
          <Route path={base} element={<Orders />} />
          <Route path={`${base}/:id`} element={<OrderDetails />} />
        </Routes>
      </I18nProvider>
    </MemoryRouter>,
  );
}

it("filters for landing orders, shows the stored SKU and destination, and opens the scoped detail", async () => {
  commerce.mockImplementation(async (path) => {
    if (path === "/staff") return [];
    if (path === `/orders/${sample._id}`) return sample;
    const matches = new URLSearchParams(path.split("?")[1]).get("source") === "landing";
    return { orders: matches ? [sample] : [], count: matches ? 1 : 0 };
  });
  open();
  await screen.findByText(t.empty);
  fireEvent.click(screen.getByText(t.moreFilters));
  fireEvent.change(screen.getByLabelText(t.source), { target: { value: "landing" } });
  const link = await screen.findByRole("link", { name: sample.orderNumber });
  const row = within(link.closest("tr"));
  expect(row.getByText(sample.customer.phone)).toBeTruthy();
  expect(row.getByText("2 × Étagère")).toBeTruthy();
  expect(row.getByText("ET-N60")).toBeTruthy();
  expect(row.getByText("Finition · Noir / Taille · 60 cm")).toBeTruthy();
  expect(row.getByText("Alger · Hydra")).toBeTruthy();
  expect(row.getByText(t.stopDesk)).toBeTruthy();
  expect(link.closest("tr").querySelector("time").dateTime).toBe(sample.createdAt);
  fireEvent.click(link);
  await screen.findByRole("heading", { name: sample.orderNumber });
  expect(screen.getByText("Bureau Centre · Rue de la Poste")).toBeTruthy();
  expect(screen.queryByRole("button", { name: t.action_CONFIRMED })).toBeNull();
});

it("sends the server-allowed confirmation with its order revision and refreshes the status", async () => {
  permissions.add("ecommerce.confirm");
  let order = {
    ...sample, availableActions: ["CONFIRMED"],
    delivery: { wilayaName: "Alger", communeName: "Hydra", deliveryType: "home", address: "Rue du Centre" },
  };
  const endpoint = `/orders/${sample._id}`;
  commerce.mockImplementation(async (path, method) => {
    if (path === `${endpoint}/actions` && method === "post") {
      order = { ...order, revision: 1, commercialStatus: "CONFIRMED", availableActions: [] };
    }
    return order;
  });
  open(`${base}/${sample._id}`);
  const confirm = await screen.findByRole("button", { name: t.action_CONFIRMED });
  expect(screen.getByText(t.home)).toBeTruthy();
  expect(screen.getByText("Rue du Centre")).toBeTruthy();
  fireEvent.click(confirm);
  await waitFor(() => expect(screen.queryByRole("button", { name: t.action_CONFIRMED })).toBeNull());
  expect(screen.getByText(t.CONFIRMED)).toBeTruthy();
  expect(commerce).toHaveBeenCalledWith(`${endpoint}/actions`, "post", {
    action: "transition", target: "CONFIRMED", revision: 0, requestId: expect.stringMatching(/^[\da-f-]{36}$/i),
  });
});

it("shows each order's campaign acquisition and filters by normalized campaign and channel", async () => {
  const tagged = {
    ...sample,
    attribution: { source: "instagram", medium: "paid_social", campaign: "summer_promotion", content: "reel_01", channel: "Paid Social", model: "session", landingPage: "/products/landing_product/SW-1" },
  };
  const requests = [];
  commerce.mockImplementation(async (path) => {
    requests.push(path);
    if (path === "/staff") return [];
    if (path === `/orders/${sample._id}`) return tagged;
    return { orders: [tagged], count: 1 };
  });
  open();
  const link = await screen.findByRole("link", { name: sample.orderNumber });
  expect(within(link.closest("tr")).getByText("instagram · summer_promotion")).toBeTruthy();
  fireEvent.click(screen.getByText(t.moreFilters));
  const campaign = screen.getByLabelText(t.campaign);
  fireEvent.change(campaign, { target: { value: "Summer Promotion" } });
  fireEvent.blur(campaign);
  await waitFor(() => expect(requests.some((path) => new URLSearchParams(path.split("?")[1]).get("campaign") === "summer_promotion")).toBe(true));
  fireEvent.change(screen.getByLabelText(t.channel), { target: { value: "Paid Social" } });
  await waitFor(() => expect(requests.some((path) => new URLSearchParams(path.split("?")[1]).get("channel") === "Paid Social")).toBe(true));

  fireEvent.click(await screen.findByRole("link", { name: sample.orderNumber }));
  await screen.findByRole("heading", { name: sample.orderNumber });
  expect(screen.getByRole("heading", { name: t.acquisition })).toBeTruthy();
  expect(screen.getByText(t["channel_Paid_Social"])).toBeTruthy();
  expect(screen.getByText("reel_01")).toBeTruthy();
  expect(screen.getByText(t.model_session)).toBeTruthy();
});

it("states plainly when an order has no acquisition data", async () => {
  commerce.mockResolvedValue(sample);
  open(`${base}/${sample._id}`);
  await screen.findByRole("heading", { name: sample.orderNumber });
  expect(screen.getByText(t.noAttribution)).toBeTruthy();
});
