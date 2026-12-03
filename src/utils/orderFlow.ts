import type { OrderStatus, OrderType } from "@/types/database";

/** Mirrors private.order_transition_allowed() so staff only see valid buttons.
 *  The database remains the authority. */
export function nextStatuses(type: OrderType, from: OrderStatus): OrderStatus[] {
  switch (from) {
    case "pending": return ["confirmed", "rejected"];
    case "confirmed": return ["preparing", "cancelled"];
    case "preparing": return ["ready", "cancelled"];
    case "ready": return type === "delivery" ? ["out_for_delivery"] : ["completed"];
    case "out_for_delivery": return ["completed"];
    default: return [];
  }
}

export const actionLabel: Record<OrderStatus, string> = {
  pending: "Pending", confirmed: "Accept order", preparing: "Start preparing", ready: "Mark ready",
  out_for_delivery: "Send out for delivery", completed: "Complete order", cancelled: "Cancel order", rejected: "Reject order",
};

export function trackingSteps(type: OrderType): OrderStatus[] {
  return type === "delivery"
    ? ["pending", "confirmed", "preparing", "ready", "out_for_delivery", "completed"]
    : ["pending", "confirmed", "preparing", "ready", "completed"];
}
