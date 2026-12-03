import { Link } from "react-router-dom";
export function NotFound() {
  return (
    <div className="wrap page state">
      <p className="state__title">This page does not exist.</p>
      <p className="muted">The link may be old or mistyped.</p>
      <Link className="btn btn--primary" to="/menu">Go to the menu</Link>
    </div>
  );
}
