import { Check } from "lucide-react";
import type { OrderStatusHistory, OrderStatus, OrderType } from "@/types/database";
import { orderStatusLabel, timeOnly } from "@/utils/format";
import { trackingSteps } from "@/utils/orderFlow";

export function OrderTracker({ type, status, history }: { type: OrderType; status: OrderStatus; history: OrderStatusHistory[] }) {
  if (status === "cancelled" || status === "rejected") {
    const last = [...history].reverse().find((h) => h.new_status === status);
    return (
      <div className="state state--error" style={{ padding: "1rem 0", textAlign: "left" }}>
        <p className="state__title">{orderStatusLabel[status]}</p>
        {last?.note && <p className="muted">{last.note}</p>}
      </div>
    );
  }
  const steps = trackingSteps(type);
  const idx = steps.indexOf(status);
  return (
    <ol className="tracker">
      {steps.map((st, i) => {
        const at = history.find((h) => h.new_status === st);
        const cls = i < idx || status === "completed" ? "done" : i === idx ? "current" : "";
        return (
          <li key={st} className={cls}>
            <span className="tracker__mark">{cls === "done" && <Check size={13} />}</span>
            <div>
              <div className="tracker__label">{st === "ready" && type === "pickup" ? "Ready for pickup" : orderStatusLabel[st]}</div>
              {at && <div className="small muted">{timeOnly(at.created_at)}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
