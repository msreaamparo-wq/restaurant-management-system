import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useSettings } from "@/hooks/useSettings";
import { fetchCategories, fetchProducts } from "@/services/menu";
import { FareList } from "@/components/menu/FareList";
import { TiltStack } from "@/components/common/TiltStack";
import { LazySusan } from "@/features/menu/LazySusan";
import { PageLoader } from "@/components/common/States";
import { openStatus } from "@/utils/hours";
import { money } from "@/utils/format";

const ROOM = "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=1100&q=80";
const TABLE = "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=900&q=80";

export default function Home() {
  const { data: s, isLoading } = useSettings();
  const products = useQuery({ queryKey: ["products", "public"], queryFn: () => fetchProducts() });
  const categories = useQuery({ queryKey: ["categories", "public"], queryFn: () => fetchCategories() });
  if (isLoading || !s) return <PageLoader />;

  const all = products.data ?? [];
  const featured = all.filter((p) => p.is_featured);
  // The turning table carries 6–8 plates: featured dishes first, then the rest of the menu.
  const onTable = [...featured, ...all.filter((p) => !p.is_featured && p.image_path)].slice(0, 8);
  const status = openStatus(s.business_hours);
  const modes = [s.pickup_enabled && "pickup", s.delivery_enabled && "delivery"].filter(Boolean).join(" or ");

  return (
    <>
      <section className="hero3d">
        <div className="wrap hero3d__grid">
          <div className="hero3d__text">
            {status.text && <p className="hero__status"><span className={`dot ${status.open ? "dot--open" : ""}`} />{status.text}</p>}
            <h1>{s.restaurant_name}</h1>
            {s.tagline && <p className="hero__lede">{s.tagline}</p>}
            <div className="row" style={{ marginTop: "1.75rem" }}>
              <Link className="btn btn--accent" to="/menu">Order {modes || "online"}</Link>
              {s.reservations_enabled && <Link className="btn btn--ghost" to="/reservations/new">Reserve a table</Link>}
            </div>
            <p className="hero3d__hint">Turn the table to see what's cooking. Tap a plate to order it.</p>
          </div>
          {onTable.length >= 3 ? <LazySusan products={onTable} currency={s.currency_code} /> : <div />}
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <h2>Ordering takes three steps</h2>
          <ol className="steps">
            <li><strong>Pick your dishes</strong><span>Browse the menu and add plates to your cart.</span></li>
            <li><strong>Choose pickup or delivery</strong><span>Pay cash, or send GCash and upload the receipt.{s.delivery_enabled ? ` Delivery is ${money(s.delivery_fee, s.currency_code)}.` : ""}</span></li>
            <li><strong>Follow it live</strong><span>Your order page updates as the kitchen accepts, cooks and sends it out.</span></li>
          </ol>
        </div>
      </section>

      {featured.length > 0 && (
        <section className="section section--tight">
          <div className="wrap">
            <div className="section__head">
              <h2>From the kitchen</h2>
              <Link to="/menu" className="btn btn--ghost btn--sm">See the full menu</Link>
            </div>
            <FareList products={featured.slice(0, 6)} categories={categories.data ?? []} currency={s.currency_code} grouped={false} />
          </div>
        </section>
      )}

      <section className="section section--paper">
        <div className="wrap split">
          <TiltStack back={TABLE} front={ROOM} backAlt="A set table with plated food" frontAlt="The dining room" />
          <div>
            <h2>Dine with us</h2>
            {s.description && <p className="muted" style={{ fontSize: "var(--step-1)" }}>{s.description}</p>}
            {s.address && <p>{s.address}</p>}
            <div className="row">
              {s.reservations_enabled && <Link className="btn btn--primary" to="/reservations/new">Book a table</Link>}
              <Link className="btn btn--ghost" to="/contact">Hours and directions</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
