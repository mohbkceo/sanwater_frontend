import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { I18nProvider } from "@/lib/i18n";
import { localizedText } from "@/lib/website";
import WebsiteEditor from "@/routes/sanwatergroup/dashboard/pages/WebsiteEditor";
import SocialLinks from "@/components/main/SocialLinks";
import QuickSearch from "@/components/products/QuickSearch";
import ProductBulkActions from "@/components/products/admin/ProductBulkActions";
import {
  getPageContent,
  updatePageContent,
} from "@/services/contents/pageContent";
import { bulkUpdateProducts } from "@/services/products/productServices";
vi.mock("@/services/contents/pageContent", () => ({
  getPageContent: vi.fn(),
  updatePageContent: vi.fn(),
}));
vi.mock("@/services/products/familyServices", () => ({
  getFamilies: async () => ({ data: { families: [] } }),
}));
vi.mock("@/services/contents/imageHandler", () => ({
  uploadImage: async () => ({
    data: { path: "https://example.org/photo.jpg" },
  }),
}));
vi.mock("@/services/products/productServices", () => ({
  getProducts: async () => ({
    data: {
      products: [
        {
          _id: "1",
          name: "Mixer",
          serialNumber: "internal",
          prices: { productPrice: 12345 },
        },
      ],
    },
  }),
  bulkUpdateProducts: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
function mount(element) {
  localStorage.setItem("lang", "en");
  getPageContent.mockResolvedValue({
    revision: 1,
    fr: { hero_title: "Accueil" },
  });
  return render(
    <I18nProvider>
      <MemoryRouter>{element}</MemoryRouter>
    </I18nProvider>,
  );
}
it("saves translations, an image and a social destination in one revision and refreshes the public view", async () => {
  updatePageContent.mockImplementation(async (_, data) => {
    const saved = { ...data, revision: data.revision + 1 };
    getPageContent.mockResolvedValue(saved);
    return saved;
  });
  mount(
    <>
      <WebsiteEditor />
      <SocialLinks />
    </>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Homepage" }));
  fireEvent.change(screen.getByLabelText("Language"), {
    target: { value: "ar" },
  });
  const title = screen.getByLabelText("Headline");
  expect(title.dir).toBe("rtl");
  fireEvent.change(title, { target: { value: "المجموعة" } });
  fireEvent.change(screen.getByLabelText("Hero image"), {
    target: { files: [new File(["x"], "photo.jpg", { type: "image/jpeg" })] },
  });
  await waitFor(() =>
    expect(screen.getByAltText("Hero image").src).toContain("photo.jpg"),
  );
  fireEvent.click(screen.getByRole("button", { name: "Social media" }));
  fireEvent.change(screen.getByLabelText("Telegram"), {
    target: { value: "https://t.me/example" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("link", { name: "Telegram" })).toBeTruthy();
  expect(updatePageContent).toHaveBeenCalledWith(
    "website",
    expect.objectContaining({
      revision: 1,
      fr: { hero_title: "Accueil" },
      ar: { hero_title: "المجموعة" },
      settings: { heroImage: "https://example.org/photo.jpg" },
      social: { Telegram: { enabled: true, url: "https://t.me/example" } },
    }),
  );
  fireEvent.click(
    screen.getAllByLabelText("Visible").find((input) => input.checked),
  );
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(screen.queryByRole("link", { name: "Telegram" })).toBeNull(),
  );
});
it("uses a translated fallback and preserves rotating phrases", () => {
  expect(
    localizedText({ fr: { hero_subtitle: "A\nB" } }, "ar", "hero.subtitle"),
  ).toEqual(["A", "B"]);
  expect(localizedText({}, "en", "hero.title")).toBeUndefined();
});
it("never renders a price or serial from an older search payload", async () => {
  mount(<QuickSearch onClose={() => {}} />);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "mix" } });
  await screen.findByText("Mixer");
  expect(document.body.textContent).not.toMatch(/12345|12.345|internal| DA/);
});
it("finds a parent destination and sends classification fields only", async () => {
  bulkUpdateProducts.mockResolvedValue({
    data: { succeeded: 1, failed: 0, results: [] },
  });
  mount(
    <ProductBulkActions
      families={[{ _id: "f", name: "Basin", subFamilies: [] }]}
      products={[{ serialNumber: "x", catalogRevision: 4 }]}
      onDone={() => {}}
    />,
  );
  fireEvent.change(screen.getByRole("combobox"), {
    target: { value: "assignFamily" },
  });
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "bas" } });
  const choice = screen.getByRole("option", { name: "Basin" });
  fireEvent.change(choice.parentElement, { target: { value: choice.value } });
  fireEvent.click(screen.getByRole("button", { name: "Apply changes" }));
  await waitFor(() =>
    expect(bulkUpdateProducts).toHaveBeenCalledWith(
      [{ serialNumber: "x", catalogRevision: 4 }],
      { family: "f", subFamily: null },
    ),
  );
});
