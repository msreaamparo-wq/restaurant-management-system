import type { OrderStatus, PaymentStatus, ReservationStatus } from "@/types/database";
import { orderStatusLabel, paymentStatusLabel, reservationStatusLabel } from "@/utils/format";

type Tone = "neutral" | "info" | "good" | "warn" | "bad";

const orderTone: Record<OrderStatus, Tone> = {
  pending: "warn", confirmed: "info", preparing: "info", ready: "good", out_for_delivery: "info",
  completed: "good", cancelled: "neutral", rejected: "bad",
};
const payTone: Record<PaymentStatus, Tone> = {
  unpaid: "neutral", pending_verification: "warn", paid: "good", failed: "bad", refunded: "neutral",
};
const resTone: Record<ReservationStatus, Tone> = {
  pending: "warn", confirmed: "good", seated: "info", completed: "neutral", cancelled: "neutral", rejected: "bad",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}
export const OrderBadge = ({ status }: { status: OrderStatus }) => <Badge tone={orderTone[status]}>{orderStatusLabel[status]}</Badge>;
export const PaymentBadge = ({ status }: { status: PaymentStatus }) => <Badge tone={payTone[status]}>{paymentStatusLabel[status]}</Badge>;
export const ReservationBadge = ({ status }: { status: ReservationStatus }) => <Badge tone={resTone[status]}>{reservationStatusLabel[status]}</Badge>;
