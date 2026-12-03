import { Link } from "react-router-dom";
import type { OrderWithDetails } from "@/types/database";
import { paymentOf } from "@/services/orders";
import { OrderBadge, PaymentBadge } from "@/components/common/Badge";
import { money, timeAgo } from "@/utils/format";
import { OrderActions } from "./OrderActions";

export function OrderTicket({ o, base, currency }: { o: OrderWithDetails; base: string; currency?: string }) {
  const pay = paymentOf(o);
  return (
    <article className={`ticket ${o.status === "pending" ? "ticket--new" : ""}`}>
      <div className="ticket__head">
        <div>
          <Link to={`${base}/orders/${o.id}`} className="ticket__no">{o.order_number}</Link>
          <div className="small muted">{timeAgo(o.created_at)} · {o.order_type === "delivery" ? "Delivery" : "Pickup"}</div>
        </div>
        <OrderBadge status={o.status} />
      </div>
      <div className="small">
        <strong>{o.customer_name}</strong> · <a href={`tel:${o.customer_phone}`}>{o.customer_phone}</a>
        {o.delivery_address && <div className="muted">{o.delivery_address}</div>}
      </div>
      <ul className="ticket__items">
        {o.order_items.map((i) => <li key={i.id}><b>{i.quantity}×</b><span>{i.product_name_snapshot}</span></li>)}
      </ul>
      {o.notes && <div className="small">Note: {o.notes}</div>}
      <div className="row row--between small">
        <span>{pay && <>{pay.payment_method === "gcash" ? "GCash" : "Cash"} <PaymentBadge status={pay.payment_status} /></>}</span>
        <strong className="num">{money(o.total, currency)}</strong>
      </div>
      <OrderActions orderId={o.id} type={o.order_type} status={o.status} compact />
    </article>
  );
}
