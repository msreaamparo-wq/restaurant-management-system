import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Clock, Minus, Plus } from "lucide-react";
import { fetchProductBySlug } from "@/services/menu";
import { useSettings } from "@/hooks/useSettings";
import { useCart } from "@/hooks/useCart";
import { useAuth } from "@/features/auth/AuthProvider";
import { useToast } from "@/components/common/Toast";
import { FoodImage } from "@/components/menu/FoodImage";
import { EmptyState, InlineError, PageLoader } from "@/components/common/States";
import { money } from "@/utils/format";
import { errorMessage } from "@/utils/errors";

export default function ProductPage() {
  const { slug = "" } = useParams();
  const { data: s } = useSettings();
  const { session, profile } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const { add } = useCart();
  const [qty, setQty] = useState(1);
  const { data: p, isLoading } = useQuery({ queryKey: ["product", slug], queryFn: () => fetchProductBySlug(slug) });

  if (isLoading) return <PageLoader />;
  if (!p || !p.is_active) {
    return <div className="wrap page"><EmptyState title="This dish is not on the menu." action={<Link className="btn btn--primary" to="/menu">Back to menu</Link>} /></div>;
  }
  const soldOut = !p.is_available || (p.track_stock && p.stock_quantity <= 0);
  const maxQty = p.track_stock ? Math.min(99, p.stock_quantity) : 99;

  const onAdd = () => {
    if (!session) { navigate("/login", { state: { from: `/menu/${p.slug}` } }); return; }
    add.mutate({ productId: p.id, quantity: qty }, {
      onSuccess: () => toast(`Added ${qty} × ${p.name} to your cart`),
    });
  };

  return (
    <div className="wrap page">
      <Link to="/menu" className="btn btn--link small">Back to menu</Link>
      <div className="product">
        <FoodImage path={p.image_path} alt={p.name} />
        <div>
          <h1>{p.name}</h1>
          <p className="product__price">{money(p.price, s?.currency_code)}</p>
          {p.description && <p style={{ fontSize: "var(--step-1)" }} className="muted">{p.description}</p>}
          <p className="row muted small"><Clock size={15} /> About {p.preparation_time} minutes to prepare</p>
          {soldOut ? (
            <p className="badge badge--bad">Sold out for now</p>
          ) : profile && profile.role !== "customer" ? (
            <p className="muted small">Ordering is available on customer accounts.</p>
          ) : (
            <div className="row" style={{ marginTop: "1.5rem" }}>
              <div className="qty" role="group" aria-label="Quantity">
                <button aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty((q) => q - 1)}><Minus size={16} /></button>
                <span aria-live="polite">{qty}</span>
                <button aria-label="Increase quantity" disabled={qty >= maxQty} onClick={() => setQty((q) => q + 1)}><Plus size={16} /></button>
              </div>
              <button className="btn btn--primary" onClick={onAdd} disabled={add.isPending}>
                {add.isPending ? "Adding…" : `Add to cart · ${money(p.price * qty, s?.currency_code)}`}
              </button>
            </div>
          )}
          {!session && !soldOut && <p className="small muted" style={{ marginTop: ".75rem" }}>You will be asked to sign in before adding to your cart.</p>}
          <InlineError message={add.error ? errorMessage(add.error) : null} />
        </div>
      </div>
    </div>
  );
}
