import { BarChart3, Boxes, CalendarDays, ClipboardList, CreditCard, LayoutDashboard, Settings, Tags, Table2, Users, UtensilsCrossed } from "lucide-react";
import { RequireRole } from "@/features/auth/RequireRole";
import { DashboardShell } from "./DashboardShell";

const links = [
  { to: "/admin", label: "Dashboard", icon: <LayoutDashboard size={17} />, end: true },
  { to: "/admin/orders", label: "Orders", icon: <ClipboardList size={17} /> },
  { to: "/admin/reservations", label: "Reservations", icon: <CalendarDays size={17} /> },
  { to: "/admin/payments", label: "Payments", icon: <CreditCard size={17} /> },
  { to: "/admin/menu", label: "Menu items", icon: <UtensilsCrossed size={17} /> },
  { to: "/admin/categories", label: "Categories", icon: <Tags size={17} /> },
  { to: "/admin/inventory", label: "Inventory", icon: <Boxes size={17} /> },
  { to: "/admin/tables", label: "Tables", icon: <Table2 size={17} /> },
  { to: "/admin/staff", label: "Staff", icon: <Users size={17} /> },
  { to: "/admin/reports", label: "Reports", icon: <BarChart3 size={17} /> },
  { to: "/admin/settings", label: "Settings", icon: <Settings size={17} /> },
];

export function AdminLayout() {
  return (
    <RequireRole roles={["admin"]}>
      <DashboardShell links={links} roleLabel="Owner" />
    </RequireRole>
  );
}
