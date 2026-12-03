import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, ShoppingBag, User, X } from "lucide-react";
import { useAuth } from "@/features/auth/AuthProvider";
import { homeFor } from "@/features/auth/RequireRole";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { useCart } from "@/hooks/useCart";
import { useSettings } from "@/hooks/useSettings";
import { publicImageUrl } from "@/utils/storage";
import { useEffect } from "react";

export function SiteHeader() {
  const { data: s } = useSettings();
  const { session, profile } = useAuth();
  const { count } = useCart();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  // On the home page the bar floats transparent over the film until you scroll.
  const [atTop, setAtTop] = useState(true);
  useEffect(() => {
    const onScroll = () => setAtTop(window.scrollY < 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const over = loc.pathname === "/" && atTop && !open;
  const logo = publicImageUrl(s?.logo_path, "restaurant-assets");
  const isCustomer = profile?.role === "customer";

  return (
    <header className={`site-head ${over ? "site-head--over" : ""}`}>
      <div className="wrap site-head__bar">
        <Link to="/" className="brand">
          {logo && <img src={logo} alt="" />}
          <span>{s?.restaurant_name ?? "Restaurant"}</span>
        </Link>
        <nav className={`nav ${open ? "open" : ""}`} aria-label="Main">
          <NavLink to="/menu">Menu</NavLink>
          {s?.reservations_enabled !== false && <NavLink to="/reservations/new">Reserve a table</NavLink>}
          <NavLink to="/about">About</NavLink>
          <NavLink to="/contact">Visit</NavLink>
          {session && isCustomer && <NavLink to="/orders">My orders</NavLink>}
        </nav>
        <div className="head-actions">
          {session && <NotificationBell />}
          {(!session || isCustomer) && (
            <Link to="/cart" className="icon-btn cart-link" aria-label={`Cart, ${count} items`}>
              <ShoppingBag size={18} />
              {count > 0 && <span className="cart-count">{count}</span>}
            </Link>
          )}
          {session && profile ? (
            <Link to={homeFor(profile.role)} className="icon-btn" aria-label="Your account"><User size={18} /></Link>
          ) : (
            <Link to="/login" className="btn btn--primary btn--sm">Sign in</Link>
          )}
          <button className="icon-btn menu-toggle" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>
    </header>
  );
}
