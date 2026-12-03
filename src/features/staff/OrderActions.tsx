import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { OrderStatus, OrderType } from "@/types/database";
import { updateOrderStatus } from "@/services/orders";
import { actionLabel, nextStatuses } from "@/utils/orderFlow";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { useToast } from "@/components/common/Toast";
import { orderStatusLabel } from "@/utils/format";

/** Buttons for the valid next steps of an order. Every click calls the update-order-status Edge Function. */
export function OrderActions({ orderId, type, status, compact = false }: { orderId: string; type: OrderType; status: OrderStatus; compact?: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [confirm, setConfirm] = useState<OrderStatus | null>(null);
  const m = useMutation({
    mutationFn: ({ to, note }: { to: OrderStatus; note?: string }) => updateOrderStatus(orderId, to, note),
    onSuccess: (_d, v) => {
      toast(`Order ${orderStatusLabel[v.to].toLowerCase()}`);
      setConfirm(null);
      void qc.invalidateQueries({ queryKey: ["ops-orders"] });
      void qc.invalidateQueries({ queryKey: ["order", orderId] });
      void qc.invalidateQueries({ queryKey: ["order-history", orderId] });
    },
    onError: (e: Error) => { toast(e.message, "bad"); setConfirm(null); },
  });
  const next = nextStatuses(type, status);
  if (!next.length) return null;
  return (
    <div className="row">
      {next.map((to) => {
        const destructive = to === "rejected" || to === "cancelled";
        return (
          <button key={to} className={`btn ${compact ? "btn--sm" : ""} ${destructive ? "btn--ghost" : "btn--primary"}`}
            disabled={m.isPending} onClick={() => (destructive ? setConfirm(to) : m.mutate({ to }))}>
            {actionLabel[to]}
          </button>
        );
      })}
      <ConfirmDialog open={!!confirm} title={confirm === "rejected" ? "Reject this order?" : "Cancel this order?"}
        confirmLabel={confirm === "rejected" ? "Reject order" : "Cancel order"} tone="danger" requireNote
        notePlaceholder="The customer will see this reason" busy={m.isPending}
        onCancel={() => setConfirm(null)} onConfirm={(note) => confirm && m.mutate({ to: confirm, note })}>
        Stock for tracked items is returned automatically.
      </ConfirmDialog>
    </div>
  );
}
