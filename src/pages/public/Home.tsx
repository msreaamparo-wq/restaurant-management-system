import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useSettings } from "@/hooks/useSettings";
import { fetchProducts } from "@/services/menu";
import { TiltStack } from "@/components/common/TiltStack";
import { BeforeAfter } from "@/components/common/BeforeAfter";
import { LazySusan } from "@/features/menu/LazySusan";
import { KitchenFilm } from "@/features/menu/KitchenFilm";
import { PageLoader } from "@/components/common/States";
import { formatRange, openStatus, WEEK } from "@/utils/hours";
import { money } from "@/utils/format";
import { publicImageUrl } from "@/utils/storage";

const img = (id: string, w = 1400) => `https://images.unsplash.com/photo-${id}?w=${w}&q=80`;

export default function Home() {
  const { data: s, isLoading } = useSettings();
  const products = useQuery({ queryKey: ["products", "public"], queryFn: () => fetchProducts() });
  if (isLoading || !s) return <PageLoader />;

  const all = products.data ?? [];
  const featured = all.filter((p) => p.is_featured);
  const onTable = [...featured, ...all.filter((p) => !p.is_featured && p.image_path)].slice(0, 8);
  const status = openStatus(s.business_hours);
  const modes = [s.pickup_enabled && "pickup", s.delivery_enabled && "delivery"].filter(Boolean).join(" or ");
  const orderLabel = `Order ${modes || "online"}`;

  return (
    <>
      <KitchenFilm heroOverride={publicImageUrl(s.hero_image_path, "restaurant-assets")} restaurantName={s.restaurant_name}
        orderLabel={orderLabel} showReserve={s.reservations_enabled} />

      <section className="chapter chapter--mint">
        <div className="wrap">
          <header className="chapter__head">
            <h2>Spices in the morning. Ribs by dinner.</h2>
            <p>Drag to see what the kitchen does in between.</p>
          </header>
          <BeforeAfter before={img("1506368249639-73a05d6f6488")} after={img("1544025162-d76694265947")}
            beforeLabel="Morning" afterLabel="Dinner" />
        </div>
      </section>

      {onTable.length >= 3 && (
        <section className="chapter chapter--dark">
          <div className="wrap table-split">
            <div>
              <h2>Turn the table.</h2>
              <p className="chapter__lede">Drag the lazy Susan to see today's plates. Tap one to order it.</p>
              <Link className="btn btn--accent" to="/menu">See the full menu</Link>
              {status.text && <p className="chapter__status"><span className={`dot ${status.open ? "dot--open" : ""}`} />{status.text}</p>}
            </div>
            <LazySusan products={onTable} currency={s.currency_code} />
          </div>
        </section>
      )}

      <section className="chapter">
        <div className="wrap">
          <header className="chapter__head chapter__head--left"><h2>Three steps to your table.</h2></header>
          <ol className="steps">
            <li><strong>Pick your dishes</strong><span>Browse the menu and add plates to your cart.</span></li>
            <li><strong>Choose pickup or delivery</strong><span>Pay cash, or send GCash and upload the receipt.{s.delivery_enabled ? ` Delivery is ${money(s.delivery_fee, s.currency_code)}.` : ""}</span></li>
            <li><strong>Follow it live</strong><span>Your order page updates as the kitchen accepts, cooks and sends it out.</span></li>
          </ol>
        </div>
      </section>

      <section className="chapter chapter--paper" id="visit">
        <div className="wrap split">
          <TiltStack back={img("1414235077428-338989a2e8c0", 900)} front={img("1559339352-11d035aa65de", 1100)}
            backAlt="A plated dish on a set table" frontAlt="The dining room" />
          <div>
            <h2>Come and sit with us.</h2>
            {s.description && <p className="chapter__lede chapter__lede--ink">{s.description}</p>}
            {s.address && <p>{s.address}</p>}
            <dl className="hours">
              {WEEK.map((d) => {
                const h = s.business_hours[d.key];
                return <div key={d.key}><dt>{d.label.slice(0, 3)}</dt><dd>{!h || h.closed ? "Closed" : formatRange(h.open, h.close)}</dd></div>;
              })}
            </dl>
            <div className="row">
              {s.reservations_enabled && <Link className="btn btn--primary" to="/reservations/new">Book a table</Link>}
              <Link className="btn btn--ghost" to="/contact">Directions</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
