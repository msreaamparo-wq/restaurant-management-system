import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { LogOut, Menu, Store } from "lucide-react";
import { useAuth } from "@/features/auth/AuthProvider";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { useSettings } from "@/hooks/useSettings";

export interface ShellLink { to: string; label: string; icon: ReactNode; end?: boolean }

export function DashboardShell({ links, roleLabel }: { links: ShellLink[]; roleLabel: string }) {
  const { profile, signOut } = useAuth();
  const { data: s } = useSettings();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);

  return (
    <div className="shell">
      <aside className={`side ${open ? "open" : ""}`} aria-label="Dashboard">
        <Link to="/" className="brand">{s?.restaurant_name ?? "Restaurant"}</Link>
        <p className="side__role">{roleLabel} · {profile?.full_name || profile?.email}</p>
        <nav>
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end}>{l.icon}{l.label}</NavLink>
          ))}
        </nav>
        <div className="side__foot stack">
          <Link to="/" className="row" style={{ textDecoration: "none" }}><Store size={16} /> View website</Link>
          <button className="btn btn--link row" onClick={() => void signOut()}><LogOut size={16} /> Sign out</button>
        </div>
      </aside>
      <div className="main">
        <div className="topbar">
          <button className="icon-btn menu-toggle" aria-label="Open navigation" onClick={() => setOpen(true)}><Menu size={18} /></button>
          <span className="topbar__spacer" />
          <NotificationBell />
        </div>
        <div className="main__body"><Outlet /></div>
      </div>
    </div>
  );
}
