import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchPayments } from "@/services/payments";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { useSettings } from "@/hooks/useSettings";
import { PaymentReview } from "@/features/payments/PaymentReview";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, ErrorState, PageLoader } from "@/components/common/States";
import { dateTime, paymentStatusLabel } from "@/utils/format";
import type { PaymentStatus } from "@/types/database";

const FILTERS: (PaymentStatus | "")[] = ["pending_verification", "unpaid", "paid", "failed", "refunded", ""];

export default function StaffPayments() {
  const base = useLocation().pathname.startsWith("/admin") ? "/admin" : "/staff";
  const { data: s } = useSettings();
  const [status, setStatus] = useState<PaymentStatus | "">("pending_verification");
  const q = useQuery({ queryKey: ["ops-payments", status], queryFn: () => fetchPayments(status ? [status] : undefined) });
  useRealtimeInvalidate("payments", [["ops-payments"]]);
  return (
    <>
      <PageHeader title="Payments">GCash receipts are checked by hand against the restaurant's GCash account. Nothing is confirmed automatically.</PageHeader>
      <div className="tabs" role="group" aria-label="Payment status" style={{ marginBottom: "1.25rem" }}>
        {FILTERS.map((f) => <button key={f || "all"} className="tab" aria-pressed={status === f} onClick={() => setStatus(f)}>{f ? paymentStatusLabel[f] : "All"}</button>)}
      </div>
      {q.isLoading ? <PageLoader /> : q.error ? <ErrorState error={q.error} onRetry={q.refetch} /> : (q.data ?? []).length === 0 ? (
        <EmptyState title={status === "pending_verification" ? "No receipts waiting." : "No payments here."} />
      ) : (
        <div className="board">
          {q.data!.map((p) => (
            <article key={p.id} className="ticket">
              <div className="ticket__head">
                <div>
                  {p.orders && <Link className="ticket__no" to={`${base}/orders/${p.orders.id}`}>{p.orders.order_number}</Link>}
                  <div className="small muted">{p.orders?.customer_name} · {dateTime(p.created_at)}</div>
                </div>
              </div>
              <PaymentReview payment={{ ...p, amount: Number(p.amount) }} orderNumber={p.orders?.order_number ?? ""} currency={s?.currency_code} />
            </article>
          ))}
        </div>
      )}
    </>
  );
}
