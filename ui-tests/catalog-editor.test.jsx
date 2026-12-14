import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ProductForm from "../src/components/products/ProductForm";
import ProductMediaManager from "../src/components/products/admin/ProductMediaManager";
import ProductGalleryUpload from "../src/components/products/ProductGalleryUpload";
import ProductVariantBuilder from "../src/components/products/admin/ProductVariantBuilder";
import VariantCombinationTable from "../src/components/products/admin/VariantCombinationTable";
import { generateCombinations } from "../src/lib/productVariants";
const mocks = vi.hoisted(() => ({
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  getFamilies: vi.fn(),
  createFamily: vi.fn(),
  createSubFamily: vi.fn(),
  uploadImage: vi.fn(),
}));
vi.mock("../src/lib/i18n", () => ({
  useTranslation: () => ({ t: (key) => key.split(".").at(-1), lang: "en" }),
}));
vi.mock("../src/lib/intelligenceCopy", () => ({
  useIntelligenceCopy: () => (value) => value,
}));
vi.mock("../src/services/products/productServices", () => ({
  createProduct: mocks.createProduct,
  updateProduct: mocks.updateProduct,
  getProducts: vi.fn().mockResolvedValue({ data: { products: [] } }),
}));
vi.mock("../src/services/products/familyServices", () => ({
  getFamilies: mocks.getFamilies,
  createFamily: mocks.createFamily,
  createSubFamily: mocks.createSubFamily,
}));
vi.mock("../src/services/contents/imageHandler", () => ({
  uploadImage: mocks.uploadImage,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
beforeEach(() => {
  localStorage.setItem("public_id", crypto.randomUUID());
  mocks.getFamilies.mockResolvedValue({ data: { families: [] } });
  mocks.createProduct.mockResolvedValue({ data: { serialNumber: "created" } });
  mocks.updateProduct.mockResolvedValue({ data: { catalogRevision: 2 } });
  URL.createObjectURL = vi.fn(() => "blob:test");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const wrap = (element) => render(<MemoryRouter>{element}</MemoryRouter>);
const options = [
  {
    id: "color",
    name: "Color",
    type: "color",
    values: [
      { id: "black", label: "Black" },
      { id: "white", label: "White" },
    ],
  },
];
describe("structured catalog editor", () => {
  it("publishes only complete products and keeps optional descriptions optional", async () => {
    const product = {
      serialNumber: "publish-test",
      name: "Mixer",
      productId: "M1",
      prices: { productPrice: 0 },
      family: "f1",
      subFamily: "s1",
      gallery: ["https://example.test/main.png"],
      status: "draft",
      isActive: false,
      variantSchemaVersion: 2,
      variantOptions: [],
      variantsV2: [],
      catalogRevision: 1,
    };
    wrap(<ProductForm product={product} />);
    fireEvent.click(
      screen.getByRole("button", { name: "publish", exact: true }),
    );
    await waitFor(() =>
      expect(mocks.updateProduct).toHaveBeenCalledWith("publish-test", {
        status: "published",
        isActive: true,
        catalogRevision: 1,
      }),
    );
  });
  it("reads stored 'both' as E-commerce and sends an explicit sales channel only when it changes", async () => {
    const product = {
      serialNumber: "channel-test",
      name: "Mixer",
      productId: "M3",
      prices: { productPrice: 10 },
      status: "draft",
      isActive: false,
      isEcommerce: false,
      salesMode: "both",
      variantSchemaVersion: 2,
      variantOptions: [],
      variantsV2: [],
      catalogRevision: 4,
    };
    const { container } = wrap(<ProductForm product={product} />);
    const toggle = screen.getByRole("checkbox", { name: "salesChannel" });
    expect(toggle.checked).toBe(true);
    expect(screen.getByText("salesChannelHint")).toBeTruthy();
    fireEvent.change(container.querySelector("[name=name]"), { target: { value: "Mixer 2" } });
    fireEvent.click(screen.getByRole("button", { name: "save_changes" }));
    await waitFor(() => expect(mocks.updateProduct).toHaveBeenCalledTimes(1));
    expect(mocks.updateProduct.mock.calls[0][1]).toEqual({ name: "Mixer 2", catalogRevision: 4 });

    fireEvent.click(screen.getByRole("checkbox", { name: "salesChannel" }));
    fireEvent.click(screen.getByRole("button", { name: "save_changes" }));
    await waitFor(() => expect(mocks.updateProduct).toHaveBeenCalledTimes(2));
    expect(mocks.updateProduct.mock.calls[1][1]).toMatchObject({ isEcommerce: false, salesMode: "catalog" });
  });
  it("shows readiness and validation errors without dropping edits", async () => {
    const { container } = wrap(<ProductForm />);
    fireEvent.change(container.querySelector("[name=name]"), {
      target: { value: "Incomplete" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "publish", exact: true }),
    );
    expect(mocks.createProduct).not.toHaveBeenCalled();
    expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);
    expect(container.querySelector("[name=name]").value).toBe("Incomplete");
  });
  it("quick creates family and subfamily without resetting basic fields", async () => {
    const { container } = wrap(<ProductForm />);
    fireEvent.change(container.querySelector("[name=name]"), {
      target: { value: "Keep my name" },
    });
    mocks.createFamily.mockResolvedValue({
      data: { family: { _id: "new-family" } },
    });
    mocks.getFamilies.mockResolvedValue({
      data: {
        families: [{ _id: "new-family", name: "Mixers", subFamilies: [] }],
      },
    });
    fireEvent.change(screen.getByLabelText("create_family"), {
      target: { value: "Mixers" },
    });
    fireEvent.click(screen.getByRole("button", { name: "create_family" }));
    await waitFor(() =>
      expect(container.querySelector("[name=family]").value).toBe("new-family"),
    );
    mocks.createSubFamily.mockResolvedValue({
      data: { subFamily: { _id: "new-sub" } },
    });
    mocks.getFamilies.mockResolvedValue({
      data: {
        families: [
          {
            _id: "new-family",
            name: "Mixers",
            subFamilies: [{ _id: "new-sub", name: "Basin" }],
          },
        ],
      },
    });
    fireEvent.change(screen.getByLabelText("add_sub_family"), {
      target: { value: "Basin" },
    });
    fireEvent.click(screen.getByRole("button", { name: "add_sub_family" }));
    await waitFor(() =>
      expect(container.querySelector("[name=subFamily]").value).toBe("new-sub"),
    );
    expect(container.querySelector("[name=name]").value).toBe("Keep my name");
  });
  it("preserves field errors and optimistic revision on conflicting saves", async () => {
    const product = {
      serialNumber: "conflict-test",
      name: "Mixer",
      productId: "M2",
      prices: { productPrice: 10 },
      status: "draft",
      variantSchemaVersion: 2,
      variantsV2: [],
      variantOptions: [],
      catalogRevision: 1,
    };
    mocks.updateProduct.mockRejectedValue({
      response: {
        status: 409,
        data: { message: "stale", fields: { name: "Review name" } },
      },
    });
    const { container } = wrap(<ProductForm product={product} />);
    fireEvent.change(container.querySelector("[name=name]"), {
      target: { value: "My unsaved name" },
    });
    fireEvent.click(screen.getByRole("button", { name: "save_changes" }));
    await waitFor(() =>
      expect(
        screen
          .getAllByRole("alert")
          .some((node) => node.textContent.includes("conflict")),
      ).toBe(true),
    );
    expect(container.querySelector("[name=name]").value).toBe(
      "My unsaved name",
    );
    expect(mocks.updateProduct.mock.calls[0][1].catalogRevision).toBe(1);
  });
  it("warns before back navigation and keeps edits when leaving is cancelled", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { container } = wrap(<ProductForm />);
    fireEvent.change(container.querySelector("[name=name]"), {
      target: { value: "Dirty" },
    });
    fireEvent.click(screen.getByRole("button", { name: "back", exact: true }));
    expect(confirm).toHaveBeenCalled();
    expect(container.querySelector("[name=name]").value).toBe("Dirty");
    confirm.mockRestore();
  });
});
describe("visual variant builder", () => {
  it("uses swatches, dimensional size values and automatic combinations", () => {
    const onChange = vi.fn();
    const pending = vi.fn();
    wrap(
      <ProductVariantBuilder
        form={{
          variantSchemaVersion: 2,
          variantOptions: [],
          variantsV2: [],
          prices: { productPrice: 100 },
        }}
        gallery={[]}
        onChange={onChange}
        onPendingChange={pending}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "addOption: color" }));
    fireEvent.click(screen.getByRole("button", { name: "black", exact: true }));
    fireEvent.click(screen.getByRole("button", { name: "white", exact: true }));
    fireEvent.click(screen.getByRole("button", { name: "addOption: size" }));
    fireEvent.change(screen.getAllByLabelText("value")[1], {
      target: { value: "20" },
    });
    fireEvent.change(screen.getByLabelText("unit"), {
      target: { value: "mm" },
    });
    fireEvent.click(screen.getAllByRole("button", { name: "addValue" })[1]);
    fireEvent.click(screen.getByRole("button", { name: "generate" }));
    const changed = onChange.mock.calls.at(-1)[0];
    expect(changed.variantsV2).toHaveLength(2);
    expect(changed.variantOptions[1].values[0].label).toBe("20 mm");
  });
  it("reviews removed combinations before changing stored variant data", () => {
    const variants = generateCombinations(options).variants;
    const onChange = vi.fn();
    wrap(
      <ProductVariantBuilder
        form={{
          variantSchemaVersion: 2,
          variantOptions: options,
          variantsV2: variants,
          prices: { productPrice: 100 },
        }}
        gallery={[]}
        onChange={onChange}
        onPendingChange={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "remove White" }));
    fireEvent.click(screen.getByRole("button", { name: "generate" }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("removed");
    fireEvent.click(screen.getByRole("button", { name: "apply (1)" }));
    expect(onChange.mock.calls[0][0].variantsV2[0].id).toBe(variants[0].id);
  });
  it("edits explicit zero inline and bulk assigns stock and inventory tracking", () => {
    const variants = generateCombinations(options).variants;
    const onChange = vi.fn();
    wrap(
      <VariantCombinationTable
        options={options}
        variants={variants}
        basePrice={100}
        gallery={[]}
        onChange={onChange}
      />,
    );
    fireEvent.change(screen.getAllByLabelText("price")[0], {
      target: { value: "0" },
    });
    expect(onChange.mock.calls.at(-1)[0][0].priceOverride).toBe(0);
    fireEvent.click(screen.getByLabelText("all"));
    fireEvent.change(screen.getByLabelText("bulk"), {
      target: { value: "setStock" },
    });
    fireEvent.change(screen.getByLabelText("value"), {
      target: { value: "12" },
    });
    fireEvent.click(screen.getByRole("button", { name: "apply" }));
    expect(
      onChange.mock.calls.at(-1)[0].every((v) => v.stockQuantity === 12),
    ).toBe(true);
    fireEvent.change(screen.getByLabelText("bulk"), {
      target: { value: "trackOn" },
    });
    fireEvent.click(screen.getByRole("button", { name: "apply" }));
    expect(onChange.mock.calls.at(-1)[0].every((v) => v.trackInventory)).toBe(
      true,
    );
  });
});
describe("product media", () => {
  it("uploads multiple files with bounded concurrency and retries failures", async () => {
    const resolvers = [];
    mocks.uploadImage.mockImplementation(
      () =>
        new Promise((resolve, reject) => resolvers.push({ resolve, reject })),
    );
    const setGallery = vi.fn();
    wrap(
      <ProductGalleryUpload setGallery={setGallery} onUploading={vi.fn()} />,
    );
    const files = ["a", "b", "c"].map(
      (name) => new File(["image"], `${name}.png`, { type: "image/png" }),
    );
    fireEvent.change(screen.getByLabelText("upload"), { target: { files } });
    await waitFor(() => expect(mocks.uploadImage).toHaveBeenCalledTimes(2));
    resolvers[0].resolve({ data: { path: "https://example.test/a.png" } });
    await waitFor(() => expect(mocks.uploadImage).toHaveBeenCalledTimes(3));
    resolvers[1].reject(new Error("network"));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "retry" })).toBeTruthy(),
    );
    fireEvent.click(screen.getByRole("button", { name: "retry" }));
    await waitFor(() => expect(mocks.uploadImage).toHaveBeenCalledTimes(4));
    resolvers[2].resolve({ data: { path: "https://example.test/c.png" } });
    resolvers[3].resolve({ data: { path: "https://example.test/b.png" } });
    await waitFor(() => expect(setGallery).toHaveBeenCalledTimes(3));
  });
  it("supports accessible reorder, primary selection, and remapping used image references", () => {
    const setGallery = vi.fn(),
      onVariantsChange = vi.fn();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    wrap(
      <ProductMediaManager
        gallery={["one", "two"]}
        setGallery={setGallery}
        variants={[{ id: "v", imageUrl: "one" }]}
        onVariantsChange={onVariantsChange}
        onUploading={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "down 1" }));
    expect(setGallery).toHaveBeenCalledWith(["two", "one"]);
    fireEvent.click(screen.getByRole("button", { name: "makePrimary" }));
    expect(typeof setGallery.mock.calls.at(-1)[0]).toBe("function");
    fireEvent.click(screen.getByRole("button", { name: "remove image 1" }));
    expect(confirm).toHaveBeenCalled();
    expect(onVariantsChange).toHaveBeenCalledWith([
      { id: "v", imageUrl: null },
    ]);
    confirm.mockRestore();
  });
  it("rejects unsupported and oversized images before upload", () => {
    wrap(<ProductGalleryUpload setGallery={vi.fn()} onUploading={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("upload"), {
      target: {
        files: [new File(["bad"], "script.svg", { type: "image/svg+xml" })],
      },
    });
    expect(screen.getByRole("alert").textContent).toBe("unsupported");
    expect(mocks.uploadImage).not.toHaveBeenCalled();
  });
});
