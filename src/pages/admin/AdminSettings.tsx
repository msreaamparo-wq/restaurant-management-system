import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useSettings } from "@/hooks/useSettings";
import { updateSettings, uploadRestaurantAsset } from "@/services/settings";
import { Checkbox, TextArea, TextField } from "@/components/forms/Field";
import { InlineError, PageLoader } from "@/components/common/States";
import { PageHeader } from "@/components/common/PageHeader";
import { useToast } from "@/components/common/Toast";
import { WEEK } from "@/utils/hours";
import { publicImageUrl, validateUpload } from "@/utils/storage";
import { errorMessage } from "@/utils/errors";
import type { BusinessHours } from "@/types/database";

const day = z.object({ open: z.string().regex(/^\d{2}:\d{2}$/), close: z.string().regex(/^\d{2}:\d{2}$/), closed: z.boolean() })
  .refine((d) => d.closed || d.close > d.open, { message: "Closing must be after opening", path: ["close"] });
const schema = z.object({
  restaurant_name: z.string().trim().min(1).max(120),
  tagline: z.string().max(160).optional(),
  description: z.string().max(1000).optional(),
  address: z.string().max(300).optional(),
  contact_number: z.string().max(40).optional(),
  contact_email: z.union([z.string().email(), z.literal("")]).optional(),
  pickup_enabled: z.boolean(), delivery_enabled: z.boolean(), reservations_enabled: z.boolean(),
  delivery_fee: z.coerce.number().min(0), min_order_amount: z.coerce.number().min(0),
  tax_percent: z.coerce.number().min(0).max(99),
  gcash_account_name: z.string().max(120).optional(), gcash_number: z.string().max(40).optional(), gcash_instructions: z.string().max(600).optional(),
  max_party_size: z.coerce.number().int().min(1).max(100),
  default_reservation_minutes: z.coerce.number().int().min(15).max(480),
  business_hours: z.object({ mon: day, tue: day, wed: day, thu: day, fri: day, sat: day, sun: day }),
});
type Values = z.infer<typeof schema>;

export default function AdminSettings() {
  const { data: s, isLoading } = useSettings();
  const qc = useQueryClient();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [logo, setLogo] = useState<File | null>(null);
  const [hero, setHero] = useState<File | null>(null);
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    values: s ? {
      restaurant_name: s.restaurant_name, tagline: s.tagline ?? "", description: s.description ?? "", address: s.address ?? "",
      contact_number: s.contact_number ?? "", contact_email: s.contact_email ?? "",
      pickup_enabled: s.pickup_enabled, delivery_enabled: s.delivery_enabled, reservations_enabled: s.reservations_enabled,
      delivery_fee: Number(s.delivery_fee), min_order_amount: Number(s.min_order_amount), tax_percent: Math.round(Number(s.tax_rate) * 10000) / 100,
      gcash_account_name: s.gcash_account_name ?? "", gcash_number: s.gcash_number ?? "", gcash_instructions: s.gcash_instructions ?? "",
      max_party_size: s.max_party_size, default_reservation_minutes: s.default_reservation_minutes, business_hours: s.business_hours,
    } : undefined,
  });
  if (isLoading || !s) return <PageLoader />;

  const onSubmit = async (v: Values) => {
    setError(null);
    try {
      for (const f of [logo, hero]) { if (f) { const bad = validateUpload(f); if (bad) { setError(bad); return; } } }
      const logo_path = logo ? await uploadRestaurantAsset(logo, "logo") : s.logo_path;
      const hero_image_path = hero ? await uploadRestaurantAsset(hero, "hero") : s.hero_image_path;
      const { tax_percent, ...rest } = v;
      await updateSettings({
        ...rest, tax_rate: tax_percent / 100, logo_path, hero_image_path,
        tagline: v.tagline || null, description: v.description || null, address: v.address || null,
        contact_number: v.contact_number || null, contact_email: v.contact_email || null,
        gcash_account_name: v.gcash_account_name || null, gcash_number: v.gcash_number || null, gcash_instructions: v.gcash_instructions || null,
        business_hours: v.business_hours as BusinessHours,
      });
      setLogo(null); setHero(null);
      await qc.invalidateQueries({ queryKey: ["settings"] });
      toast("Settings saved");
    } catch (e) { setError(errorMessage(e)); }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="stack" style={{ maxWidth: 860 }}>
      <PageHeader title="Settings" actions={<button className="btn btn--primary" disabled={isSubmitting}>{isSubmitting ? "Saving…" : "Save settings"}</button>} />
      <InlineError message={error} />
      <section className="panel form form--2">
        <h2 className="panel__title" style={{ gridColumn: "1/-1", margin: 0 }}>Restaurant</h2>
        <TextField label="Name" {...register("restaurant_name")} error={errors.restaurant_name?.message} />
        <TextField label="Tagline" {...register("tagline")} />
        <div style={{ gridColumn: "1/-1" }}><TextArea label="About text" rows={3} {...register("description")} /></div>
        <TextField label="Address" {...register("address")} />
        <TextField label="Phone" {...register("contact_number")} />
        <TextField label="Email" type="email" {...register("contact_email")} error={errors.contact_email ? "Enter a valid email" : undefined} />
        <div />
        <label className="field"><span className="field__label">Logo</span>
          {s.logo_path && <img src={publicImageUrl(s.logo_path, "restaurant-assets")!} alt="Current logo" style={{ height: 48, width: "auto" }} />}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} /></label>
        <label className="field"><span className="field__label">Home page photo</span>
          {s.hero_image_path && <img src={publicImageUrl(s.hero_image_path, "restaurant-assets")!} alt="Current home photo" style={{ height: 64, width: "auto", objectFit: "cover" }} />}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setHero(e.target.files?.[0] ?? null)} /></label>
      </section>
      <section className="panel">
        <h2 className="panel__title">Opening hours (Philippine time)</h2>
        {WEEK.map((d) => {
          const closed = watch(`business_hours.${d.key}.closed`);
          return (
            <div key={d.key} className="row" style={{ padding: ".4rem 0", borderBottom: "1px solid var(--line)" }}>
              <span style={{ width: 100 }}>{d.label}</span>
              <input type="time" aria-label={`${d.label} opening`} disabled={closed} {...register(`business_hours.${d.key}.open`)} style={{ width: 130, minHeight: 36 }} />
              <input type="time" aria-label={`${d.label} closing`} disabled={closed} {...register(`business_hours.${d.key}.close`)} style={{ width: 130, minHeight: 36 }} />
              <label className="check"><input type="checkbox" {...register(`business_hours.${d.key}.closed`)} /> Closed</label>
              {errors.business_hours?.[d.key]?.close && <span className="field__error">Closing must be after opening</span>}
            </div>
          );
        })}
      </section>
      <section className="panel form form--2">
        <h2 className="panel__title" style={{ gridColumn: "1/-1", margin: 0 }}>Ordering</h2>
        <div className="stack" style={{ gridColumn: "1/-1" }}>
          <Checkbox label="Accept pickup orders" {...register("pickup_enabled")} />
          <Checkbox label="Accept delivery orders" {...register("delivery_enabled")} />
        </div>
        <TextField label={`Delivery fee (${s.currency_code})`} type="number" step="0.01" min={0} {...register("delivery_fee")} error={errors.delivery_fee?.message} />
        <TextField label={`Minimum order (${s.currency_code})`} type="number" step="0.01" min={0} {...register("min_order_amount")} />
        <TextField label="Tax added at checkout (%)" type="number" step="0.01" min={0} hint="Leave at 0 if prices already include tax" {...register("tax_percent")} />
      </section>
      <section className="panel form form--2">
        <h2 className="panel__title" style={{ gridColumn: "1/-1", margin: 0 }}>GCash payments</h2>
        <TextField label="Account name" {...register("gcash_account_name")} />
        <TextField label="GCash number" {...register("gcash_number")} />
        <div style={{ gridColumn: "1/-1" }}><TextArea label="Instructions shown to customers" rows={2} {...register("gcash_instructions")} /></div>
      </section>
      <section className="panel form form--2">
        <h2 className="panel__title" style={{ gridColumn: "1/-1", margin: 0 }}>Reservations</h2>
        <div style={{ gridColumn: "1/-1" }}><Checkbox label="Accept reservation requests" {...register("reservations_enabled")} /></div>
        <TextField label="Largest party" type="number" min={1} {...register("max_party_size")} />
        <TextField label="Table time per booking (minutes)" type="number" min={15} step={15} {...register("default_reservation_minutes")} />
      </section>
    </form>
  );
}
