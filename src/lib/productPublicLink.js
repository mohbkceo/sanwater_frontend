import { publicSiteUrl } from "./publicLinks";
import { isCommerceEnabled, landingPageUrl } from "./landingLinks";
// Match the existing public API gates; editorial status alone is not a legacy visibility gate.
export function productPublicLink(product) {
  if (!product.isActive) return null;
  // E-commerce products are not in the public catalog: their landing page is
  // their only public URL, and it exists only once they are sellable.
  if (isCommerceEnabled(product))
    return product.commerce?.published &&
      ["ecommerce", "both"].includes(product.salesMode)
      ? landingPageUrl(product.serialNumber)
      : null;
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
