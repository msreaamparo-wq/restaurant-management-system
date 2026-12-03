// invite-staff: an ACTIVE ADMIN invites a staff member by email.
// The staff role is assigned server-side with the service-role key, which
// never leaves this function. Public sign-up always creates customers.
import { adminClient, getCaller, requireRole } from "../_shared/auth.ts";
import { handle, HttpError, json, readJson } from "../_shared/http.ts";
import { EMAIL_RE, PHONE_RE, str } from "../_shared/validate.ts";

const SITE_URL = Deno.env.get("SITE_URL") ?? "http://localhost:5173";

Deno.serve(handle(async (req) => {
  const caller = await getCaller(req);
  requireRole(caller, ["admin"]);

  const body = await readJson<{ email?: unknown; full_name?: unknown; phone?: unknown }>(req);
  const email = str(body.email, 254)?.toLowerCase() ?? null;
  const fullName = str(body.full_name, 120);
  const phone = str(body.phone, 30);
  if (!email || !EMAIL_RE.test(email)) throw new HttpError(400, "Enter a valid email");
  if (!fullName || fullName.length < 2) throw new HttpError(400, "Enter the staff member's name");
  if (phone && !PHONE_RE.test(phone)) throw new HttpError(400, "Enter a valid phone number");

  const admin = adminClient();

  // Existing account? Promote a customer account instead of re-inviting.
  const { data: existing } = await admin.from("profiles").select("id, role").eq("email", email).maybeSingle();
  if (existing) {
    if (existing.role === "admin") throw new HttpError(409, "That account is an administrator");
    const { error } = await admin.from("profiles")
      .update({ role: "staff", is_active: true, full_name: fullName, phone })
      .eq("id", existing.id);
    if (error) throw new HttpError(500, "Could not update the account");
    return json({ user_id: existing.id, invited: false, promoted: true });
  }

  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName, phone },
    redirectTo: `${SITE_URL}/reset-password`,
  });
  if (error || !data.user) {
    console.error("invite failed", error?.message);
    throw new HttpError(400, "Could not send the invitation. Check the email address.");
  }

  // Profile row is created by the auth trigger as CUSTOMER; elevate it here.
  const { error: upErr } = await admin.from("profiles")
    .update({ role: "staff", full_name: fullName, phone, is_active: true })
    .eq("id", data.user.id);
  if (upErr) throw new HttpError(500, "Invitation sent but role assignment failed. Retry the invite.");

  return json({ user_id: data.user.id, invited: true, promoted: false }, 201);
}));
