import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/AuthProvider";
import { fetchMyOrders, paymentOf } from "@/services/orders";
import { useSettings } from "@/hooks/useSettings";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { OrderBadge, PaymentBadge } from "@/components/common/Badge";
import { EmptyState, ErrorState, PageLoader } from "@/components/common/States";
import { PageHeader } from "@/components/common/PageHeader";
import { dateTime, money } from "@/utils/format";

export default function Orders() {
  const { user } = useAuth();
  const { data: s } = useSettings();
  const key = ["orders", user?.id];
  const q = useQuery({ queryKey: key, queryFn: () => fetchMyOrders(user!.id), enabled: !!user });
  useRealtimeInvalidate("orders", [key], { filter: user ? `user_id=eq.${user.id}` : undefined, enabled: !!user });
  if (q.isLoading) return <PageLoader />;
  if (q.error) return <ErrorState error={q.error} onRetry={q.refetch} />;
  const orders = q.data ?? [];
  return (
    <>
      <PageHeader title="Your orders" />
      {orders.length === 0 ? (
        <EmptyState title="No orders yet." action={<Link to="/menu" className="btn btn--primary">Order now</Link>} />
      ) : (
        <ul className="list">
          {orders.map((o) => {
            const pay = paymentOf(o);
            return (
              <li key={o.id}>
                <Link to={`/orders/${o.id}`} className="list-item">
                  <div>
                    <div className="list-item__title">{o.order_number}</div>
                    <div className="small muted">{dateTime(o.created_at)} · {o.order_items.reduce((n, i) => n + i.quantity, 0)} items · {o.order_type}</div>
                  </div>
                  <div className="row" style={{ justifyContent: "flex-end" }}>
                    {pay && <PaymentBadge status={pay.payment_status} />}
                    <OrderBadge status={o.status} />
                    <strong className="num">{money(o.total, s?.currency_code)}</strong>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
