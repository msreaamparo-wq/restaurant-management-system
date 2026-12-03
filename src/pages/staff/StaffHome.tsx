import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchOperationalOrders } from "@/services/orders";
import { fetchReservations } from "@/services/reservations";
import { fetchPayments } from "@/services/payments";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { useSettings } from "@/hooks/useSettings";
import { OrderTicket } from "@/features/staff/OrderTicket";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, ErrorState, PageLoader } from "@/components/common/States";
import { manilaToday, timeOnly } from "@/utils/format";
import { ReservationBadge } from "@/components/common/Badge";

const ACTIVE = ["pending", "confirmed", "preparing", "ready", "out_for_delivery"] as const;

export default function StaffHome() {
  const base = useLocation().pathname.startsWith("/admin") ? "/admin" : "/staff";
  const { data: s } = useSettings();
  const today = manilaToday();
  const orders = useQuery({ queryKey: ["ops-orders", "active"], queryFn: () => fetchOperationalOrders({ statuses: [...ACTIVE] }) });
  const done = useQuery({ queryKey: ["ops-orders", "today-done"], queryFn: () => fetchOperationalOrders({ statuses: ["completed"], from: today, to: today }) });
  const res = useQuery({ queryKey: ["ops-reservations", "today"], queryFn: () => fetchReservations({ from: today, to: today, statuses: ["pending", "confirmed", "seated"] }) });
  const pendingRes = useQuery({ queryKey: ["ops-reservations", "pending"], queryFn: () => fetchReservations({ statuses: ["pending"] }) });
  const pays = useQuery({ queryKey: ["ops-payments", "pending"], queryFn: () => fetchPayments(["pending_verification"]) });
  useRealtimeInvalidate("orders", [["ops-orders"]]);
  useRealtimeInvalidate("reservations", [["ops-reservations"]]);
  useRealtimeInvalidate("payments", [["ops-payments"], ["ops-orders"]]);

  if (orders.isLoading) return <PageLoader />;
  if (orders.error) return <ErrorState error={orders.error} onRetry={orders.refetch} />;
  const list = orders.data ?? [];
  const count = (st: string) => list.filter((o) => o.status === st).length;

  return (
    <>
      <PageHeader title="Today">Live board. New orders appear without refreshing.</PageHeader>
      <div className="figures">
        <div className="figure"><div className="figure__label">New orders</div><div className="figure__value">{count("pending")}</div></div>
        <div className="figure"><div className="figure__label">In the kitchen</div><div className="figure__value">{count("confirmed") + count("preparing")}</div></div>
        <div className="figure"><div className="figure__label">Ready / on the road</div><div className="figure__value">{count("ready") + count("out_for_delivery")}</div></div>
        <div className="figure"><div className="figure__label">Completed today</div><div className="figure__value">{done.data?.length ?? "–"}</div></div>
        <div className="figure"><div className="figure__label">Receipts to check</div><div className="figure__value"><Link to={`${base}/payments`}>{pays.data?.length ?? "–"}</Link></div></div>
        <div className="figure"><div className="figure__label">Booking requests</div><div className="figure__value"><Link to={`${base}/reservations`}>{pendingRes.data?.length ?? "–"}</Link></div></div>
      </div>

      <div className="section__head" style={{ marginBottom: "1rem" }}><h2>Open orders</h2><Link to={`${base}/orders`} className="btn btn--ghost btn--sm">All orders</Link></div>
      {list.length === 0 ? <EmptyState title="No open orders.">New orders will appear here as soon as they are placed.</EmptyState> : (
        <div className="board">{list.slice().reverse().map((o) => <OrderTicket key={o.id} o={o} base={base} currency={s?.currency_code} />)}</div>
      )}

      <div className="section__head" style={{ margin: "2.5rem 0 1rem" }}><h2>Tonight's tables</h2><Link to={`${base}/reservations`} className="btn btn--ghost btn--sm">Manage reservations</Link></div>
      {(res.data ?? []).length === 0 ? <p className="muted">No reservations today.</p> : (
        <div className="table-wrap"><table className="data">
          <thead><tr><th>Time</th><th>Guest</th><th>Party</th><th>Table</th><th>Status</th></tr></thead>
          <tbody>{res.data!.map((r) => (
            <tr key={r.id}><td>{timeOnly(r.reservation_date)}</td><td>{r.customer_name}</td><td>{r.party_size}</td>
              <td>{r.dining_tables?.table_number ?? "—"}</td><td><ReservationBadge status={r.status} /></td></tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
