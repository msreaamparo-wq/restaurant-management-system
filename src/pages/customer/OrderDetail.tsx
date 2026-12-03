import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { cancelMyOrder, fetchOrder, fetchOrderHistory, paymentOf } from "@/services/orders";
import { useSettings } from "@/hooks/useSettings";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { OrderTracker } from "@/features/orders/OrderTracker";
import { GcashProofForm } from "@/features/payments/GcashProofForm";
import { OrderBadge, PaymentBadge } from "@/components/common/Badge";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState, ErrorState, PageLoader } from "@/components/common/States";
import { useToast } from "@/components/common/Toast";
import { dateTime, money } from "@/utils/format";
import { errorMessage } from "@/utils/errors";

export default function OrderDetail() {
  const { id = "" } = useParams();
  const loc = useLocation();
  const placed = (loc.state as { placed?: string } | null)?.placed;
  const { data: s } = useSettings();
  const qc = useQueryClient();
  const toast = useToast();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const order = useQuery({ queryKey: ["order", id], queryFn: () => fetchOrder(id) });
  const history = useQuery({ queryKey: ["order-history", id], queryFn: () => fetchOrderHistory(id) });
  useRealtimeInvalidate("orders", [["order", id], ["order-history", id]], { filter: `id=eq.${id}` });
  useRealtimeInvalidate("payments", [["order", id]], { filter: `order_id=eq.${id}` });
  const cancel = useMutation({
    mutationFn: () => cancelMyOrder(id),
    onSuccess: () => { setConfirmCancel(false); toast("Order cancelled"); void qc.invalidateQueries({ queryKey: ["order", id] }); void qc.invalidateQueries({ queryKey: ["order-history", id] }); },
    onError: (e) => { setConfirmCancel(false); toast(errorMessage(e), "bad"); },
  });

  if (order.isLoading) return <PageLoader />;
  if (order.error) return <ErrorState error={order.error} onRetry={order.refetch} />;
  const o = order.data;
  if (!o) return <EmptyState title="Order not found." action={<Link className="btn btn--primary" to="/orders">See your orders</Link>} />;
  const pay = paymentOf(o);
  const cur = s?.currency_code;
  const needsProof = pay?.payment_method === "gcash" && (pay.payment_status === "unpaid" || pay.payment_status === "failed")
    && !["cancelled", "rejected"].includes(o.status);

  return (
    <div className="checkout">
      <section className="stack">
        {placed && <div className="panel" role="status"><strong>Order placed.</strong> Your order number is {placed}. This page updates by itself.</div>}
        <div className="row row--between">
          <div>
            <h1 style={{ marginBottom: ".2rem" }}>Order {o.order_number}</h1>
            <p className="muted small">{dateTime(o.created_at)} · {o.order_type === "delivery" ? "Delivery" : "Pickup"}</p>
          </div>
          <OrderBadge status={o.status} />
        </div>
        <div className="panel">
          <h2 className="panel__title">Progress</h2>
          <OrderTracker type={o.order_type} status={o.status} history={history.data ?? []} />
          {o.status === "pending" && (
            <button className="btn btn--ghost btn--sm" onClick={() => setConfirmCancel(true)}>Cancel order</button>
          )}
        </div>
        {pay && (
          <div className="panel">
            <div className="row row--between"><h2 className="panel__title" style={{ margin: 0 }}>Payment · {pay.payment_method === "gcash" ? "GCash" : "Cash"}</h2><PaymentBadge status={pay.payment_status} /></div>
            {pay.reference_code && <p className="small muted" style={{ marginTop: ".5rem" }}>Reference {pay.reference_code}</p>}
            {pay.payment_status === "failed" && pay.verification_note && <p className="field__error">{pay.verification_note}</p>}
            {pay.payment_status === "pending_verification" && <p className="small muted">Staff are checking your receipt.</p>}
            {needsProof && (
              <div style={{ marginTop: "1rem" }}>
                <p className="small">Send <strong>{money(o.total, cur)}</strong> to {s?.gcash_account_name} · <strong>{s?.gcash_number}</strong>, then add your receipt.</p>
                <GcashProofForm orderId={o.id} />
              </div>
            )}
            {pay.payment_method === "cash" && pay.payment_status === "unpaid" && <p className="small muted" style={{ marginTop: ".5rem" }}>Pay {money(o.total, cur)} in cash on {o.order_type}.</p>}
          </div>
        )}
      </section>
      <aside className="panel">
        <h2 className="panel__title">Items</h2>
        {o.order_items.map((i) => (
          <div key={i.id} className="summary-line small"><span>{i.quantity} × {i.product_name_snapshot}</span><span>{money(i.line_total, cur)}</span></div>
        ))}
        <div className="summary-line" style={{ borderTop: "1px solid var(--line)", marginTop: ".4rem", paddingTop: ".6rem" }}><span>Subtotal</span><span>{money(o.subtotal, cur)}</span></div>
        {o.discount > 0 && <div className="summary-line"><span>Discount</span><span>−{money(o.discount, cur)}</span></div>}
        {o.delivery_fee > 0 && <div className="summary-line"><span>Delivery</span><span>{money(o.delivery_fee, cur)}</span></div>}
        {o.tax_amount > 0 && <div className="summary-line"><span>Tax</span><span>{money(o.tax_amount, cur)}</span></div>}
        <div className="summary-line summary-line--total"><span>Total</span><span>{money(o.total, cur)}</span></div>
        <div className="small muted" style={{ marginTop: "1rem" }}>
          <p>{o.customer_name} · {o.customer_phone}</p>
          {o.delivery_address && <p>{o.delivery_address}</p>}
          {o.notes && <p>Note: {o.notes}</p>}
        </div>
      </aside>
      <ConfirmDialog open={confirmCancel} title="Cancel this order?" confirmLabel="Cancel order" tone="danger"
        busy={cancel.isPending} onCancel={() => setConfirmCancel(false)} onConfirm={() => cancel.mutate()}>
        The kitchen has not accepted it yet, so nothing will be prepared.
      </ConfirmDialog>
    </div>
  );
}
