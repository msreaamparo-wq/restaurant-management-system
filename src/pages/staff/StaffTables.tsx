import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchReservations, fetchTables } from "@/services/reservations";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorState, PageLoader } from "@/components/common/States";
import { Badge } from "@/components/common/Badge";
import { manilaToday, timeOnly } from "@/utils/format";

/** Day view of every table and its confirmed/seated bookings. */
export default function StaffTables() {
  const [day, setDay] = useState(manilaToday());
  const tables = useQuery({ queryKey: ["tables"], queryFn: fetchTables });
  const res = useQuery({ queryKey: ["ops-reservations", "day", day], queryFn: () => fetchReservations({ from: day, to: day, statuses: ["confirmed", "seated"] }) });
  useRealtimeInvalidate("reservations", [["ops-reservations"]]);
  if (tables.isLoading) return <PageLoader />;
  if (tables.error) return <ErrorState error={tables.error} onRetry={tables.refetch} />;
  const now = Date.now();
  return (
    <>
      <PageHeader title="Tables" actions={<label className="field"><span className="sr-only">Day</span><input type="date" value={day} onChange={(e) => setDay(e.target.value)} /></label>} />
      <div className="table-wrap"><table className="data">
        <thead><tr><th>Table</th><th>Seats</th><th>Area</th><th>Now</th><th>Bookings this day</th></tr></thead>
        <tbody>{(tables.data ?? []).filter((t) => t.is_active).map((t) => {
          const bookings = (res.data ?? []).filter((r) => r.table_id === t.id);
          const current = bookings.find((r) => r.status === "seated" || (new Date(r.reservation_date).getTime() <= now && new Date(r.reservation_end).getTime() > now));
          return (
            <tr key={t.id}>
              <td><strong>{t.table_number}</strong></td><td>{t.capacity}</td><td>{t.location ?? "—"}</td>
              <td>{day === manilaToday() ? (current ? <Badge tone="warn">{current.status === "seated" ? "Seated" : "Booked"}</Badge> : <Badge tone="good">Free</Badge>) : "—"}</td>
              <td className="small">{bookings.length ? bookings.map((b) => `${timeOnly(b.reservation_date)} ${b.customer_name} (${b.party_size})`).join(" · ") : <span className="muted">None</span>}</td>
            </tr>
          );
        })}</tbody>
      </table></div>
    </>
  );
}
