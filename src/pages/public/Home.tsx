import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useSettings } from "@/hooks/useSettings";
import { fetchCategories, fetchProducts } from "@/services/menu";
import { FareList } from "@/components/menu/FareList";
import { PageLoader } from "@/components/common/States";
import { openStatus } from "@/utils/hours";
import { publicImageUrl } from "@/utils/storage";

const FALLBACK_HERO = "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=2000&q=80";
const ROOM_PHOTO = "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=1200&q=80";

export default function Home() {
  const { data: s, isLoading } = useSettings();
  const products = useQuery({ queryKey: ["products", "public"], queryFn: () => fetchProducts() });
  const categories = useQuery({ queryKey: ["categories", "public"], queryFn: () => fetchCategories() });
  if (isLoading || !s) return <PageLoader />;

  const status = openStatus(s.business_hours);
  const featured = (products.data ?? []).filter((p) => p.is_featured).slice(0, 6);
  const hero = publicImageUrl(s.hero_image_path, "restaurant-assets") ?? FALLBACK_HERO;
  const modes = [s.pickup_enabled && "pickup", s.delivery_enabled && "delivery"].filter(Boolean).join(" or ");

  return (
    <>
      <section className="hero">
        <img className="hero__img" src={hero} alt="" />
        <div className="wrap hero__content">
          {status.text && (
            <p className="hero__status"><span className={`dot ${status.open ? "dot--open" : ""}`} />{status.text}</p>
          )}
          <h1>{s.restaurant_name}</h1>
          {s.tagline && <p className="hero__lede">{s.tagline}</p>}
          <div className="row" style={{ marginTop: "1.5rem" }}>
            <Link className="btn btn--accent" to="/menu">Order {modes || "online"}</Link>
            {s.reservations_enabled && <Link className="btn btn--ghost" to="/reservations/new">Reserve a table</Link>}
          </div>
        </div>
      </section>

      {featured.length > 0 && (
        <section className="section">
          <div className="wrap">
            <div className="section__head">
              <h2>From the kitchen</h2>
              <Link to="/menu" className="btn btn--ghost btn--sm">See the full menu</Link>
            </div>
            <FareList products={featured} categories={categories.data ?? []} currency={s.currency_code} grouped={false} />
          </div>
        </section>
      )}

      <section className="section section--paper">
        <div className="wrap split">
          <img src={ROOM_PHOTO} alt="The dining room" loading="lazy" />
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
