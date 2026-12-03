import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/AuthProvider";
import { fetchMyOrders } from "@/services/orders";
import { fetchMyReservations } from "@/services/reservations";
import { useSettings } from "@/hooks/useSettings";
import { OrderBadge, ReservationBadge } from "@/components/common/Badge";
import { PageHeader } from "@/components/common/PageHeader";
import { dateTime, money } from "@/utils/format";

export default function Account() {
  const { user, profile, signOut } = useAuth();
  const { data: s } = useSettings();
  const orders = useQuery({ queryKey: ["orders", user?.id], queryFn: () => fetchMyOrders(user!.id), enabled: !!user });
  const res = useQuery({ queryKey: ["my-reservations", user?.id], queryFn: () => fetchMyReservations(user!.id), enabled: !!user });
  const active = (orders.data ?? []).filter((o) => !["completed", "cancelled", "rejected"].includes(o.status));
  const upcoming = (res.data ?? []).filter((r) => ["pending", "confirmed"].includes(r.status) && new Date(r.reservation_date) > new Date());

  return (
    <>
      <PageHeader title={`Hello, ${profile?.full_name?.split(" ")[0] || "there"}`}
        actions={<button className="btn btn--ghost btn--sm" onClick={() => void signOut()}>Sign out</button>}>
        {profile?.email}
      </PageHeader>
      <div className="grid-2">
        <section className="panel">
          <h2 className="panel__title">Orders in progress</h2>
          {active.length === 0 ? <p className="muted small">Nothing cooking right now. <Link to="/menu">Start an order</Link>.</p> : (
            <ul className="list">
              {active.map((o) => (
                <li key={o.id}><Link to={`/orders/${o.id}`} className="list-item">
                  <div><div className="list-item__title">{o.order_number}</div><div className="small muted">{dateTime(o.created_at)}</div></div>
                  <div className="row"><OrderBadge status={o.status} /><span className="num">{money(o.total, s?.currency_code)}</span></div>
                </Link></li>
              ))}
            </ul>
          )}
        </section>
        <section className="panel">
          <h2 className="panel__title">Upcoming reservations</h2>
          {upcoming.length === 0 ? <p className="muted small">No bookings. <Link to="/reservations/new">Reserve a table</Link>.</p> : (
            <ul className="list">
              {upcoming.map((r) => (
                <li key={r.id} className="list-item">
                  <div><div className="list-item__title">{dateTime(r.reservation_date)}</div><div className="small muted">Party of {r.party_size}</div></div>
                  <ReservationBadge status={r.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
