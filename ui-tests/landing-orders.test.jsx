import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { commerceRoutes } from "../src/configs/routes/routesConfig";
import { I18nProvider } from "../src/lib/i18n";
import { commerceTranslations } from "../src/lib/i18n_commerce";
import { opsTranslations } from "../src/lib/i18n_ops";
import { commerce } from "../src/services/ecommerce";
import { OrderDetails, Orders } from "../src/routes/sanwatergroup/ecommerce/Orders";

vi.mock("../src/services/ecommerce", () => ({ commerce: vi.fn() }));
vi.mock("../src/services/shipping/shippingServices", () => ({ getWilayas: async () => [{ code: "16", name: "Alger" }] }));
const permissions = new Set();
vi.mock("../src/hooks/usePermissions", () => ({
  usePermissions: () => ({ can: (permission) => (Array.isArray(permission) ? permission : [permission]).some((p) => permissions.has(p)) }),
}));

const t = commerceTranslations.fr;
const o = opsTranslations.fr;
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
    wilayaCode: "16", wilayaName: "Alger", communeName: "Hydra", deliveryType: "stopDesk",
    office: { name: "Bureau Centre", address: "Rue de la Poste" },
  },
  financials: { total: 4200, subtotal: 4000, shippingFee: 200, discount: 0 },
  payment: { paid: 0, collected: 0, refunded: 0 }, outstandingBalance: 4200,
  fulfillment: { stage: "PENDING" }, confirmation: { attempts: [] },
  events: [], internalNotes: [], issues: [], availableActions: [], availableOperations: [],
};
const counts = { all: 1, byStatus: { NEW: 1 }, processing: 0, followUp: 0, followUpDue: 0, attention: 0, unassigned: 0, mine: 0, paymentPending: 0 };
const query = (path) => new URLSearchParams(path.split("?")[1]);

beforeEach(() => {
  commerce.mockReset();
  permissions.clear();
  permissions.add("ecommerce.view");
  permissions.add("ecommerce.viewAll");
  localStorage.clear();
  sessionStorage.clear();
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

it("filters for landing orders, shows product, destination and status, and opens the scoped detail", async () => {
  commerce.mockImplementation(async (path) => {
    if (path === "/staff") return [];
    if (path.startsWith("/orders/counts")) return counts;
    if (path.startsWith(`/orders/${sample._id}/next`)) return null;
    if (path === `/orders/${sample._id}`) return sample;
    const matches = query(path).get("source") === "landing";
    return { orders: matches ? [sample] : [], count: matches ? 1 : 0 };
  });
  open();
  await screen.findByText(o.noOrdersHere);
  fireEvent.click(screen.getByRole("button", { name: o.filters }));
  fireEvent.change(screen.getByLabelText(o.filter_source), { target: { value: "landing" } });
  const link = await screen.findByRole("link", { name: sample.orderNumber });
  const row = within(link.closest("tr"));
  expect(row.getByText("0550 00 00 01")).toBeTruthy();
  expect(row.getByText("2 × Étagère")).toBeTruthy();
  expect(row.getByText("Noir / 60 cm")).toBeTruthy();
  expect(row.getByText("Alger")).toBeTruthy();
  expect(row.getByText("Hydra")).toBeTruthy();
  expect(row.getByText(o.status_NEW)).toBeTruthy();
  expect(link.closest("tr").querySelector("time").dateTime).toBe(sample.createdAt);
  expect(screen.getByText(`${o.filter_source}: ${t.landing}`)).toBeTruthy();
  fireEvent.click(link);
  await screen.findByRole("heading", { name: sample.orderNumber });
  expect(screen.getByText("Bureau Centre · Rue de la Poste")).toBeTruthy();
  expect(screen.getByText("ET-N60")).toBeTruthy();
  expect(screen.queryByRole("button", { name: o.actConfirm })).toBeNull();
});

it("shows tab counts and requests the selected status view", async () => {
  const requests = [];
  commerce.mockImplementation(async (path) => {
    requests.push(path);
    if (path === "/staff") return [];
    if (path.startsWith("/orders/counts")) return { ...counts, all: 7, byStatus: { NEW: 3, DELIVERED: 4 }, new: 3, preparing: 2 };
    return { orders: [], count: 0 };
  });
  open();
  // Default tabs are operational stages (views) plus a few lifecycle statuses.
  const tab = await screen.findByRole("tab", { name: new RegExp(`^${o.view_new}\\s*3$`) });
  fireEvent.click(tab);
  await waitFor(() => expect(requests.some((path) => path.startsWith("/orders?") && query(path).get("view") === "new" && !query(path).has("commercialStatus"))).toBe(true));
  fireEvent.click(screen.getByRole("tab", { name: new RegExp(`^${o.view_preparing}\\s*2$`) }));
  await waitFor(() => expect(requests.some((path) => path.startsWith("/orders?") && query(path).get("view") === "preparing")).toBe(true));
  fireEvent.click(screen.getByRole("tab", { name: new RegExp(`^${o.status_DELIVERED}\\s*4$`) }));
  await waitFor(() => expect(requests.some((path) => path.startsWith("/orders?") && query(path).get("commercialStatus") === "DELIVERED" && !query(path).has("view"))).toBe(true));
});

it("sends the server-allowed confirmation with its order revision and refreshes the status", async () => {
  permissions.add("ecommerce.confirm");
  let order = {
    ...sample, availableActions: ["CONFIRMED", "CANCELLED"], availableOperations: ["confirmation"],
    delivery: { wilayaName: "Alger", communeName: "Hydra", deliveryType: "home", address: "Rue du Centre" },
  };
  const endpoint = `/orders/${sample._id}`;
  commerce.mockImplementation(async (path, method) => {
    if (path === "/staff") return [];
    if (path.startsWith(`${endpoint}/next`)) return null;
    if (path === `${endpoint}/actions` && method === "post") {
      order = { ...order, revision: 1, commercialStatus: "CONFIRMED", availableActions: [], availableOperations: [] };
    }
    if (path.startsWith("/orders/counts")) return counts;
    return order;
  });
  open(`${base}/${sample._id}`);
  const confirm = await screen.findByRole("button", { name: o.actConfirm });
  expect(screen.getByText(t.home)).toBeTruthy();
  expect(screen.getByText("Rue du Centre")).toBeTruthy();
  // Cancelling is never the primary action.
  expect(screen.queryByRole("button", { name: o.actCancel })).toBeNull();
  fireEvent.click(confirm);
  await waitFor(() => expect(screen.queryByRole("button", { name: o.actConfirm })).toBeNull());
  expect(screen.getAllByText(o.status_CONFIRMED).length).toBeGreaterThan(0);
  expect(commerce).toHaveBeenCalledWith(`${endpoint}/actions`, "post", {
    action: "transition", target: "CONFIRMED", revision: 0, requestId: expect.stringMatching(/^[\da-f-]{36}$/i),
  });
});

it("records a call outcome without changing the status", async () => {
  permissions.add("ecommerce.confirm");
  let order = { ...sample, availableActions: ["CONFIRMED"], availableOperations: ["confirmation"] };
  const endpoint = `/orders/${sample._id}`;
  commerce.mockImplementation(async (path, method, body) => {
    if (path === "/staff") return [];
    if (path.startsWith(`${endpoint}/next`)) return null;
    if (path.startsWith("/orders/counts")) return counts;
    if (path === `${endpoint}/actions` && method === "post") {
      order = { ...order, revision: 1, confirmation: { attempts: [{ outcome: body.outcome, at: new Date().toISOString() }] } };
    }
    return order;
  });
  open(`${base}/${sample._id}`);
  fireEvent.click(await screen.findByRole("button", { name: o.outNoAnswer }));
  await waitFor(() => expect(commerce).toHaveBeenCalledWith(`${endpoint}/actions`, "post", expect.objectContaining({ action: "confirmation", outcome: "NO_ANSWER", revision: 0 })));
  expect(screen.getByRole("button", { name: o.actConfirm })).toBeTruthy();
});

it("reports applied, skipped and failed orders after a bulk action", async () => {
  permissions.add("ecommerce.confirm");
  const second = { ...sample, _id: "507f1f77bcf86cd799439012", orderNumber: "SW-2026-0000002" };
  commerce.mockImplementation(async (path, method) => {
    if (path === "/staff") return [];
    if (path.startsWith("/orders/counts")) return counts;
    if (path === "/orders/bulk/action" && method === "post")
      return [{ id: sample._id, status: "applied" }, { id: second._id, status: "skipped", error: "Insufficient stock" }];
    return { orders: [sample, second], count: 2 };
  });
  open();
  fireEvent.click(await screen.findByLabelText(o.selectAll));
  fireEvent.click(screen.getByRole("button", { name: o.actConfirm }));
  expect(await screen.findByText(/1 mises à jour, 1 ignorées, 0 en échec/)).toBeTruthy();
  expect(screen.getByText(/Insufficient stock/)).toBeTruthy();
  const call = commerce.mock.calls.find(([path]) => path === "/orders/bulk/action");
  expect(call[2]).toMatchObject({ target: "CONFIRMED", orders: [{ id: sample._id, revision: 0 }, { id: second._id, revision: 0 }] });
});

it("shows each order's campaign acquisition and filters by campaign and channel", async () => {
  localStorage.setItem("sanwater.orders.columns", JSON.stringify(["payment", "acquisition"]));
  const tagged = {
    ...sample,
    attribution: { source: "instagram", medium: "paid_social", campaign: "summer_promotion", content: "reel_01", channel: "Paid Social", model: "session", landingPage: "/products/landing_product/SW-1" },
  };
  const requests = [];
  commerce.mockImplementation(async (path) => {
    requests.push(path);
    if (path === "/staff") return [];
    if (path.startsWith("/orders/counts")) return counts;
    if (path.startsWith(`/orders/${sample._id}/next`)) return null;
    if (path === `/orders/${sample._id}`) return tagged;
    return { orders: [tagged], count: 1 };
  });
  open();
  const link = await screen.findByRole("link", { name: sample.orderNumber });
  expect(within(link.closest("tr")).getByText("instagram · summer_promotion")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: o.filters }));
  const campaign = screen.getByLabelText(o.filter_campaign);
  fireEvent.change(campaign, { target: { value: "summer_promotion" } });
  fireEvent.blur(campaign);
  await waitFor(() => expect(requests.some((path) => query(path).get("campaign") === "summer_promotion")).toBe(true));
  fireEvent.change(screen.getByLabelText(o.filter_channel), { target: { value: "Paid Social" } });
  await waitFor(() => expect(requests.some((path) => query(path).get("channel") === "Paid Social")).toBe(true));

  fireEvent.click(await screen.findByRole("link", { name: sample.orderNumber }));
  await screen.findByRole("heading", { name: sample.orderNumber });
  expect(screen.getByRole("heading", { name: o.acquisition })).toBeTruthy();
  expect(screen.getByText(t["channel_Paid_Social"])).toBeTruthy();
  expect(screen.getByText("reel_01")).toBeTruthy();
  expect(screen.getByText(t.model_session)).toBeTruthy();
});

it("states plainly when an order has no acquisition data", async () => {
  commerce.mockImplementation(async (path) => (path === "/staff" ? [] : path.includes("/next") ? null : sample));
  open(`${base}/${sample._id}`);
  await screen.findByRole("heading", { name: sample.orderNumber });
  expect(screen.getByText(t.noAttribution)).toBeTruthy();
});
