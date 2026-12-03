import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { supabase } from "@/lib/supabase";
import { registerSchema } from "@/features/auth/schemas";
import { AuthShell } from "@/features/auth/AuthShell";
import { TextField } from "@/components/forms/Field";
import { InlineError } from "@/components/common/States";

type Values = z.infer<typeof registerSchema>;

export default function Register() {
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (v: Values) => {
    setError(null);
    // Only name and phone travel as metadata. There is no role field:
    // the database always creates CUSTOMER profiles.
    const { data, error: err } = await supabase.auth.signUp({
      email: v.email, password: v.password,
      options: { data: { full_name: v.full_name, phone: v.phone }, emailRedirectTo: `${window.location.origin}/login` },
    });
    if (err) { setError(err.message); return; }
    if (data.session) window.location.assign("/menu");
    else setSentTo(v.email);
  };

  if (sentTo) {
    return (
      <AuthShell>
        <h1>Check your email</h1>
        <p>We sent a confirmation link to <strong>{sentTo}</strong>. Open it to activate your account, then sign in.</p>
        <Link to="/login" className="btn btn--primary">Go to sign in</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <h1>Create an account</h1>
      <p className="muted">You need an account to place orders and book tables.</p>
      <form className="form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <TextField label="Full name" autoComplete="name" {...register("full_name")} error={errors.full_name?.message} />
        <TextField label="Mobile number" type="tel" autoComplete="tel" placeholder="0917 123 4567" {...register("phone")} error={errors.phone?.message} />
        <TextField label="Email" type="email" autoComplete="email" {...register("email")} error={errors.email?.message} />
        <TextField label="Password" type="password" autoComplete="new-password" hint="At least 8 characters" {...register("password")} error={errors.password?.message} />
        <TextField label="Confirm password" type="password" autoComplete="new-password" {...register("confirm")} error={errors.confirm?.message} />
        <InlineError message={error} />
        <button className="btn btn--primary btn--block" disabled={isSubmitting}>{isSubmitting ? "Creating account…" : "Create account"}</button>
      </form>
      <p className="small" style={{ marginTop: "1rem" }}>Already have an account? <Link to="/login">Sign in</Link></p>
    </AuthShell>
  );
}
