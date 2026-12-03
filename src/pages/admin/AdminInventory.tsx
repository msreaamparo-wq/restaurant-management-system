import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchProducts, saveProduct } from "@/services/menu";
import { Badge } from "@/components/common/Badge";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorState, PageLoader } from "@/components/common/States";
import { useToast } from "@/components/common/Toast";
import { errorMessage } from "@/utils/errors";
import type { Product } from "@/types/database";

function StockRow({ p }: { p: Product }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [stock, setStock] = useState(String(p.stock_quantity));
  const m = useMutation({
    mutationFn: (patch: Partial<Product>) => saveProduct(p.id, patch),
    onSuccess: () => { toast(`${p.name} updated`); void qc.invalidateQueries({ queryKey: ["products"] }); void qc.invalidateQueries({ queryKey: ["admin-stats"] }); },
    onError: (e) => toast(errorMessage(e), "bad"),
  });
  const n = Number(stock);
  const valid = Number.isInteger(n) && n >= 0;
  const low = p.track_stock && p.stock_quantity <= p.low_stock_threshold;
  return (
    <tr>
      <td><strong>{p.name}</strong></td>
      <td>
        <label className="check"><input type="checkbox" checked={p.track_stock} disabled={m.isPending} onChange={(e) => m.mutate({ track_stock: e.target.checked })} /> Track</label>
      </td>
      <td>
        {p.track_stock ? (
          <div className="row">
            <label className="sr-only" htmlFor={`s-${p.id}`}>Stock for {p.name}</label>
            <input id={`s-${p.id}`} type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} style={{ width: 90, minHeight: 34 }} aria-invalid={!valid} />
            <button className="btn btn--ghost btn--sm" disabled={!valid || n === p.stock_quantity || m.isPending} onClick={() => m.mutate({ stock_quantity: n })}>Save</button>
          </div>
        ) : <span className="muted">—</span>}
      </td>
      <td>{p.track_stock ? (p.stock_quantity === 0 ? <Badge tone="bad">Out of stock</Badge> : low ? <Badge tone="warn">Low</Badge> : <Badge tone="good">OK</Badge>) : null}</td>
      <td>
        <label className="check"><input type="checkbox" checked={p.is_available} disabled={m.isPending} onChange={(e) => m.mutate({ is_available: e.target.checked })} /> Available</label>
      </td>
    </tr>
  );
}

export default function AdminInventory() {
  const q = useQuery({ queryKey: ["products", "admin"], queryFn: () => fetchProducts({ admin: true }) });
  if (q.isLoading) return <PageLoader />;
  if (q.error) return <ErrorState error={q.error} onRetry={q.refetch} />;
  const list = (q.data ?? []).filter((p) => p.is_active)
    .sort((a, b) => Number(b.track_stock && b.stock_quantity <= b.low_stock_threshold) - Number(a.track_stock && a.stock_quantity <= a.low_stock_threshold));
  return (
    <>
      <PageHeader title="Inventory">Tracked items lose stock automatically when an order is placed and get it back if the order is cancelled or rejected.</PageHeader>
      <div className="table-wrap"><table className="data">
        <thead><tr><th>Item</th><th>Tracking</th><th>Stock</th><th>Level</th><th>On menu</th></tr></thead>
        <tbody>{list.map((p) => <StockRow key={`${p.id}-${p.updated_at}`} p={p} />)}</tbody>
      </table></div>
    </>
  );
}
