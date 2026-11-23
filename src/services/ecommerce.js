import { ecommerceAPI } from "./baseAPIs";
export async function commerce(path, method = "get", data, key) {
  const result = await ecommerceAPI.request({
    url: path,
    method,
    ...(method === "get" ? { params: data } : { data }),
    ...(key ? { headers: { "Idempotency-Key": key } } : {}),
  });
  return result.data.data;
}
