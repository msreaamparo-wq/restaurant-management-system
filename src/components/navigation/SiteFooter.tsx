import { Link } from "react-router-dom";
import { useSettings } from "@/hooks/useSettings";
import { formatRange, WEEK } from "@/utils/hours";

export function SiteFooter() {
  const { data: s } = useSettings();
  return (
    <footer className="site-foot">
      <div className="wrap">
        <div className="foot-grid">
          <div>
            <h3>{s?.restaurant_name}</h3>
            {s?.address && <p>{s.address}</p>}
            {s?.contact_number && <p><a href={`tel:${s.contact_number.replace(/\s/g, "")}`}>{s.contact_number}</a></p>}
            {s?.contact_email && <p><a href={`mailto:${s.contact_email}`}>{s.contact_email}</a></p>}
          </div>
          <div>
            <h3>Hours</h3>
            {s && WEEK.map((d) => {
              const h = s.business_hours[d.key];
              return <div key={d.key} className="row row--between"><span>{d.label.slice(0, 3)}</span><span>{!h || h.closed ? "Closed" : formatRange(h.open, h.close)}</span></div>;
            })}
          </div>
          <div>
            <h3>Order</h3>
            <p><Link to="/menu">Browse the menu</Link></p>
            {s?.reservations_enabled && <p><Link to="/reservations/new">Reserve a table</Link></p>}
            <p><Link to="/orders">Track an order</Link></p>
          </div>
        </div>
        <div className="foot-legal">© {new Date().getFullYear()} {s?.restaurant_name}. Prices in {s?.currency_code ?? "PHP"}.</div>
      </div>
    </footer>
  );
}
