import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchOperationalOrders, paymentOf } from "@/services/orders";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { useSettings } from "@/hooks/useSettings";
import { OrderTicket } from "@/features/staff/OrderTicket";
import { OrderActions } from "@/features/staff/OrderActions";
import { OrderBadge, PaymentBadge } from "@/components/common/Badge";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, ErrorState, PageLoader } from "@/components/common/States";
import { dateTime, manilaToday, money, orderStatusLabel } from "@/utils/format";
import type { OrderStatus } from "@/types/database";

const ALL: OrderStatus[] = ["pending", "confirmed", "preparing", "ready", "out_for_delivery", "completed", "cancelled", "rejected"];

export default function StaffOrders({ admin = false }: { admin?: boolean }) {
  const base = useLocation().pathname.startsWith("/admin") ? "/admin" : "/staff";
  const { data: s } = useSettings();
  const [view, setView] = useState<"board" | "table">(admin ? "table" : "board");
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [from, setFrom] = useState(manilaToday(-6));
  const [to, setTo] = useState(manilaToday());
  const [search, setSearch] = useState("");
  const filter = { statuses: status ? [status] : undefined, from, to, search: search.trim() || undefined };
  const q = useQuery({ queryKey: ["ops-orders", "list", filter], queryFn: () => fetchOperationalOrders(filter) });
  useRealtimeInvalidate("orders", [["ops-orders"]]);

  return (
    <>
      <PageHeader title="Orders" actions={
        <div className="tabs" role="group" aria-label="View">
          <button className="tab" aria-pressed={view === "board"} onClick={() => setView("board")}>Tickets</button>
          <button className="tab" aria-pressed={view === "table"} onClick={() => setView("table")}>Table</button>
        </div>} />
      <div className="filters">
        <label className="field"><span className="field__label">Status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as OrderStatus | "")}>
            <option value="">All statuses</option>
            {ALL.map((st) => <option key={st} value={st}>{orderStatusLabel[st]}</option>)}
          </select></label>
        <label className="field"><span className="field__label">From</span><input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="field"><span className="field__label">To</span><input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
        <label className="field" style={{ flex: 1 }}><span className="field__label">Search</span><input type="search" placeholder="Order no. or customer" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      </div>
      {q.isLoading ? <PageLoader /> : q.error ? <ErrorState error={q.error} onRetry={q.refetch} /> : (q.data ?? []).length === 0 ? (
        <EmptyState title="No orders match these filters." />
      ) : view === "board" ? (
        <div className="board">{q.data!.map((o) => <OrderTicket key={o.id} o={o} base={base} currency={s?.currency_code} />)}</div>
      ) : (
        <div className="table-wrap"><table className="data">
          <thead><tr><th>Order</th><th>Placed</th><th>Customer</th><th>Type</th><th>Payment</th><th>Status</th><th className="num">Total</th><th>Next step</th></tr></thead>
          <tbody>{q.data!.map((o) => {
            const pay = paymentOf(o);
            return (
              <tr key={o.id}>
                <td><Link to={`${base}/orders/${o.id}`}>{o.order_number}</Link></td>
                <td>{dateTime(o.created_at)}</td>
                <td>{o.customer_name}</td>
                <td>{o.order_type}</td>
                <td>{pay && <PaymentBadge status={pay.payment_status} />}</td>
                <td><OrderBadge status={o.status} /></td>
                <td className="num">{money(o.total, s?.currency_code)}</td>
                <td><OrderActions orderId={o.id} type={o.order_type} status={o.status} compact /></td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
    </>
  );
}
