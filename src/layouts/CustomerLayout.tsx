import { NavLink, Outlet } from "react-router-dom";
import { RequireRole } from "@/features/auth/RequireRole";

const links = [
  { to: "/account", label: "Overview", end: true },
  { to: "/orders", label: "Orders" },
  { to: "/reservations", label: "Reservations", end: true },
  { to: "/profile", label: "Profile" },
];

/** Signed-in customer area. Cart/checkout use it too, without the sub-navigation. */
export function CustomerLayout({ subnav = true }: { subnav?: boolean }) {
  return (
    <RequireRole roles={["customer", "staff", "admin"]}>
      <div className="wrap page">
        {subnav && (
          <nav className="tabs" aria-label="Account" style={{ marginBottom: "1.5rem" }}>
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className="tab"
                style={({ isActive }) => (isActive ? { background: "var(--ink)", color: "var(--ivory)" } : undefined)}>
                {l.label}
              </NavLink>
            ))}
          </nav>
        )}
        <Outlet />
      </div>
    </RequireRole>
  );
}
