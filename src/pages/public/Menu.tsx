import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { fetchCategories, fetchProducts } from "@/services/menu";
import { useSettings } from "@/hooks/useSettings";
import { FareList } from "@/components/menu/FareList";
import { EmptyState, ErrorState, PageLoader } from "@/components/common/States";

type Sort = "menu" | "price-asc" | "price-desc";

export default function MenuPage() {
  const { data: s } = useSettings();
  const products = useQuery({ queryKey: ["products", "public"], queryFn: () => fetchProducts() });
  const categories = useQuery({ queryKey: ["categories", "public"], queryFn: () => fetchCategories() });
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("menu");

  const filtered = useMemo(() => {
    let list = products.data ?? [];
    const term = q.trim().toLowerCase();
    if (term) list = list.filter((p) => p.name.toLowerCase().includes(term) || p.description?.toLowerCase().includes(term));
    if (cat) list = list.filter((p) => p.category_id === cat);
    if (sort === "price-asc") list = [...list].sort((a, b) => a.price - b.price);
    if (sort === "price-desc") list = [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [products.data, q, cat, sort]);

  if (products.isLoading || categories.isLoading) return <PageLoader />;
  if (products.error) return <div className="wrap page"><ErrorState error={products.error} onRetry={() => products.refetch()} /></div>;

  return (
    <div className="wrap page">
      <h1>Menu</h1>
      <div className="menu-tools">
        <label className="search">
          <Search size={16} aria-hidden />
          <span className="sr-only">Search the menu</span>
          <input type="search" placeholder="Search dishes" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <div className="tabs" role="group" aria-label="Filter by category">
          <button className="tab" aria-pressed={cat === null} onClick={() => setCat(null)}>All</button>
          {(categories.data ?? []).map((c) => (
            <button key={c.id} className="tab" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.name}</button>
          ))}
        </div>
        <label style={{ marginLeft: "auto" }}>
          <span className="sr-only">Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} style={{ minHeight: 38 }}>
            <option value="menu">Menu order</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
          </select>
        </label>
      </div>
      {filtered.length === 0 ? (
        <EmptyState title="No dishes match your search.">Try another word or clear the category filter.</EmptyState>
      ) : (
        <FareList products={filtered} categories={categories.data ?? []} currency={s?.currency_code ?? "PHP"} grouped={sort === "menu"} />
      )}
    </div>
  );
}
