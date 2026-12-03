import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchDashboardStats, fetchSalesReport } from "@/services/admin";
import { fetchOperationalOrders, paymentOf } from "@/services/orders";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { useSettings } from "@/hooks/useSettings";
import { BarChart } from "@/features/admin/BarChart";
import { OrderBadge, PaymentBadge } from "@/components/common/Badge";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorState, PageLoader } from "@/components/common/States";
import { manilaToday, money, timeAgo } from "@/utils/format";

export default function AdminDashboard() {
  const { data: s } = useSettings();
  const cur = s?.currency_code;
  const stats = useQuery({ queryKey: ["admin-stats"], queryFn: fetchDashboardStats });
  const trend = useQuery({ queryKey: ["admin-report", "30d"], queryFn: () => fetchSalesReport(manilaToday(-29), manilaToday()) });
  const recent = useQuery({ queryKey: ["ops-orders", "recent"], queryFn: () => fetchOperationalOrders({}) });
  useRealtimeInvalidate("orders", [["admin-stats"], ["ops-orders"]]);
  useRealtimeInvalidate("payments", [["admin-stats"]]);

  if (stats.isLoading) return <PageLoader />;
  if (stats.error) return <ErrorState error={stats.error} onRetry={stats.refetch} />;
  const st = stats.data!;
  return (
    <>
      <PageHeader title="Dashboard" actions={<Link className="btn btn--ghost btn--sm" to="/admin/reports">Full reports</Link>}>
        Sales count completed orders only, in Philippine time.
      </PageHeader>
      <div className="figures">
        <div className="figure"><div className="figure__label">Today</div><div className="figure__value">{money(st.sales_today, cur)}</div></div>
        <div className="figure"><div className="figure__label">This week</div><div className="figure__value">{money(st.sales_week, cur)}</div></div>
        <div className="figure"><div className="figure__label">This month</div><div className="figure__value">{money(st.sales_month, cur)}</div></div>
        <div className="figure"><div className="figure__label">All time</div><div className="figure__value">{money(st.sales_total, cur)}</div></div>
      </div>
      <div className="figures">
        <div className="figure"><div className="figure__label">Orders</div><div className="figure__value">{st.orders_total}</div></div>
        <div className="figure"><div className="figure__label">Waiting to accept</div><div className="figure__value"><Link to="/admin/orders">{st.orders_pending}</Link></div></div>
        <div className="figure"><div className="figure__label">In progress</div><div className="figure__value">{st.orders_active}</div></div>
        <div className="figure"><div className="figure__label">Completed</div><div className="figure__value">{st.orders_completed}</div></div>
        <div className="figure"><div className="figure__label">Booking requests</div><div className="figure__value"><Link to="/admin/reservations">{st.reservations_pending}</Link></div></div>
        <div className="figure"><div className="figure__label">Receipts to check</div><div className="figure__value"><Link to="/admin/payments">{st.payments_pending}</Link></div></div>
      </div>

      <div className="checkout">
        <section className="panel">
          <h2 className="panel__title">Revenue, last 30 days</h2>
          {trend.data ? <BarChart rows={trend.data.daily} currency={cur} /> : <PageLoader />}
          <h2 className="panel__title" style={{ marginTop: "1.5rem" }}>Recent orders</h2>
          <div className="table-wrap"><table className="data">
            <thead><tr><th>Order</th><th>When</th><th>Status</th><th>Payment</th><th className="num">Total</th></tr></thead>
            <tbody>{(recent.data ?? []).slice(0, 8).map((o) => {
              const p = paymentOf(o);
              return <tr key={o.id}><td><Link to={`/admin/orders/${o.id}`}>{o.order_number}</Link></td><td>{timeAgo(o.created_at)}</td>
                <td><OrderBadge status={o.status} /></td><td>{p && <PaymentBadge status={p.payment_status} />}</td><td className="num">{money(o.total, cur)}</td></tr>;
            })}</tbody>
          </table></div>
        </section>
        <aside className="stack">
          <div className="panel">
            <h2 className="panel__title">Best sellers, 30 days</h2>
            {(trend.data?.best_sellers ?? []).length === 0 ? <p className="small muted">No completed orders yet.</p> :
              trend.data!.best_sellers.slice(0, 5).map((b) => {
                const top = trend.data!.best_sellers[0].quantity;
                return <div key={b.name} style={{ marginBottom: ".7rem" }}>
                  <div className="summary-line small" style={{ padding: 0 }}><span>{b.name}</span><span>{b.quantity} sold</span></div>
                  <div className="meter"><span style={{ width: `${(b.quantity / top) * 100}%` }} /></div>
                </div>;
              })}
          </div>
          <div className="panel">
            <h2 className="panel__title">Stock alerts</h2>
            {st.low_stock.length === 0 ? <p className="small muted">No tracked items are running low.</p> : (
              <ul className="list">{st.low_stock.map((p) => (
                <li key={p.id} className="list-item small"><span>{p.name}</span><span className={p.stock_quantity === 0 ? "field__error" : ""}>{p.stock_quantity} left</span></li>
              ))}</ul>
            )}
            {st.unavailable_products > 0 && <p className="small muted" style={{ marginTop: ".75rem" }}>{st.unavailable_products} item(s) marked unavailable.</p>}
            <Link to="/admin/inventory" className="btn btn--link small">Manage inventory</Link>
          </div>
        </aside>
      </div>
    </>
  );
}
