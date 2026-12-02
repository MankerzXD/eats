import { OrderStatus, OrderType } from '@/types/database';

export interface TrackedOrderSummary {
  id: string;
  order_number: number;
  order_type: OrderType;
  table_number: string | null;
  status: OrderStatus;
  total_amount: number;
  created_at: string;
  updated_at: string;
}

const MAX_ORDER_AGE_MS = 12 * 60 * 60 * 1000; // 12 hours

function getStorageKey(businessSlug: string) {
  return `mankerz_active_orders_${businessSlug}`;
}

export function getActiveOrders(businessSlug: string): TrackedOrderSummary[] {
  if (typeof window === 'undefined' || !businessSlug) return [];
  try {
    const raw = localStorage.getItem(getStorageKey(businessSlug));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const now = Date.now();
    const fresh = parsed.filter((item: TrackedOrderSummary) => {
      if (!item?.id) return false;
      const created = item.created_at ? new Date(item.created_at).getTime() : now;
      return now - created < MAX_ORDER_AGE_MS;
    });

    if (fresh.length !== parsed.length) {
      localStorage.setItem(getStorageKey(businessSlug), JSON.stringify(fresh));
    }

    return fresh;
  } catch {
    return [];
  }
}

export function saveActiveOrder(businessSlug: string, order: TrackedOrderSummary): void {
  if (typeof window === 'undefined' || !businessSlug || !order?.id) return;
  try {
    const current = getActiveOrders(businessSlug);
    const filtered = current.filter((o) => o.id !== order.id);
    const next = [order, ...filtered].slice(0, 5);
    localStorage.setItem(getStorageKey(businessSlug), JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('mankerz-active-orders-updated', { detail: { businessSlug } }));
  } catch (err) {
    console.warn('Could not persist active order:', err);
  }
}

export function updateActiveOrderStatus(
  businessSlug: string,
  orderId: string,
  status: OrderStatus
): void {
  if (typeof window === 'undefined' || !businessSlug || !orderId) return;
  try {
    const current = getActiveOrders(businessSlug);
    const next = current.map((o) =>
      o.id === orderId ? { ...o, status, updated_at: new Date().toISOString() } : o
    );
    localStorage.setItem(getStorageKey(businessSlug), JSON.stringify(next));
  } catch {}
}

export function dismissActiveOrder(businessSlug: string, orderId: string): void {
  if (typeof window === 'undefined' || !businessSlug || !orderId) return;
  try {
    const current = getActiveOrders(businessSlug);
    const next = current.filter((o) => o.id !== orderId);
    localStorage.setItem(getStorageKey(businessSlug), JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('mankerz-active-orders-updated', { detail: { businessSlug } }));
  } catch {}
}
