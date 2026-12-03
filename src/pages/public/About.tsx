import { Link } from "react-router-dom";
import { useSettings } from "@/hooks/useSettings";
import { PageLoader } from "@/components/common/States";

const KITCHEN = "https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=1200&q=80";

export default function About() {
  const { data: s } = useSettings();
  if (!s) return <PageLoader />;
  return (
    <div className="wrap page">
      <div className="split">
        <div>
          <h1>About {s.restaurant_name}</h1>
          {s.description ? <p style={{ fontSize: "var(--step-1)" }}>{s.description}</p>
            : <p className="muted">The owner has not written a description yet.</p>}
          <div className="row">
            <Link className="btn btn--primary" to="/menu">See the menu</Link>
            {s.reservations_enabled && <Link className="btn btn--ghost" to="/reservations/new">Reserve a table</Link>}
          </div>
        </div>
        <img src={KITCHEN} alt="Cooks working in the kitchen" loading="lazy" />
      </div>
    </div>
  );
}
