import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { fetchCategories, fetchProducts, saveProduct } from "@/services/menu";
import { useSettings } from "@/hooks/useSettings";
import { ProductForm } from "@/features/admin/ProductForm";
import { FoodImage } from "@/components/menu/FoodImage";
import { Badge } from "@/components/common/Badge";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, ErrorState, PageLoader } from "@/components/common/States";
import { useToast } from "@/components/common/Toast";
import { money } from "@/utils/format";
import { errorMessage } from "@/utils/errors";
import type { Product } from "@/types/database";

export default function AdminMenu() {
  const qc = useQueryClient();
  const toast = useToast();
  const { data: s } = useSettings();
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [archiving, setArchiving] = useState<Product | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState("");
  const products = useQuery({ queryKey: ["products", "admin"], queryFn: () => fetchProducts({ admin: true }) });
  const categories = useQuery({ queryKey: ["categories", "admin"], queryFn: () => fetchCategories(true) });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["products"] }); void qc.invalidateQueries({ queryKey: ["admin-stats"] }); };
  const toggle = useMutation({
    mutationFn: ({ p, patch }: { p: Product; patch: Partial<Product> }) => saveProduct(p.id, patch),
    onSuccess: (_d, v) => { refresh(); setArchiving(null); toast(v.patch.is_active === false ? `${v.p.name} archived` : `${v.p.name} updated`); },
    onError: (e) => toast(errorMessage(e), "bad"),
  });

  if (products.isLoading || categories.isLoading) return <PageLoader />;
  if (products.error) return <ErrorState error={products.error} onRetry={products.refetch} />;
  const catName = (id: string | null) => categories.data?.find((c) => c.id === id)?.name ?? "—";
  const list = (products.data ?? []).filter((p) => p.is_active !== showArchived)
    .filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <>
      <PageHeader title="Menu items" actions={<button className="btn btn--primary" onClick={() => setEditing("new")}><Plus size={16} /> Add item</button>} />
      {editing && (
        <div style={{ marginBottom: "1.5rem" }}>
          <ProductForm product={editing === "new" ? null : editing} categories={categories.data ?? []}
            onCancel={() => setEditing(null)} onDone={() => { toast("Menu item saved"); setEditing(null); refresh(); }} />
        </div>
      )}
      <div className="filters">
        <label className="field" style={{ flex: 1 }}><span className="field__label">Search</span><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <div className="tabs" role="group" aria-label="Show">
          <button className="tab" aria-pressed={!showArchived} onClick={() => setShowArchived(false)}>On the menu</button>
          <button className="tab" aria-pressed={showArchived} onClick={() => setShowArchived(true)}>Archived</button>
        </div>
      </div>
      {list.length === 0 ? <EmptyState title={showArchived ? "No archived items." : "No menu items yet."} /> : (
        <div className="table-wrap"><table className="data">
          <thead><tr><th></th><th>Item</th><th>Category</th><th className="num">Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{list.map((p) => (
            <tr key={p.id}>
              <td style={{ width: 56 }}><FoodImage path={p.image_path} alt="" className="thumb" /></td>
              <td><strong>{p.name}</strong>{p.is_featured && <div className="small muted">Featured</div>}</td>
              <td>{catName(p.category_id)}</td>
              <td className="num">{money(p.price, s?.currency_code)}</td>
              <td>{p.track_stock ? p.stock_quantity : <span className="muted">Not tracked</span>}</td>
              <td>{!p.is_active ? <Badge>Archived</Badge> : p.is_available ? <Badge tone="good">Available</Badge> : <Badge tone="warn">Unavailable</Badge>}</td>
              <td><div className="row">
                <button className="btn btn--ghost btn--sm" onClick={() => setEditing(p)}>Edit</button>
                {p.is_active ? <>
                  <button className="btn btn--ghost btn--sm" onClick={() => toggle.mutate({ p, patch: { is_available: !p.is_available } })}>{p.is_available ? "Mark unavailable" : "Mark available"}</button>
                  <button className="btn btn--link small" onClick={() => setArchiving(p)}>Archive</button>
                </> : <button className="btn btn--ghost btn--sm" onClick={() => toggle.mutate({ p, patch: { is_active: true } })}>Restore</button>}
              </div></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <ConfirmDialog open={!!archiving} title={`Archive ${archiving?.name}?`} confirmLabel="Archive item" tone="danger" busy={toggle.isPending}
        onCancel={() => setArchiving(null)} onConfirm={() => archiving && toggle.mutate({ p: archiving, patch: { is_active: false } })}>
        It disappears from the menu. Past orders keep their record, and you can restore it later.
      </ConfirmDialog>
    </>
  );
}
