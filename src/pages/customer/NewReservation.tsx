import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/AuthProvider";
import { useSettings } from "@/hooks/useSettings";
import { createReservation } from "@/services/reservations";
import { SelectField, TextArea, TextField } from "@/components/forms/Field";
import { EmptyState, InlineError, PageLoader } from "@/components/common/States";
import { useToast } from "@/components/common/Toast";
import { manilaToday, manilaToIso } from "@/utils/format";
import { formatRange } from "@/utils/hours";
import { phoneSchema } from "@/features/auth/schemas";
import { errorMessage } from "@/utils/errors";
import type { WeekKey } from "@/types/database";

const KEYS: WeekKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

function slotsFor(open: string, close: string, durationMin: number): string[] {
  const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  const out: string[] = [];
  for (let t = toMin(open); t + Math.min(durationMin, 60) <= toMin(close); t += 30) {
    out.push(`${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`);
  }
  return out;
}

export default function NewReservation() {
  const { profile } = useAuth();
  const { data: s } = useSettings();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);

  const schema = z.object({
    date: z.string().min(1, "Choose a date"),
    time: z.string().min(1, "Choose a time"),
    party_size: z.coerce.number().int().min(1).max(s?.max_party_size ?? 12, `Up to ${s?.max_party_size ?? 12} guests`),
    customer_name: z.string().trim().min(2, "Enter a name"),
    customer_phone: phoneSchema,
    special_requests: z.string().max(500).optional(),
  });
  type Values = z.infer<typeof schema>;
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    values: { date: manilaToday(1), time: "", party_size: 2, customer_name: profile?.full_name ?? "", customer_phone: profile?.phone ?? "", special_requests: "" },
    resetOptions: { keepDirtyValues: true },
  });
  const date = watch("date");

  if (!s) return <PageLoader />;
  if (!s.reservations_enabled) return <EmptyState title="Reservations are closed for now." action={<Link className="btn btn--primary" to="/contact">Contact the restaurant</Link>} />;

  const weekday = date ? KEYS[new Date(`${date}T12:00:00+08:00`).getUTCDay()] : undefined;
  const hours = weekday ? s.business_hours[weekday] : undefined;
  const now = Date.now() + 60 * 60_000;
  const slots = hours && !hours.closed
    ? slotsFor(hours.open, hours.close, s.default_reservation_minutes).filter((t) => new Date(manilaToIso(date, t)).getTime() > now)
    : [];

  const onSubmit = async (v: Values) => {
    setError(null);
    try {
      const r = await createReservation({
        reservation_date: manilaToIso(v.date, v.time), party_size: v.party_size,
        customer_name: v.customer_name, customer_phone: v.customer_phone, special_requests: v.special_requests,
      });
      toast(`Request ${r.reservation_number} sent`);
      await qc.invalidateQueries({ queryKey: ["my-reservations"] });
      navigate("/reservations");
    } catch (e) { setError(errorMessage(e)); }
  };

  return (
    <div style={{ maxWidth: 640 }}>
      <h1>Reserve a table</h1>
      <p className="muted">Send a request and we will confirm your table. All times are Philippine time.</p>
      <form className="form form--2" onSubmit={handleSubmit(onSubmit)} noValidate>
        <TextField label="Date" type="date" min={manilaToday()} max={manilaToday(90)} {...register("date")} error={errors.date?.message}
          hint={hours ? (hours.closed ? "Closed that day" : `Open ${formatRange(hours.open, hours.close)}`) : undefined} />
        <SelectField label="Time" {...register("time")} error={errors.time?.message} disabled={slots.length === 0}>
          <option value="">{slots.length ? "Choose a time" : "No times available"}</option>
          {slots.map((t) => <option key={t} value={t}>{formatRange(t, t).split(" – ")[0]}</option>)}
        </SelectField>
        <TextField label="Guests" type="number" min={1} max={s.max_party_size} {...register("party_size")} error={errors.party_size?.message} />
        <TextField label="Mobile number" type="tel" {...register("customer_phone")} error={errors.customer_phone?.message} />
        <div style={{ gridColumn: "1/-1" }}><TextField label="Name for the booking" {...register("customer_name")} error={errors.customer_name?.message} /></div>
        <div style={{ gridColumn: "1/-1" }}><TextArea label="Requests (optional)" rows={2} placeholder="Birthday, high chair, window seat…" {...register("special_requests")} /></div>
        <div style={{ gridColumn: "1/-1" }}>
          <InlineError message={error} />
          <button className="btn btn--primary" disabled={isSubmitting}>{isSubmitting ? "Sending…" : "Request reservation"}</button>
        </div>
      </form>
    </div>
  );
}
