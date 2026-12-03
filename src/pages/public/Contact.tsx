import { MapPin, Phone, Mail } from "lucide-react";
import { useSettings } from "@/hooks/useSettings";
import { PageLoader } from "@/components/common/States";
import { formatRange, openStatus, WEEK } from "@/utils/hours";
import { money } from "@/utils/format";

export default function Contact() {
  const { data: s } = useSettings();
  if (!s) return <PageLoader />;
  const status = openStatus(s.business_hours);
  return (
    <div className="wrap page">
      <h1>Visit us</h1>
      <p className="row"><span className={`dot ${status.open ? "dot--open" : ""}`} /> {status.text}</p>
      <div className="grid-2" style={{ marginTop: "1.5rem" }}>
        <div className="panel stack">
          {s.address && <p className="row"><MapPin size={18} /> {s.address}</p>}
          {s.contact_number && <p className="row"><Phone size={18} /> <a href={`tel:${s.contact_number.replace(/\s/g, "")}`}>{s.contact_number}</a></p>}
          {s.contact_email && <p className="row"><Mail size={18} /> <a href={`mailto:${s.contact_email}`}>{s.contact_email}</a></p>}
          {s.address && (
            <a className="btn btn--ghost" target="_blank" rel="noreferrer"
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.address)}`}>Open in Google Maps</a>
          )}
          <div className="small muted">
            {s.pickup_enabled && <p>Pickup available.</p>}
            {s.delivery_enabled && <p>Delivery available, {money(s.delivery_fee, s.currency_code)} fee.</p>}
          </div>
        </div>
        <div className="panel">
          <h2 className="panel__title">Opening hours</h2>
          {WEEK.map((d) => {
            const h = s.business_hours[d.key];
            return (
              <div key={d.key} className="summary-line">
                <span>{d.label}</span>
                <span>{!h || h.closed ? "Closed" : formatRange(h.open, h.close)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
