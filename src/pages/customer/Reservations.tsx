import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/AuthProvider";
import { cancelReservation, fetchMyReservations } from "@/services/reservations";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { ReservationBadge } from "@/components/common/Badge";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, ErrorState, PageLoader } from "@/components/common/States";
import { useToast } from "@/components/common/Toast";
import { dateOnly, timeOnly } from "@/utils/format";
import { errorMessage } from "@/utils/errors";
import type { Reservation } from "@/types/database";

export default function Reservations() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const key = ["my-reservations", user?.id];
  const q = useQuery({ queryKey: key, queryFn: () => fetchMyReservations(user!.id), enabled: !!user });
  useRealtimeInvalidate("reservations", [key], { filter: user ? `user_id=eq.${user.id}` : undefined, enabled: !!user });
  const [target, setTarget] = useState<Reservation | null>(null);
  const cancel = useMutation({
    mutationFn: (id: string) => cancelReservation(id),
    onSuccess: () => { toast("Reservation cancelled"); setTarget(null); void qc.invalidateQueries({ queryKey: key }); },
    onError: (e) => { toast(errorMessage(e), "bad"); setTarget(null); },
  });
  if (q.isLoading) return <PageLoader />;
  if (q.error) return <ErrorState error={q.error} onRetry={q.refetch} />;
  const list = q.data ?? [];
  return (
    <>
      <PageHeader title="Your reservations" actions={<Link className="btn btn--primary" to="/reservations/new">Reserve a table</Link>} />
      {list.length === 0 ? <EmptyState title="No reservations yet." /> : (
        <ul className="list">
          {list.map((r) => {
            const cancellable = ["pending", "confirmed"].includes(r.status) && new Date(r.reservation_date) > new Date();
            return (
              <li key={r.id} className="list-item">
                <div>
                  <div className="list-item__title">{dateOnly(r.reservation_date)}, {timeOnly(r.reservation_date)}</div>
                  <div className="small muted">{r.reservation_number} · party of {r.party_size}{r.dining_tables ? ` · table ${r.dining_tables.table_number}` : ""}</div>
                  {r.special_requests && <div className="small muted">“{r.special_requests}”</div>}
                </div>
                <div className="row">
                  <ReservationBadge status={r.status} />
                  {cancellable && <button className="btn btn--ghost btn--sm" onClick={() => setTarget(r)}>Cancel</button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <ConfirmDialog open={!!target} title="Cancel this reservation?" confirmLabel="Cancel reservation" tone="danger"
        busy={cancel.isPending} onCancel={() => setTarget(null)} onConfirm={() => target && cancel.mutate(target.id)}>
        {target && `${dateOnly(target.reservation_date)} at ${timeOnly(target.reservation_date)}, party of ${target.party_size}.`}
      </ConfirmDialog>
    </>
  );
}
