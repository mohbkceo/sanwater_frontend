import { productAPI } from "../baseAPIs";

export const createProduct = async (data) => {
    const res = await productAPI.post("/", data);
    return res.data;
};

export const getProducts = async (params = {}, config = {}) => {
  const { isAdmin, ...query } = params;
  const res = await productAPI.get(isAdmin ? "/admin" : "/", { ...config, params: query });
  return res.data;
};

export const getProduct = async (serialNumber, { isAdmin = false } = {}) => {
    const res = await productAPI.get(`${isAdmin ? '/admin' : ''}/${encodeURIComponent(serialNumber)}`);
    return res.data;
};

export const updateProduct = async (serialNumber, data) => {
    const res = await productAPI.put(`/${encodeURIComponent(serialNumber)}`, data);
    return res.data;
};

export const deleteProduct = async (serialNumber) => {
    const res = await productAPI.delete(`/${encodeURIComponent(serialNumber)}`);
    return res.data;
};
export const duplicateProduct = async serialNumber => (await productAPI.post(`/admin/${encodeURIComponent(serialNumber)}/duplicate`)).data;
export const bulkUpdateProducts = async (items, changes) => (await productAPI.post('/admin/bulk', { items, changes })).data;
export const getCatalogHealth = async () => (await productAPI.get('/admin/health')).data.data;

