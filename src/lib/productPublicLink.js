import { publicSiteUrl } from "./publicLinks";
// Match the existing public API gates; editorial status alone is not a legacy visibility gate.
export function productPublicLink(product) {
  if (!product.isActive) return null;
  const reference = encodeURIComponent(product.serialNumber);
  if (
    product.commerce?.published &&
    ["ecommerce", "both"].includes(product.salesMode)
  )
    return publicSiteUrl(`/products/landing_product/${reference}`);
  if (product.commerce && !product.commerce.published) return null;
  if (
    !product.family ||
    !product.subFamily ||
    product.family.isActive === false ||
    product.subFamily.isActive === false
  )
    return null;
  return publicSiteUrl(
    `/products/view/${encodeURIComponent(product.slug || product.serialNumber)}`,
  );
}
