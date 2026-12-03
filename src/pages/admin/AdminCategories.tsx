import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { deleteCategory, fetchCategories, fetchProducts, saveCategory } from "@/services/menu";
import { Checkbox, TextField } from "@/components/forms/Field";
import { Badge } from "@/components/common/Badge";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, ErrorState, InlineError, PageLoader } from "@/components/common/States";
import { useToast } from "@/components/common/Toast";
import { slugify } from "@/utils/format";
import { errorMessage } from "@/utils/errors";
import type { Category } from "@/types/database";

const schema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(80),
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Lowercase letters, numbers and dashes"),
  description: z.string().max(300).optional(),
  sort_order: z.coerce.number().int(),
  is_active: z.boolean(),
});
type Values = z.infer<typeof schema>;

function CategoryForm({ cat, nextOrder, onDone, onCancel }: { cat: Category | null; nextOrder: number; onDone: () => void; onCancel: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: cat ? { name: cat.name, slug: cat.slug, description: cat.description ?? "", sort_order: cat.sort_order, is_active: cat.is_active }
      : { name: "", slug: "", description: "", sort_order: nextOrder, is_active: true },
  });
  const onSubmit = async (v: Values) => {
    setError(null);
    try { await saveCategory(cat?.id ?? null, { ...v, description: v.description || null }); onDone(); }
    catch (e) { setError(errorMessage(e)); }
  };
  return (
    <form className="form form--2 panel" onSubmit={handleSubmit(onSubmit)} noValidate style={{ marginBottom: "1.5rem" }}>
      <TextField label="Name" {...register("name", { onChange: (e) => { if (!cat) setValue("slug", slugify(e.target.value)); } })} error={errors.name?.message} />
      <TextField label="URL name" {...register("slug")} error={errors.slug?.message} />
      <TextField label="Description" {...register("description")} />
      <TextField label="Position on menu" type="number" {...register("sort_order")} hint="Lower numbers appear first" />
      <Checkbox label="Show on the public menu" {...register("is_active")} />
      <div style={{ gridColumn: "1/-1" }}>
        <InlineError message={error} />
        <div className="row"><button className="btn btn--primary" disabled={isSubmitting}>Save category</button><button type="button" className="btn btn--ghost" onClick={onCancel}>Cancel</button></div>
      </div>
    </form>
  );
}

export default function AdminCategories() {
  const qc = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const q = useQuery({ queryKey: ["categories", "admin"], queryFn: () => fetchCategories(true) });
  const products = useQuery({ queryKey: ["products", "admin"], queryFn: () => fetchProducts({ admin: true }) });
  const refresh = () => qc.invalidateQueries({ queryKey: ["categories"] });
  const del = useMutation({
    mutationFn: (id: string) => deleteCategory(id),
    onSuccess: () => { toast("Category deleted"); setDeleting(null); void refresh(); void qc.invalidateQueries({ queryKey: ["products"] }); },
    onError: (e) => { toast(errorMessage(e), "bad"); setDeleting(null); },
  });
  if (q.isLoading) return <PageLoader />;
  if (q.error) return <ErrorState error={q.error} onRetry={q.refetch} />;
  const list = q.data ?? [];
  const count = (id: string) => (products.data ?? []).filter((p) => p.category_id === id && p.is_active).length;
  return (
    <>
      <PageHeader title="Categories" actions={<button className="btn btn--primary" onClick={() => setEditing("new")}>Add category</button>} />
      {editing && <CategoryForm cat={editing === "new" ? null : editing} nextOrder={list.length + 1}
        onCancel={() => setEditing(null)} onDone={() => { toast("Category saved"); setEditing(null); void refresh(); }} />}
      {list.length === 0 ? <EmptyState title="No categories yet." /> : (
        <div className="table-wrap"><table className="data">
          <thead><tr><th>Position</th><th>Name</th><th>Items</th><th>Visibility</th><th>Actions</th></tr></thead>
          <tbody>{list.map((c) => (
            <tr key={c.id}>
              <td>{c.sort_order}</td><td><strong>{c.name}</strong>{c.description && <div className="small muted">{c.description}</div>}</td>
              <td>{count(c.id)}</td>
              <td>{c.is_active ? <Badge tone="good">Shown</Badge> : <Badge>Hidden</Badge>}</td>
              <td><div className="row">
                <button className="btn btn--ghost btn--sm" onClick={() => setEditing(c)}>Edit</button>
                <button className="btn btn--link small" onClick={() => setDeleting(c)}>Delete</button>
              </div></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <ConfirmDialog open={!!deleting} title={`Delete ${deleting?.name}?`} confirmLabel="Delete category" tone="danger" busy={del.isPending}
        onCancel={() => setDeleting(null)} onConfirm={() => deleting && del.mutate(deleting.id)}>
        {deleting && count(deleting.id) > 0 ? `${count(deleting.id)} item(s) will stay on the menu without a category. To hide the category instead, edit it and untick "Show on the public menu".` : "This cannot be undone."}
      </ConfirmDialog>
    </>
  );
}
