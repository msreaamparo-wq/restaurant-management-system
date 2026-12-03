// place-order: secure checkout.
// 1. verifies the JWT, 2. takes the user id from the verified session,
// 3-16. delegates to public.place_order(), a single Postgres transaction that
// locks the cart, re-reads current prices, validates stock/availability,
// computes totals, writes order + items + payment, decrements stock, clears
// the cart, records history and notifies — all-or-nothing. An idempotency
// key makes duplicate submissions return the original order.
import { getCaller } from "../_shared/auth.ts";
import { handle, HttpError, json, mapDbError, readJson } from "../_shared/http.ts";
import { oneOf, PHONE_RE, str, UUID_RE } from "../_shared/validate.ts";

interface Body {
  order_type?: unknown;
  customer_name?: unknown;
  customer_phone?: unknown;
  delivery_address?: unknown;
  notes?: unknown;
  payment_method?: unknown;
  idempotency_key?: unknown;
  // Any price/total fields sent by the browser are deliberately ignored.
}

Deno.serve(handle(async (req) => {
  const caller = await getCaller(req);
  const body = await readJson<Body>(req);

  const orderType = oneOf(body.order_type, ["pickup", "delivery"] as const);
  const paymentMethod = oneOf(body.payment_method, ["cash", "gcash"] as const);
  const name = str(body.customer_name, 120);
  const phone = str(body.customer_phone, 30);
  const address = str(body.delivery_address, 300);
  const notes = str(body.notes, 500);
  const key = typeof body.idempotency_key === "string" && UUID_RE.test(body.idempotency_key)
    ? body.idempotency_key : null;

  if (!orderType) throw new HttpError(400, "Choose pickup or delivery");
  if (!paymentMethod) throw new HttpError(400, "Choose a payment method");
  if (!name || name.length < 2) throw new HttpError(400, "Name is required");
  if (!phone || !PHONE_RE.test(phone)) throw new HttpError(400, "A valid phone number is required");
  if (orderType === "delivery" && (!address || address.length < 5)) {
    throw new HttpError(400, "Delivery address is required");
  }
  if (!key) throw new HttpError(400, "Missing idempotency key");

  const { data, error } = await caller.userClient.rpc("place_order", {
    p_order_type: orderType,
    p_customer_name: name,
    p_customer_phone: phone,
    p_delivery_address: orderType === "delivery" ? address : null,
    p_notes: notes,
    p_payment_method: paymentMethod,
    p_idempotency_key: key,
  });
  if (error) throw mapDbError(error);

  return json(data, (data as { duplicate?: boolean })?.duplicate ? 200 : 201);
}));
