import { useMemo, useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/AuthProvider";
import { useCart } from "@/hooks/useCart";
import { useSettings } from "@/hooks/useSettings";
import { placeOrder } from "@/services/orders";
import { TextArea, TextField } from "@/components/forms/Field";
import { InlineError, PageLoader } from "@/components/common/States";
import { money } from "@/utils/format";
import { phoneSchema } from "@/features/auth/schemas";

const schema = z.object({
  order_type: z.enum(["pickup", "delivery"]),
  customer_name: z.string().trim().min(2, "Enter the name for this order").max(120),
  customer_phone: phoneSchema,
  delivery_address: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(500).optional(),
  payment_method: z.enum(["cash", "gcash"]),
}).refine((v) => v.order_type !== "delivery" || (v.delivery_address ?? "").length >= 5,
  { path: ["delivery_address"], message: "Enter the full delivery address" });
type Values = z.infer<typeof schema>;

export default function Checkout() {
  const { profile } = useAuth();
  const { data: s } = useSettings();
  const { valid, items, subtotal, isLoading } = useCart();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  // One key per checkout attempt: double clicks / retries cannot create two orders.
  const idemKey = useRef(crypto.randomUUID());

  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    values: {
      order_type: s?.pickup_enabled === false ? "delivery" : "pickup",
      customer_name: profile?.full_name ?? "", customer_phone: profile?.phone ?? "",
      delivery_address: "", notes: "", payment_method: "cash",
    },
    resetOptions: { keepDirtyValues: true },
  });
  const type = watch("order_type");
  const method = watch("payment_method");
  const fee = type === "delivery" ? Number(s?.delivery_fee ?? 0) : 0;
  const tax = useMemo(() => Math.round(subtotal * Number(s?.tax_rate ?? 0) * 100) / 100, [subtotal, s?.tax_rate]);

  if (isLoading || !s) return <PageLoader />;
  if (items.length === 0) return <Navigate to="/cart" replace />;

  const onSubmit = async (v: Values) => {
    setError(null);
    try {
      const res = await placeOrder({ ...v, delivery_address: v.order_type === "delivery" ? v.delivery_address : undefined, idempotency_key: idemKey.current });
      await qc.invalidateQueries({ queryKey: ["cart"] });
      await qc.invalidateQueries({ queryKey: ["orders"] });
      navigate(`/orders/${res.order_id}`, { replace: true, state: { placed: res.order_number } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not place the order.");
      // Cart or prices may have changed; allow a fresh attempt.
      idemKey.current = crypto.randomUUID();
      void qc.invalidateQueries({ queryKey: ["cart"] });
    }
  };

  return (
    <form className="checkout" onSubmit={handleSubmit(onSubmit)} noValidate>
      <section className="stack">
        <h1>Checkout</h1>
        <div className="panel">
          <h2 className="panel__title">How do you want your food?</h2>
          <div className="choice">
            {s.pickup_enabled && <label><input type="radio" value="pickup" {...register("order_type")} /><span>Pickup<small>Collect at {s.restaurant_name}</small></span></label>}
            {s.delivery_enabled && <label><input type="radio" value="delivery" {...register("order_type")} /><span>Delivery<small>{money(s.delivery_fee, s.currency_code)} fee</small></span></label>}
          </div>
          {!s.pickup_enabled && !s.delivery_enabled && <p className="field__error">Online ordering is paused right now.</p>}
        </div>
        <div className="panel form form--2">
          <h2 className="panel__title" style={{ gridColumn: "1/-1", margin: 0 }}>Contact</h2>
          <TextField label="Name" autoComplete="name" {...register("customer_name")} error={errors.customer_name?.message} />
          <TextField label="Mobile number" type="tel" autoComplete="tel" {...register("customer_phone")} error={errors.customer_phone?.message} />
          {type === "delivery" && (
            <div style={{ gridColumn: "1/-1" }}>
              <TextArea label="Delivery address" rows={2} autoComplete="street-address" placeholder="House no., street, barangay, city, landmark"
                {...register("delivery_address")} error={errors.delivery_address?.message} />
            </div>
          )}
          <div style={{ gridColumn: "1/-1" }}>
            <TextArea label="Notes for the kitchen (optional)" rows={2} {...register("notes")} error={errors.notes?.message} />
          </div>
        </div>
        <div className="panel">
          <h2 className="panel__title">Payment</h2>
          <div className="choice">
            <label><input type="radio" value="cash" {...register("payment_method")} /><span>Cash<small>Pay on {type === "delivery" ? "delivery" : "pickup"}</small></span></label>
            <label><input type="radio" value="gcash" {...register("payment_method")} /><span>GCash<small>Send, then upload your receipt</small></span></label>
          </div>
          {method === "gcash" && (
            <div className="small" style={{ marginTop: "1rem" }}>
              <p><strong>GCash:</strong> {s.gcash_account_name ?? "—"} · {s.gcash_number ?? "Number not set"}</p>
              <p className="muted">{s.gcash_instructions ?? "After placing the order, send the exact total and upload your receipt on the order page."} Staff check every receipt by hand before marking it paid.</p>
            </div>
          )}
        </div>
      </section>
      <aside className="panel">
        <h2 className="panel__title">Order summary</h2>
        {valid.map((i) => (
          <div key={i.id} className="summary-line small"><span>{i.quantity} × {i.product!.name}</span><span>{money(i.product!.price * i.quantity, s.currency_code)}</span></div>
        ))}
        <div className="summary-line" style={{ borderTop: "1px solid var(--line)", marginTop: ".4rem", paddingTop: ".6rem" }}><span>Subtotal</span><span>{money(subtotal, s.currency_code)}</span></div>
        {fee > 0 && <div className="summary-line"><span>Delivery</span><span>{money(fee, s.currency_code)}</span></div>}
        {tax > 0 && <div className="summary-line"><span>Tax</span><span>{money(tax, s.currency_code)}</span></div>}
        <div className="summary-line summary-line--total"><span>Total</span><span>{money(subtotal + fee + tax, s.currency_code)}</span></div>
        <p className="small muted">The restaurant confirms the final total from current prices when you place the order.</p>
        <InlineError message={error} />
        <button className="btn btn--accent btn--block" disabled={isSubmitting || valid.length !== items.length}>
          {isSubmitting ? "Placing order…" : "Place order"}
        </button>
        {valid.length !== items.length && <p className="field__error">Some items are unavailable. <Link to="/cart">Review your cart</Link>.</p>}
      </aside>
    </form>
  );
}
