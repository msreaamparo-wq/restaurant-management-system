import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { fetchTables, saveTable } from "@/services/reservations";
import { Checkbox, TextField } from "@/components/forms/Field";
import { Badge } from "@/components/common/Badge";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, ErrorState, InlineError, PageLoader } from "@/components/common/States";
import { useToast } from "@/components/common/Toast";
import { errorMessage } from "@/utils/errors";
import type { DiningTable } from "@/types/database";

const schema = z.object({
  table_number: z.string().trim().min(1, "Enter a table number").max(20),
  capacity: z.coerce.number().int().min(1, "At least 1 seat").max(50),
  location: z.string().trim().max(60).optional(),
  is_active: z.boolean(),
});
type Values = z.infer<typeof schema>;

function TableForm({ t, onDone, onCancel }: { t: DiningTable | null; onDone: () => void; onCancel: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: t ? { table_number: t.table_number, capacity: t.capacity, location: t.location ?? "", is_active: t.is_active } : { table_number: "", capacity: 4, location: "", is_active: true },
  });
  const onSubmit = async (v: Values) => {
    setError(null);
    try { await saveTable(t?.id ?? null, { ...v, location: v.location || null }); onDone(); } catch (e) { setError(errorMessage(e)); }
  };
  return (
    <form className="form form--2 panel" onSubmit={handleSubmit(onSubmit)} noValidate style={{ marginBottom: "1.5rem" }}>
      <TextField label="Table number" {...register("table_number")} error={errors.table_number?.message} />
      <TextField label="Seats" type="number" min={1} {...register("capacity")} error={errors.capacity?.message} />
      <TextField label="Area" placeholder="Window, garden…" {...register("location")} />
      <Checkbox label="Can be booked" {...register("is_active")} />
      <div style={{ gridColumn: "1/-1" }}>
        <InlineError message={error} />
        <div className="row"><button className="btn btn--primary" disabled={isSubmitting}>Save table</button><button type="button" className="btn btn--ghost" onClick={onCancel}>Cancel</button></div>
      </div>
    </form>
  );
}

export default function AdminTables() {
  const qc = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState<DiningTable | "new" | null>(null);
  const q = useQuery({ queryKey: ["tables"], queryFn: fetchTables });
  const toggle = useMutation({
    mutationFn: (t: DiningTable) => saveTable(t.id, { table_number: t.table_number, capacity: t.capacity, location: t.location, is_active: !t.is_active }),
    onSuccess: () => { toast("Table updated"); void qc.invalidateQueries({ queryKey: ["tables"] }); },
    onError: (e) => toast(errorMessage(e), "bad"),
  });
  if (q.isLoading) return <PageLoader />;
  if (q.error) return <ErrorState error={q.error} onRetry={q.refetch} />;
  const list = q.data ?? [];
  return (
    <>
      <PageHeader title="Tables" actions={<button className="btn btn--primary" onClick={() => setEditing("new")}>Add table</button>}>
        Tables with existing bookings cannot be deleted; switch them off instead.
      </PageHeader>
      {editing && <TableForm t={editing === "new" ? null : editing} onCancel={() => setEditing(null)}
        onDone={() => { toast("Table saved"); setEditing(null); void qc.invalidateQueries({ queryKey: ["tables"] }); }} />}
      {list.length === 0 ? <EmptyState title="No tables yet.">Add tables so staff can confirm reservations.</EmptyState> : (
        <div className="table-wrap"><table className="data">
          <thead><tr><th>Table</th><th>Seats</th><th>Area</th><th>Bookable</th><th>Actions</th></tr></thead>
          <tbody>{list.map((t) => (
            <tr key={t.id}><td><strong>{t.table_number}</strong></td><td>{t.capacity}</td><td>{t.location ?? "—"}</td>
              <td>{t.is_active ? <Badge tone="good">Yes</Badge> : <Badge>Off</Badge>}</td>
              <td><div className="row">
                <button className="btn btn--ghost btn--sm" onClick={() => setEditing(t)}>Edit</button>
                <button className="btn btn--link small" onClick={() => toggle.mutate(t)}>{t.is_active ? "Switch off" : "Switch on"}</button>
              </div></td></tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
