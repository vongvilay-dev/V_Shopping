
import { APP_CONFIG } from './config.js';

const baseUrl = () => APP_CONFIG.GAS_WEBHOOK_URL;

export async function apiGet(action, extraParams = {}) {
  const url = new URL(baseUrl());
  url.searchParams.set('action', action);
  url.searchParams.set('_', String(Date.now()));
  Object.entries(extraParams).forEach(([k, v]) => {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  });

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function apiPost(payload, adminToken = '') {
  const body = adminToken ? { ...payload, adminToken } : payload;
  const res = await fetch(baseUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// ຟັງຊັນທີ່ທັງ User ແລະ Admin ເອີ້ນໃຊ້ຮ່ວມກັນ
export const StoreAPI = {
  getProducts: () => apiGet('products'),
  getPaymentChannels: () => apiGet('payment_channels'),
  getPromoInfo: () => apiGet('promo_info'),
  checkPromo: (data) => apiPost({ action: 'check_promo', ...data }),
  createOrder: (order) => apiPost({ action: 'create_order', order }),
  cancelOrder: (orderId, customer, total) =>
    apiPost({ action: 'cancel_order', orderId, customer, total, cancelledAt: new Date().toISOString() }),

  // ຟັງຊັນສຳລັບຝັ່ງ Admin
  adminGetOrders: (token) => apiGet('admin_orders', { token }),
  adminSaveProduct: (product, token) => apiPost({ action: 'save_product', product }, token),
  adminDeleteProduct: (productId, token) => apiPost({ action: 'delete_product', productId }, token),
  adminSaveChannels: (channels, token) => apiPost({ action: 'save_channels', channels }, token),
  adminUpdateOrderStatus: (orderId, status, token) =>
    apiPost({ action: 'update_order_status', orderId, status }, token)
};
