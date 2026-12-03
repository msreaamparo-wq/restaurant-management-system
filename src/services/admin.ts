import { supabase } from "@/lib/supabase";
import type { DashboardStats, Profile, SalesReport } from "@/types/database";
import { invokeFunction } from "./functions";

export async function fetchDashboardStats(): Promise<DashboardStats> {
  const { data, error } = await supabase.rpc("admin_dashboard_stats");
  if (error) throw error;
  return data as DashboardStats;
}

export async function fetchSalesReport(from: string, to: string): Promise<SalesReport> {
  const { data, error } = await supabase.rpc("admin_sales_report", { p_from: from, p_to: to });
  if (error) throw error;
  return data as SalesReport;
}

export async function fetchStaff(): Promise<Profile[]> {
  const { data, error } = await supabase.from("profiles").select("*")
    .in("role", ["staff", "admin"]).order("role").order("full_name");
  if (error) throw error;
  return data as Profile[];
}

export function inviteStaff(input: { email: string; full_name: string; phone?: string }) {
  return invokeFunction<{ user_id: string; invited: boolean; promoted: boolean }>("invite-staff", input);
}

export async function setStaffActive(userId: string, active: boolean) {
  const { error } = await supabase.rpc("admin_set_staff_active", { p_user_id: userId, p_active: active });
  if (error) throw error;
}
