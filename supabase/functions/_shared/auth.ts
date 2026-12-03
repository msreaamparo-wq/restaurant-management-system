import { createClient, type SupabaseClient, type User } from "npm:@supabase/supabase-js@2.49.4";
import { HttpError } from "./http.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

export type AppRole = "customer" | "staff" | "admin";

export interface Caller {
  user: User;
  role: AppRole;
  /** Client that acts AS the caller: every query is subject to RLS. */
  userClient: SupabaseClient;
}

/** Verifies the JWT with Supabase Auth and loads the caller's active profile.
 *  The user id ALWAYS comes from the verified token, never from the body. */
export async function getCaller(req: Request): Promise<Caller> {
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) throw new HttpError(401, "Authentication required");

  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await userClient.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, "Invalid or expired session");

  const { data: profile, error: pErr } = await userClient
    .from("profiles")
    .select("role, is_active")
    .eq("id", data.user.id)
    .single();
  if (pErr || !profile) throw new HttpError(403, "Profile not found");
  if (!profile.is_active) throw new HttpError(403, "Account is inactive");

  return { user: data.user, role: profile.role as AppRole, userClient };
}

export function requireRole(caller: Caller, roles: AppRole[]) {
  if (!roles.includes(caller.role)) throw new HttpError(403, "You do not have permission for this action");
}

/** Service-role client. Server-side only — never sent to the browser. */
export function adminClient(): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
