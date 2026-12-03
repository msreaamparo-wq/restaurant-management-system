import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import type { AppRole } from "@/types/database";
import { useAuth } from "./AuthProvider";
import { PageLoader } from "@/components/common/States";

/** Navigation guard only. Real enforcement is RLS + server-side checks. */
export function RequireRole({ roles, children }: { roles: AppRole[]; children: ReactNode }) {
  const { session, profile, loading } = useAuth();
  const location = useLocation();
  if (loading || (session && !profile)) return <PageLoader />;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!profile?.is_active) return <Navigate to="/login" replace state={{ inactive: true }} />;
  if (!roles.includes(profile.role)) return <Navigate to={homeFor(profile.role)} replace />;
  return <>{children}</>;
}

export function homeFor(role: AppRole): string {
  return role === "admin" ? "/admin" : role === "staff" ? "/staff" : "/account";
}
