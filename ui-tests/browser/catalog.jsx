// Local browser QA only. Vite's production entry does not include this fixture.
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { I18nProvider } from "../../src/lib/i18n";
import { generateCombinations, summary } from "../../src/lib/productVariants";
import * as apis from "../../src/services/baseAPIs";
import { setCsrfToken } from "../../src/services/csrfToken";
import DashboardLayout from "../../src/layouts/DashboardLayout";
import ProductForm from "../../src/components/products/ProductForm";
import ProductsList from "../../src/routes/sanwatergroup/products/ProductsList";
import ShippingPricesPage from "../../src/routes/sanwatergroup/products/ShippingPricesPage";
import FamiliesControlPage from "../../src/routes/sanwatergroup/products/families/FamiliesControlPage";
import CommerceAnalytics from "../../src/routes/sanwatergroup/ecommerce/CommerceAnalytics";
import "../../src/index.css";
const query = new URLSearchParams(window.location.search);
const language = query.get("lang") || "en";
localStorage.setItem("lang", language);
localStorage.setItem("role", "super_admin");
localStorage.setItem("public_id", "catalog-browser-fixture");
const family = {
  _id: "100000000000000000000001",
  name: "Bathroom fittings",
  slug: "bathroom",
  productCount: 12,
  subFamilyCount: 1,
  isActive: true,
  subFamilies: [
    {
      _id: "100000000000000000000002",
      name: "Shower columns",
      slug: "columns",
      isActive: true,
      productCount: 12,
    },
  ],
};
const options = [
  {
    id: "color",
    name: "Color",
    type: "color",
    values: [
      { id: "black", label: "Black", swatchHex: "#202020" },
      { id: "chrome", label: "Chrome", swatchHex: "#C0C0C0" },
    ],
  },
  {
    id: "size",
    name: "Size",
    type: "size",
    values: [
      { id: "200", label: "200 mm" },
      { id: "300", label: "300 mm" },
    ],
  },
];
const product = {
  _id: "200000000000000000000001",
  serialNumber: "qa-product",
  name: "Thermostatic shower column",
  productId: "SC-240",
  family,
  subFamily: family.subFamilies[0],
  gallery: ["/logo.svg"],
  prices: { productPrice: 24500 },
  status: "draft",
  isActive: false,
  isEcommerce: true,
  variantSchemaVersion: 2,
  catalogRevision: 0,
  variantOptions: options,
  variantsV2: generateCombinations(options).variants.map((v, i) => ({
    ...v,
    sku: `SC-240-${i + 1}`,
    trackInventory: true,
    stockQuantity: i * 4,
    priceOverride: i > 1 ? 26500 : null,
  })),
  shortDescription:
    "A precise thermostat, overhead rain shower and hand shower in one column.",
  description: "",
  documents: [],
  specifications: [],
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
      name: "Alger Centre",
      homePrice: null,
      stopDeskPrice: 0,
      homeEnabled: true,
      stopDeskEnabled: true,
      offices: [
        { code: "A1", name: "Centre", address: "Pickup office", enabled: true },
      ],
    },
    {
      code: "02",
      name: "Dar El Beida",
      homePrice: 600,
      stopDeskPrice: null,
      homeEnabled: false,
      stopDeskEnabled: true,
      offices: [],
    },
  ],
};
window.__catalogQA = { requests: [] };
setCsrfToken("local-qa-only");
for (const api of Object.values(apis)) {
  if (!api?.defaults) continue;
  api.defaults.adapter = async (config) => {
    window.__catalogQA.requests.push({
      method: config.method,
      url: config.url,
      data: config.data,
    });
    let data;
    if (api === apis.familyAPI) data = { families: [family] };
    else if (api === apis.shippingAPI)
      data = { revision: 1, wilayas: [wilaya] };
    else if (api === apis.userAPI)
      data = {
        role: "super_admin",
        permissions: [],
        fullName: "QA Administrator",
        email: "qa@example.test",
      };
    else if (api === apis.analyticsAPI)
      data = {
        rows: [
          {
            productId: product._id,
            product: product.name,
            uniqueViews: 42,
            salesIntent: 5,
            qualifiedLeads: 2,
          },
        ],
      };
    else if (api === apis.ecommerceAPI)
      data = {
        totalOrders: 0,
        deliveredOrders: 0,
        returnedOrders: 0,
        byProduct: [],
        bySource: [],
        byWilaya: [],
        timeSeries: { rows: [], unit: "orders", missing: "unknown" },
        distribution: { rows: [], unit: "orders" },
      };
    else if (api === apis.productAPI && config.url.includes("health"))
      data = { total: 12, essentialsComplete: 10 };
    else if (api === apis.productAPI && config.method === "get")
      data = {
        products: [{ ...product, catalogSummary: summary(product) }],
        totalCount: 1,
        totalPages: 1,
        page: 1,
      };
    else data = { ...product, catalogRevision: 1 };
    return {
      data: { success: true, data },
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    };
  };
}
const base = "/sanwater/admins/secure";
const screen = query.get("screen") || "editor";
const route = {
  editor: "/products/edit?serialNumber=qa-product",
  list: "/products",
  shipping: "/products/shipping",
  families: "/products/families",
  analytics: "/ecommerce/analytics",
}[screen];
createRoot(document.getElementById("root")).render(
  <I18nProvider>
    <MemoryRouter initialEntries={[base + route]}>
      <Routes>
        <Route path={base} element={<DashboardLayout />}>
          <Route
            path="products/edit"
            element={<ProductForm product={product} />}
          />
          <Route path="products" element={<ProductsList />} />
          <Route path="products/shipping" element={<ShippingPricesPage />} />
          <Route path="products/families" element={<FamiliesControlPage />} />
          <Route path="ecommerce/analytics" element={<CommerceAnalytics />} />
        </Route>
      </Routes>
    </MemoryRouter>
  </I18nProvider>,
);
