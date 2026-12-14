import { commerce } from '@/services/ecommerce';

const requestId = () => crypto.randomUUID();

/** Every order change carries the revision it was based on and a fresh request id. */
export const orderAction = (order, data) =>
  commerce(`/orders/${order._id}/actions`, 'post', { ...data, revision: order.revision, requestId: requestId() });

export const bulkOrderAction = (orders, body) =>
  commerce('/orders/bulk/action', 'post', {
    ...body,
    orders: orders.map((o) => ({ id: o._id, revision: o.revision, requestId: requestId() })),
  });

export const nextOrder = (id, query) => commerce(`/orders/${id}/next${query ? `?${query}` : ''}`);

/** Fetch up to `max` orders for the current filters, 100 at a time. */
export async function fetchOrdersForExport(query, max = 1000) {
  const rows = [];
  for (let page = 1; rows.length < max; page += 1) {
    const params = new URLSearchParams(query);
    params.set('page', String(page));
    params.set('limit', '100');
    const data = await commerce(`/orders?${params}`);
    rows.push(...data.orders);
    if (data.orders.length < 100 || rows.length >= data.count) break;
  }
  return rows.slice(0, max);
}
