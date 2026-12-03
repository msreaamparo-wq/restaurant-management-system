// update-order-status: staff/admin only. Transition rules, history and
// customer notification are enforced inside public.update_order_status().
import { getCaller, requireRole } from "../_shared/auth.ts";
import { handle, HttpError, json, mapDbError, readJson } from "../_shared/http.ts";
import { oneOf, str, UUID_RE } from "../_shared/validate.ts";

const STATUSES = ["confirmed", "preparing", "ready", "out_for_delivery", "completed", "cancelled", "rejected"] as const;

Deno.serve(handle(async (req) => {
  const caller = await getCaller(req);
  requireRole(caller, ["staff", "admin"]);
  const body = await readJson<{ order_id?: unknown; status?: unknown; note?: unknown }>(req);

  if (typeof body.order_id !== "string" || !UUID_RE.test(body.order_id)) throw new HttpError(400, "Invalid order");
  const status = oneOf(body.status, STATUSES);
  if (!status) throw new HttpError(400, "Invalid status");
  const note = str(body.note, 300);
  if ((status === "rejected" || status === "cancelled") && !note) {
    throw new HttpError(400, "Please give a reason");
  }

  const { data, error } = await caller.userClient.rpc("update_order_status", {
    p_order_id: body.order_id, p_new_status: status, p_note: note,
  });
  if (error) throw mapDbError(error);
  return json(data);
}));
