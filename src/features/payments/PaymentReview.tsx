import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Payment } from "@/types/database";
import { proofUrl, verifyPayment } from "@/services/payments";
import { useAuth } from "@/features/auth/AuthProvider";
import { PaymentBadge } from "@/components/common/Badge";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { useToast } from "@/components/common/Toast";
import { dateTime, money } from "@/utils/format";

/** Shows a payment, its private proof (via a 5-minute signed URL) and the verify actions. */
export function PaymentReview({ payment: p, orderNumber, currency }: { payment: Payment; orderNumber: string; currency?: string }) {
  const { profile } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [dialog, setDialog] = useState<"failed" | "refunded" | null>(null);
  const proof = useQuery({ queryKey: ["proof", p.proof_path], queryFn: () => proofUrl(p.proof_path!), enabled: !!p.proof_path, staleTime: 240_000 });
  const m = useMutation({
    mutationFn: ({ status, note }: { status: "paid" | "failed" | "refunded"; note?: string }) => verifyPayment(p.id, status, note),
    onSuccess: (_d, v) => {
      toast(v.status === "paid" ? `Payment for ${orderNumber} marked paid` : `Payment for ${orderNumber} updated`);
      setDialog(null);
      void qc.invalidateQueries({ queryKey: ["ops-payments"] });
      void qc.invalidateQueries({ queryKey: ["order", p.order_id] });
      void qc.invalidateQueries({ queryKey: ["ops-orders"] });
    },
    onError: (e: Error) => { toast(e.message, "bad"); setDialog(null); },
  });
  const isProofPdf = p.proof_path?.endsWith(".pdf");
  const canVerify = (p.payment_method === "gcash" && p.payment_status === "pending_verification") || (p.payment_method === "cash" && p.payment_status === "unpaid");

  return (
    <div className="stack">
      <div className="row row--between">
        <span>{p.payment_method === "gcash" ? "GCash" : "Cash"} · <strong className="num">{money(p.amount, currency)}</strong></span>
        <PaymentBadge status={p.payment_status} />
      </div>
      {p.reference_code && <p className="small" style={{ margin: 0 }}>Reference: <strong>{p.reference_code}</strong></p>}
      {p.proof_path && (proof.data ? (
        isProofPdf ? <a className="btn btn--ghost btn--sm" href={proof.data} target="_blank" rel="noreferrer">Open receipt (PDF)</a>
          : <a href={proof.data} target="_blank" rel="noreferrer"><img src={proof.data} alt={`GCash receipt for ${orderNumber}`} style={{ maxHeight: 320, borderRadius: 4, border: "1px solid var(--line)" }} /></a>
      ) : <p className="small muted">Loading receipt…</p>)}
      {p.verified_at && <p className="small muted" style={{ margin: 0 }}>Checked {dateTime(p.verified_at)}{p.verification_note ? ` — ${p.verification_note}` : ""}</p>}
      {canVerify && (
        <div className="row">
          <button className="btn btn--primary btn--sm" disabled={m.isPending} onClick={() => m.mutate({ status: "paid" })}>
            {p.payment_method === "cash" ? "Mark cash received" : "Confirm payment"}
          </button>
          <button className="btn btn--ghost btn--sm" disabled={m.isPending} onClick={() => setDialog("failed")}>
            {p.payment_method === "cash" ? "Mark unpaid / failed" : "Decline receipt"}
          </button>
        </div>
      )}
      {p.payment_status === "paid" && profile?.role === "admin" && (
        <button className="btn btn--link small" onClick={() => setDialog("refunded")}>Record a refund</button>
      )}
      <ConfirmDialog open={!!dialog} title={dialog === "refunded" ? "Record a refund?" : "Decline this payment?"}
        confirmLabel={dialog === "refunded" ? "Record refund" : "Decline payment"} tone="danger"
        requireNote={dialog === "failed"} notePlaceholder="e.g. Amount does not match / reference not found" busy={m.isPending}
        onCancel={() => setDialog(null)} onConfirm={(note) => dialog && m.mutate({ status: dialog, note: note || undefined })}>
        {dialog === "refunded" ? "Only record this after the money has been returned to the customer." : "The customer is notified and can send a new receipt."}
      </ConfirmDialog>
    </div>
  );
}
