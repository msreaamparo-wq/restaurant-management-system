import { Link } from "react-router-dom";
import type { Category, Product } from "@/types/database";
import { money } from "@/utils/format";
import { FoodImage } from "./FoodImage";

/** The menu set like a printed bill of fare: name, dotted leader, price. */
export function FareList({ products, categories, currency, grouped = true }: {
  products: Product[]; categories: Category[]; currency: string; grouped?: boolean;
}) {
  if (!grouped) return <div className="fare">{products.map((p) => <FareItem key={p.id} p={p} currency={currency} />)}</div>;
  const groups = categories
    .map((c) => ({ c, items: products.filter((p) => p.category_id === c.id) }))
    .filter((g) => g.items.length);
  const loose = products.filter((p) => !p.category_id || !categories.some((c) => c.id === p.category_id));
  return (
    <div className="fare">
      {groups.map(({ c, items }) => (
        <section key={c.id} style={{ display: "contents" }} aria-labelledby={`cat-${c.slug}`}>
          <div className="fare-cat" id={c.slug}>
            <h2 id={`cat-${c.slug}`}>{c.name}</h2>
            {c.description && <p>{c.description}</p>}
          </div>
          {items.map((p) => <FareItem key={p.id} p={p} currency={currency} />)}
        </section>
      ))}
      {loose.length > 0 && (
        <>
          <div className="fare-cat"><h2>More</h2></div>
          {loose.map((p) => <FareItem key={p.id} p={p} currency={currency} />)}
        </>
      )}
    </div>
  );
}

function FareItem({ p, currency }: { p: Product; currency: string }) {
  const low = p.track_stock && p.stock_quantity > 0 && p.stock_quantity <= p.low_stock_threshold;
  return (
    <Link to={`/menu/${p.slug}`} className="fare-item">
      <FoodImage path={p.image_path} alt={p.name} />
      <div>
        <div className="fare-item__line">
          <span className="fare-item__name">{p.name}</span>
          <span className="fare-item__leader" aria-hidden />
          <span className="fare-item__price">{money(p.price, currency)}</span>
        </div>
        {p.description && <p className="fare-item__desc">{p.description}</p>}
        {low && <p className="fare-item__desc" style={{ color: "var(--warn)" }}>Only {p.stock_quantity} left today</p>}
      </div>
    </Link>
  );
}
