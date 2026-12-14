import { ecommerceAPI } from "./baseAPIs";
export async function commerce(path, method = "get", data, key, config = {}) {
  const result = await ecommerceAPI.request({
    ...config,
    url: path,
    method,
    ...(method === "get" ? { params: data } : { data }),
    ...(key ? { headers: { "Idempotency-Key": key } } : {}),
  });
  return result.data.data;
}

export const guestRequest = (signal) => ({ publicStorefront: true, timeout: 15000, signal });
export const getLandingProduct = (serialNumber, signal) =>
  commerce(`/products/${encodeURIComponent(serialNumber)}`, "get", { by: "serial" }, undefined, guestRequest(signal));
