import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { fetchStaff, inviteStaff, setStaffActive } from "@/services/admin";
import { useAuth } from "@/features/auth/AuthProvider";
import { TextField } from "@/components/forms/Field";
import { Badge } from "@/components/common/Badge";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorState, InlineError, PageLoader } from "@/components/common/States";
import { useToast } from "@/components/common/Toast";
import { dateOnly } from "@/utils/format";
import { errorMessage } from "@/utils/errors";
import { phoneSchema } from "@/features/auth/schemas";
import type { Profile } from "@/types/database";

const schema = z.object({
  full_name: z.string().trim().min(2, "Enter a name"),
  email: z.string().trim().email("Enter a valid email"),
  phone: z.union([phoneSchema, z.literal("")]).optional(),
});

export default function AdminStaff() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState<Profile | null>(null);
  const q = useQuery({ queryKey: ["staff"], queryFn: fetchStaff });
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  const active = useMutation({
    mutationFn: ({ p, value }: { p: Profile; value: boolean }) => setStaffActive(p.id, value),
    onSuccess: (_d, v) => { toast(`${v.p.full_name || v.p.email} ${v.value ? "reactivated" : "deactivated"}`); setTarget(null); void qc.invalidateQueries({ queryKey: ["staff"] }); },
    onError: (e) => { toast(errorMessage(e), "bad"); setTarget(null); },
  });

  const onInvite = async (v: z.infer<typeof schema>) => {
    setError(null);
    try {
      const r = await inviteStaff({ email: v.email, full_name: v.full_name, phone: v.phone || undefined });
      toast(r.promoted ? `${v.email} already had an account and is now staff` : `Invitation sent to ${v.email}`);
      reset({ full_name: "", email: "", phone: "" });
      void qc.invalidateQueries({ queryKey: ["staff"] });
    } catch (e) { setError(errorMessage(e)); }
  };

  return (
    <>
      <PageHeader title="Staff">Staff accounts are created by invitation only. Public sign-ups are always customers.</PageHeader>
      <form className="form form--2 panel" onSubmit={handleSubmit(onInvite)} noValidate style={{ marginBottom: "1.5rem" }}>
        <h2 className="panel__title" style={{ gridColumn: "1/-1", margin: 0 }}>Invite a staff member</h2>
        <TextField label="Full name" {...register("full_name")} error={errors.full_name?.message} />
        <TextField label="Email" type="email" {...register("email")} error={errors.email?.message} />
        <TextField label="Mobile (optional)" type="tel" {...register("phone")} error={errors.phone?.message} />
        <div style={{ alignSelf: "end" }}><button className="btn btn--primary" disabled={isSubmitting}>{isSubmitting ? "Sending…" : "Send invitation"}</button></div>
        <div style={{ gridColumn: "1/-1" }}><InlineError message={error} /><p className="small muted" style={{ margin: 0 }}>They receive an email to set a password, then sign in at /login.</p></div>
      </form>
      {q.isLoading ? <PageLoader /> : q.error ? <ErrorState error={q.error} onRetry={q.refetch} /> : (
        <div className="table-wrap"><table className="data">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Since</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{(q.data ?? []).map((p) => (
            <tr key={p.id}><td><strong>{p.full_name || "—"}</strong>{p.phone && <div className="small muted">{p.phone}</div>}</td>
              <td>{p.email}</td><td>{p.role === "admin" ? "Owner" : "Staff"}</td><td>{dateOnly(p.created_at)}</td>
              <td>{p.is_active ? <Badge tone="good">Active</Badge> : <Badge tone="bad">Deactivated</Badge>}</td>
              <td>{p.role === "staff" && p.id !== user?.id && (p.is_active
                ? <button className="btn btn--ghost btn--sm" onClick={() => setTarget(p)}>Deactivate</button>
                : <button className="btn btn--ghost btn--sm" onClick={() => active.mutate({ p, value: true })}>Reactivate</button>)}</td></tr>
          ))}</tbody>
        </table></div>
      )}
      <ConfirmDialog open={!!target} title={`Deactivate ${target?.full_name || target?.email}?`} confirmLabel="Deactivate" tone="danger" busy={active.isPending}
        onCancel={() => setTarget(null)} onConfirm={() => target && active.mutate({ p: target, value: false })}>
        They lose access to orders, reservations and payments immediately. You can reactivate them later.
      </ConfirmDialog>
    </>
  );
}
