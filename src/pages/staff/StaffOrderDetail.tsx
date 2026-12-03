import { Link, useLocation, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchOrder, fetchOrderHistory, paymentOf } from "@/services/orders";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { useSettings } from "@/hooks/useSettings";
import { OrderActions } from "@/features/staff/OrderActions";
import { PaymentReview } from "@/features/payments/PaymentReview";
import { OrderBadge } from "@/components/common/Badge";
import { EmptyState, ErrorState, PageLoader } from "@/components/common/States";
import { dateTime, money, orderStatusLabel } from "@/utils/format";

export default function StaffOrderDetail() {
  const { id = "" } = useParams();
  const base = useLocation().pathname.startsWith("/admin") ? "/admin" : "/staff";
  const { data: s } = useSettings();
  const q = useQuery({ queryKey: ["order", id], queryFn: () => fetchOrder(id) });
  const h = useQuery({ queryKey: ["order-history", id], queryFn: () => fetchOrderHistory(id) });
  useRealtimeInvalidate("orders", [["order", id], ["order-history", id]], { filter: `id=eq.${id}` });
  useRealtimeInvalidate("payments", [["order", id]], { filter: `order_id=eq.${id}` });
  if (q.isLoading) return <PageLoader />;
  if (q.error) return <ErrorState error={q.error} onRetry={q.refetch} />;
  const o = q.data;
  if (!o) return <EmptyState title="Order not found." action={<Link className="btn btn--primary" to={`${base}/orders`}>Back to orders</Link>} />;
  const pay = paymentOf(o);
  const cur = s?.currency_code;
  return (
    <>
      <Link to={`${base}/orders`} className="btn btn--link small">All orders</Link>
      <div className="row row--between" style={{ margin: "1rem 0 1.5rem" }}>
        <div><h1 style={{ margin: 0 }}>{o.order_number}</h1><p className="muted small" style={{ margin: 0 }}>{dateTime(o.created_at)} · {o.order_type}</p></div>
        <OrderBadge status={o.status} />
      </div>
      <div className="checkout">
        <section className="stack">
          <div className="panel">
            <h2 className="panel__title">Next step</h2>
            <OrderActions orderId={o.id} type={o.order_type} status={o.status} />
            {["completed", "cancelled", "rejected"].includes(o.status) && <p className="muted small">This order is closed.</p>}
          </div>
          <div className="panel">
            <h2 className="panel__title">Customer</h2>
            <p style={{ margin: 0 }}><strong>{o.customer_name}</strong> · <a href={`tel:${o.customer_phone}`}>{o.customer_phone}</a></p>
            {o.delivery_address && <p className="muted" style={{ margin: ".3rem 0 0" }}>{o.delivery_address}</p>}
            {o.notes && <p style={{ margin: ".6rem 0 0" }}>Note: {o.notes}</p>}
          </div>
          {pay && <div className="panel"><h2 className="panel__title">Payment</h2><PaymentReview payment={pay} orderNumber={o.order_number} currency={cur} /></div>}
          <div className="panel">
            <h2 className="panel__title">History</h2>
            <ul className="list">{(h.data ?? []).map((e) => (
              <li key={e.id} className="list-item small"><span>{orderStatusLabel[e.new_status]}{e.note ? ` — ${e.note}` : ""}</span><span className="muted">{dateTime(e.created_at)}</span></li>
            ))}</ul>
          </div>
        </section>
        <aside className="panel">
          <h2 className="panel__title">Items</h2>
          {o.order_items.map((i) => <div key={i.id} className="summary-line"><span><b>{i.quantity}×</b> {i.product_name_snapshot}</span><span>{money(i.line_total, cur)}</span></div>)}
          <div className="summary-line" style={{ borderTop: "1px solid var(--line)", marginTop: ".4rem" }}><span>Subtotal</span><span>{money(o.subtotal, cur)}</span></div>
          {o.delivery_fee > 0 && <div className="summary-line"><span>Delivery</span><span>{money(o.delivery_fee, cur)}</span></div>}
          {o.tax_amount > 0 && <div className="summary-line"><span>Tax</span><span>{money(o.tax_amount, cur)}</span></div>}
          <div className="summary-line summary-line--total"><span>Total</span><span>{money(o.total, cur)}</span></div>
          <p className="small muted">Amounts are fixed when the order is placed and cannot be edited.</p>
        </aside>
      </div>
    </>
  );
}
