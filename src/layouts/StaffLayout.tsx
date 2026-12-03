import { CalendarDays, ClipboardList, CreditCard, LayoutDashboard, Table2 } from "lucide-react";
import { RequireRole } from "@/features/auth/RequireRole";
import { DashboardShell } from "./DashboardShell";

const links = [
  { to: "/staff", label: "Today", icon: <LayoutDashboard size={17} />, end: true },
  { to: "/staff/orders", label: "Orders", icon: <ClipboardList size={17} /> },
  { to: "/staff/reservations", label: "Reservations", icon: <CalendarDays size={17} /> },
  { to: "/staff/tables", label: "Tables", icon: <Table2 size={17} /> },
  { to: "/staff/payments", label: "Payments", icon: <CreditCard size={17} /> },
];

export function StaffLayout() {
  return (
    <RequireRole roles={["staff", "admin"]}>
      <DashboardShell links={links} roleLabel="Staff" />
    </RequireRole>
  );
}
