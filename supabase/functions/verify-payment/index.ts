// verify-payment: staff/admin confirm (paid) or decline (failed) a payment.
// The verifying employee is recorded from the JWT inside public.verify_payment().
import { getCaller, requireRole } from "../_shared/auth.ts";
import { handle, HttpError, json, mapDbError, readJson } from "../_shared/http.ts";
import { oneOf, str, UUID_RE } from "../_shared/validate.ts";

Deno.serve(handle(async (req) => {
  const caller = await getCaller(req);
  requireRole(caller, ["staff", "admin"]);
  const body = await readJson<{ payment_id?: unknown; status?: unknown; note?: unknown }>(req);

  if (typeof body.payment_id !== "string" || !UUID_RE.test(body.payment_id)) throw new HttpError(400, "Invalid payment");
  const status = oneOf(body.status, ["paid", "failed", "refunded"] as const);
  if (!status) throw new HttpError(400, "Invalid payment status");
  if (status === "refunded") requireRole(caller, ["admin"]);
  const note = str(body.note, 300);
  if (status === "failed" && !note) throw new HttpError(400, "Please explain why the payment failed");

  const { data, error } = await caller.userClient.rpc("verify_payment", {
    p_payment_id: body.payment_id, p_new_status: status, p_note: note,
  });
  if (error) throw mapDbError(error);
  return json(data);
}));
