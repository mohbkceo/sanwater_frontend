import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { I18nProvider } from "@/lib/i18n";
import { commerceTranslations } from "@/lib/i18n_commerce";
import { Settings } from "@/routes/sanwatergroup/ecommerce/Operations";

const api = vi.hoisted(() => ({ commerce: vi.fn() }));
vi.mock("@/services/ecommerce", () => ({ commerce: api.commerce }));
const permissions = new Set();
vi.mock("@/hooks/usePermissions", () => ({ usePermissions: () => ({ can: (p) => permissions.has(p) }) }));

const t = commerceTranslations.en;
const base = {
  checkoutEnabled: false, partialPaymentsEnabled: false, transactionsAvailable: true, deliveryProviders: ["manual"],
  sources: { checkoutEnabled: "environment", partialPaymentsEnabled: "environment" }, revision: 0, updatedAt: null, updatedBy: null,
};
let remote;
const patches = () => api.commerce.mock.calls.filter(([, method]) => method === "patch");
const view = () => render(<MemoryRouter><I18nProvider><Settings /></I18nProvider></MemoryRouter>);
const switchFor = (name) => screen.getByRole("switch", { name });

beforeEach(() => {
  localStorage.setItem("lang", "en");
  permissions.clear();
  permissions.add("ecommerce.view");
  permissions.add("ecommerce.settings");
  remote = { ...base };
  api.commerce.mockReset();
  api.commerce.mockImplementation(async (path, method = "get", data) => {
    if (method === "patch") {
      remote = { ...remote, ...data, revision: remote.revision + 1, sources: { ...remote.sources, ...Object.fromEntries(Object.keys(data).filter((k) => k !== "revision").map((k) => [k, "admin"])) }, updatedAt: "2026-11-24T21:00:00Z", updatedBy: { _id: "u1", fullName: "Store Manager" } };
    }
    return remote;
  });
});
afterEach(cleanup);

it("shows each setting with where its value comes from and saves partial payments directly", async () => {
  view();
  const partial = await screen.findByRole("switch", { name: t.partialTitle });
  expect(partial.getAttribute("aria-checked")).toBe("false");
  expect(screen.getAllByText(t.sourceEnvironment)).toHaveLength(2);
  expect(screen.getByText(t.available)).toBeTruthy();
  expect(screen.queryByRole("switch", { name: t.transactionsTitle })).toBeNull();

  fireEvent.click(partial);
  await waitFor(() => expect(patches()).toHaveLength(1));
  expect(patches()[0][2]).toEqual({ revision: 0, partialPaymentsEnabled: true });
  await waitFor(() => expect(switchFor(t.partialTitle).getAttribute("aria-checked")).toBe("true"));
  expect(screen.getByText(t.settingSaved)).toBeTruthy();
  expect(screen.getByText(/Store Manager/)).toBeTruthy();
});

it("asks for confirmation before turning checkout on or off", async () => {
  view();
  const checkout = await screen.findByRole("switch", { name: t.checkoutTitle });
  fireEvent.click(checkout);
  expect(screen.getByText(t.confirmEnable)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: t.keepCurrent }));
  expect(patches()).toHaveLength(0);
  expect(switchFor(t.checkoutTitle).getAttribute("aria-checked")).toBe("false");

  fireEvent.click(switchFor(t.checkoutTitle));
  fireEvent.click(screen.getByRole("button", { name: t.confirmOn }));
  await waitFor(() => expect(switchFor(t.checkoutTitle).getAttribute("aria-checked")).toBe("true"));
  expect(patches()[0][2]).toEqual({ revision: 0, checkoutEnabled: true });

  fireEvent.click(switchFor(t.checkoutTitle));
  expect(screen.getByText(t.confirmDisable)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: t.confirmOff }));
  await waitFor(() => expect(patches()).toHaveLength(2));
  expect(patches()[1][2]).toEqual({ revision: 1, checkoutEnabled: false });
});

it("keeps switches read-only without the settings permission", async () => {
  permissions.delete("ecommerce.settings");
  view();
  expect((await screen.findByRole("switch", { name: t.checkoutTitle })).disabled).toBe(true);
  expect(switchFor(t.partialTitle).disabled).toBe(true);
  expect(screen.getByText(t.noSettingsPermission)).toBeTruthy();
});

it("blocks enabling checkout without database transactions and reports conflicts", async () => {
  remote = { ...base, transactionsAvailable: false };
  view();
  expect((await screen.findByRole("switch", { name: t.checkoutTitle })).disabled).toBe(true);
  expect(screen.getByText(t.transactionsMissing)).toBeTruthy();
  expect(screen.getByText(t.unavailable)).toBeTruthy();

  api.commerce.mockImplementation(async (path, method) => {
    if (method === "patch") throw { status: 409 };
    return remote;
  });
  fireEvent.click(switchFor(t.partialTitle));
  expect(await screen.findByText(t.staleSettings)).toBeTruthy();
  await waitFor(() => expect(api.commerce.mock.calls.filter(([, method]) => method !== "patch").length).toBeGreaterThan(1));
});
