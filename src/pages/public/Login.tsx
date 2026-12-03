import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/features/auth/AuthProvider";
import { homeFor } from "@/features/auth/RequireRole";
import { loginSchema } from "@/features/auth/schemas";
import { AuthShell } from "@/features/auth/AuthShell";
import { TextField } from "@/components/forms/Field";
import { InlineError } from "@/components/common/States";
import { fetchProfile } from "@/services/profile";

type Values = z.infer<typeof loginSchema>;

export default function Login() {
  const { session, profile } = useAuth();
  const navigate = useNavigate();
  const loc = useLocation();
  const state = loc.state as { from?: string; inactive?: boolean } | null;
  const [error, setError] = useState<string | null>(state?.inactive ? "This account is deactivated. Contact the restaurant." : null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(loginSchema) });

  if (session && profile?.is_active && !state?.inactive) return <Navigate to={state?.from ?? homeFor(profile.role)} replace />;

  const onSubmit = async (v: Values) => {
    setError(null);
    const { data, error: err } = await supabase.auth.signInWithPassword({ email: v.email, password: v.password });
    if (err) { setError(err.message === "Email not confirmed" ? "Confirm your email first. Check your inbox." : "Email or password is incorrect."); return; }
    const p = await fetchProfile(data.user.id);
    if (!p?.is_active) { await supabase.auth.signOut(); setError("This account is deactivated. Contact the restaurant."); return; }
    navigate(state?.from ?? homeFor(p.role), { replace: true });
  };

  return (
    <AuthShell>
      <h1>Sign in</h1>
      <p className="muted">Sign in to order, track orders and reserve tables.</p>
      <form className="form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <TextField label="Email" type="email" autoComplete="email" {...register("email")} error={errors.email?.message} />
        <TextField label="Password" type="password" autoComplete="current-password" {...register("password")} error={errors.password?.message} />
        <InlineError message={error} />
        <button className="btn btn--primary btn--block" disabled={isSubmitting}>{isSubmitting ? "Signing in…" : "Sign in"}</button>
      </form>
      <p className="small" style={{ marginTop: "1rem" }}><Link to="/forgot-password">Forgot your password?</Link></p>
      <p className="small">New here? <Link to="/register" state={state}>Create an account</Link></p>
    </AuthShell>
  );
}
