import { supabase } from "@/lib/supabase";
import type { OrderStatus, OrderStatusHistory, OrderWithDetails, Payment, PaymentMethod, OrderType } from "@/types/database";
import { invokeFunction } from "./functions";

const ORDER_SELECT = "*, order_items(*), payments(*)";

function normalize(o: OrderWithDetails): OrderWithDetails {
  return {
    ...o,
    subtotal: Number(o.subtotal), discount: Number(o.discount), delivery_fee: Number(o.delivery_fee),
    tax_amount: Number(o.tax_amount), total: Number(o.total),
    order_items: (o.order_items ?? []).map((i) => ({ ...i, unit_price: Number(i.unit_price), line_total: Number(i.line_total) })),
  };
}

export function paymentOf(o: OrderWithDetails): Payment | null {
  const p = Array.isArray(o.payments) ? o.payments[0] : o.payments;
  return p ? { ...p, amount: Number(p.amount) } : null;
}

export async function fetchMyOrders(userId: string): Promise<OrderWithDetails[]> {
  const { data, error } = await supabase.from("orders").select(ORDER_SELECT)
    .eq("user_id", userId).order("created_at", { ascending: false }).limit(100);
  if (error) throw error;
  return (data as OrderWithDetails[]).map(normalize);
}

export async function fetchOrder(id: string): Promise<OrderWithDetails | null> {
  const { data, error } = await supabase.from("orders").select(ORDER_SELECT).eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? normalize(data as OrderWithDetails) : null;
}

export async function fetchOrderHistory(orderId: string): Promise<OrderStatusHistory[]> {
  const { data, error } = await supabase.from("order_status_history").select("*")
    .eq("order_id", orderId).order("created_at");
  if (error) throw error;
  return data as OrderStatusHistory[];
}

export async function fetchOperationalOrders(filter: { statuses?: OrderStatus[]; from?: string; to?: string; search?: string } = {}) {
  let q = supabase.from("orders").select(ORDER_SELECT).order("created_at", { ascending: false }).limit(200);
  if (filter.statuses?.length) q = q.in("status", filter.statuses);
  if (filter.from) q = q.gte("created_at", `${filter.from}T00:00:00+08:00`);
  if (filter.to) q = q.lt("created_at", new Date(new Date(`${filter.to}T00:00:00+08:00`).getTime() + 86_400_000).toISOString());
  if (filter.search) q = q.or(`order_number.ilike.%${filter.search.replace(/[%,()]/g, "")}%,customer_name.ilike.%${filter.search.replace(/[%,()]/g, "")}%`);
  const { data, error } = await q;
  if (error) throw error;
  return (data as OrderWithDetails[]).map(normalize);
}

export interface PlaceOrderInput {
  order_type: OrderType; customer_name: string; customer_phone: string;
  delivery_address?: string; notes?: string; payment_method: PaymentMethod; idempotency_key: string;
}
export interface PlaceOrderResult { order_id: string; order_number: string; total: number; duplicate: boolean }

export function placeOrder(input: PlaceOrderInput) {
  return invokeFunction<PlaceOrderResult>("place-order", { ...input });
}

export function updateOrderStatus(orderId: string, status: OrderStatus, note?: string) {
  return invokeFunction<{ status: OrderStatus }>("update-order-status", { order_id: orderId, status, note });
}

export async function cancelMyOrder(orderId: string) {
  const { error } = await supabase.rpc("cancel_my_order", { p_order_id: orderId });
  if (error) throw error;
}
