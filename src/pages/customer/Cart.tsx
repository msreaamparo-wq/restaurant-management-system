import { Link } from "react-router-dom";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useCart } from "@/hooks/useCart";
import { useSettings } from "@/hooks/useSettings";
import { FoodImage } from "@/components/menu/FoodImage";
import { EmptyState, ErrorState, PageLoader } from "@/components/common/States";
import { money } from "@/utils/format";

export default function Cart() {
  const { items, subtotal, isLoading, error, refetch, update, remove } = useCart();
  const { data: s } = useSettings();
  const cur = s?.currency_code;
  if (isLoading) return <PageLoader />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (items.length === 0) {
    return <EmptyState title="Your cart is empty." action={<Link to="/menu" className="btn btn--primary">Browse the menu</Link>}>Add dishes from the menu to start an order.</EmptyState>;
  }
  const blocked = items.some((i) => !i.product || !i.product.is_active || !i.product.is_available ||
    (i.product.track_stock && i.product.stock_quantity < i.quantity));

  return (
    <div className="checkout">
      <section>
        <h1>Your cart</h1>
        <ul className="list">
          {items.map((i) => {
            const p = i.product;
            const unavailable = !p || !p.is_active || !p.is_available;
            const short = p?.track_stock && p.stock_quantity < i.quantity;
            const max = p?.track_stock ? Math.min(99, p.stock_quantity) : 99;
            return (
              <li key={i.id} className="cart-line">
                <FoodImage path={p?.image_path ?? null} alt={p?.name ?? "Item"} />
                <div>
                  {p ? <Link to={`/menu/${p.slug}`} className="cart-line__name">{p.name}</Link> : <span className="cart-line__name">Removed item</span>}
                  <div className="small muted">{p && money(p.price, cur)} each</div>
                  {unavailable && <div className="field__error">No longer available. Remove it to continue.</div>}
                  {!unavailable && short && <div className="field__error">Only {p!.stock_quantity} left.</div>}
                  <div className="row" style={{ marginTop: ".5rem" }}>
                    <div className="qty" role="group" aria-label={`Quantity of ${p?.name}`}>
                      <button aria-label="Decrease" disabled={i.quantity <= 1 || update.isPending}
                        onClick={() => update.mutate({ itemId: i.id, quantity: i.quantity - 1 })}><Minus size={14} /></button>
                      <span>{i.quantity}</span>
                      <button aria-label="Increase" disabled={i.quantity >= max || unavailable || update.isPending}
                        onClick={() => update.mutate({ itemId: i.id, quantity: i.quantity + 1 })}><Plus size={14} /></button>
                    </div>
                    <button className="btn btn--link small row" onClick={() => remove.mutate(i.id)} disabled={remove.isPending}>
                      <Trash2 size={14} /> Remove
                    </button>
                  </div>
                </div>
                <strong className="num">{p && money(p.price * i.quantity, cur)}</strong>
              </li>
            );
          })}
        </ul>
      </section>
      <aside className="panel">
        <h2 className="panel__title">Summary</h2>
        <div className="summary-line"><span>Subtotal</span><span>{money(subtotal, cur)}</span></div>
        <p className="small muted">Delivery fee and the final total are calculated at checkout from current menu prices.</p>
        {s && subtotal < s.min_order_amount && <p className="field__error">Minimum order is {money(s.min_order_amount, cur)}.</p>}
        <Link to="/checkout" className={`btn btn--primary btn--block ${blocked ? "disabled" : ""}`}
          aria-disabled={blocked} onClick={(e) => blocked && e.preventDefault()}>Go to checkout</Link>
        <Link to="/menu" className="btn btn--link small" style={{ marginTop: ".75rem" }}>Add more dishes</Link>
      </aside>
    </div>
  );
}
