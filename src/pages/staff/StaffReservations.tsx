import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchAvailableTables, fetchReservations, manageReservation, type ReservationAction } from "@/services/reservations";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { ReservationBadge } from "@/components/common/Badge";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, ErrorState, PageLoader } from "@/components/common/States";
import { useToast } from "@/components/common/Toast";
import { dateOnly, manilaToday, reservationStatusLabel, timeOnly } from "@/utils/format";
import { errorMessage } from "@/utils/errors";
import type { Reservation, ReservationStatus } from "@/types/database";

const STATUSES: ReservationStatus[] = ["pending", "confirmed", "seated", "completed", "cancelled", "rejected"];

function AssignTable({ r, onDone }: { r: Reservation; onDone: () => void }) {
  const toast = useToast();
  const [table, setTable] = useState("");
  const tables = useQuery({ queryKey: ["available-tables", r.id], queryFn: () => fetchAvailableTables(r.id) });
  const m = useMutation({
    mutationFn: () => manageReservation(r.id, "confirm", table),
    onSuccess: () => { toast(`${r.reservation_number} confirmed`); onDone(); },
    onError: (e) => toast(errorMessage(e), "bad"),
  });
  if (tables.isLoading) return <span className="small muted">Checking tables…</span>;
  const list = tables.data ?? [];
  if (!list.length) return <span className="small field__error">No free table fits {r.party_size} at this time.</span>;
  return (
    <div className="row">
      <label className="sr-only" htmlFor={`t-${r.id}`}>Table</label>
      <select id={`t-${r.id}`} value={table} onChange={(e) => setTable(e.target.value)} style={{ minHeight: 34, width: "auto" }}>
        <option value="">Choose table</option>
        {list.map((t) => <option key={t.id} value={t.id}>{t.table_number} · seats {t.capacity}{t.location ? ` · ${t.location}` : ""}</option>)}
      </select>
      <button className="btn btn--primary btn--sm" disabled={!table || m.isPending} onClick={() => m.mutate()}>Confirm</button>
    </div>
  );
}

export default function StaffReservations() {
  const qc = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState<ReservationStatus | "">("");
  const [from, setFrom] = useState(manilaToday());
  const [to, setTo] = useState(manilaToday(14));
  const [dialog, setDialog] = useState<{ r: Reservation; action: "reject" | "cancel" } | null>(null);
  const filter = { statuses: status ? [status] : undefined, from, to };
  const q = useQuery({ queryKey: ["ops-reservations", "list", filter], queryFn: () => fetchReservations(filter) });
  useRealtimeInvalidate("reservations", [["ops-reservations"], ["available-tables"]]);
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["ops-reservations"] }); void qc.invalidateQueries({ queryKey: ["available-tables"] }); };
  const m = useMutation({
    mutationFn: ({ r, action, note }: { r: Reservation; action: ReservationAction; note?: string }) => manageReservation(r.id, action, undefined, note),
    onSuccess: (_d, v) => { toast(`${v.r.reservation_number}: ${v.action === "seat" ? "seated" : v.action === "complete" ? "completed" : v.action + "ed"}`); setDialog(null); refresh(); },
    onError: (e) => { toast(errorMessage(e), "bad"); setDialog(null); },
  });

  return (
    <>
      <PageHeader title="Reservations">Confirming a booking assigns a table. The database blocks overlapping bookings on the same table.</PageHeader>
      <div className="filters">
        <label className="field"><span className="field__label">Status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as ReservationStatus | "")}>
            <option value="">All</option>{STATUSES.map((s) => <option key={s} value={s}>{reservationStatusLabel[s]}</option>)}
          </select></label>
        <label className="field"><span className="field__label">From</span><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="field"><span className="field__label">To</span><input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      {q.isLoading ? <PageLoader /> : q.error ? <ErrorState error={q.error} onRetry={q.refetch} /> : (q.data ?? []).length === 0 ? (
        <EmptyState title="No reservations in this range." />
      ) : (
        <div className="table-wrap"><table className="data">
          <thead><tr><th>When</th><th>Guest</th><th>Party</th><th>Table</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{q.data!.map((r) => (
            <tr key={r.id}>
              <td><strong>{dateOnly(r.reservation_date)}</strong><br /><span className="muted">{timeOnly(r.reservation_date)} – {timeOnly(r.reservation_end)}</span></td>
              <td>{r.customer_name}<br /><a className="small" href={`tel:${r.customer_phone}`}>{r.customer_phone}</a>
                {r.special_requests && <div className="small muted">“{r.special_requests}”</div>}</td>
              <td>{r.party_size}</td>
              <td>{r.dining_tables?.table_number ?? "—"}</td>
              <td><ReservationBadge status={r.status} /></td>
              <td>
                {r.status === "pending" && (
                  <div className="stack">
                    <AssignTable r={r} onDone={refresh} />
                    <button className="btn btn--link small" onClick={() => setDialog({ r, action: "reject" })}>Decline request</button>
                  </div>
                )}
                {r.status === "confirmed" && (
                  <div className="row">
                    <button className="btn btn--primary btn--sm" disabled={m.isPending} onClick={() => m.mutate({ r, action: "seat" })}>Seat guests</button>
                    <button className="btn btn--ghost btn--sm" onClick={() => setDialog({ r, action: "cancel" })}>Cancel</button>
                  </div>
                )}
                {r.status === "seated" && <button className="btn btn--primary btn--sm" disabled={m.isPending} onClick={() => m.mutate({ r, action: "complete" })}>Mark completed</button>}
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <ConfirmDialog open={!!dialog} title={dialog?.action === "reject" ? "Decline this request?" : "Cancel this reservation?"}
        confirmLabel={dialog?.action === "reject" ? "Decline" : "Cancel reservation"} tone="danger" requireNote
        notePlaceholder="The guest will see this message" busy={m.isPending}
        onCancel={() => setDialog(null)} onConfirm={(note) => dialog && m.mutate({ r: dialog.r, action: dialog.action, note })}>
        {dialog && `${dialog.r.customer_name}, party of ${dialog.r.party_size}, ${dateOnly(dialog.r.reservation_date)} ${timeOnly(dialog.r.reservation_date)}.`}
      </ConfirmDialog>
    </>
  );
}
