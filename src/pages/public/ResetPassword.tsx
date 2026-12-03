import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/features/auth/AuthProvider";
import { resetSchema } from "@/features/auth/schemas";
import { AuthShell } from "@/features/auth/AuthShell";
import { TextField } from "@/components/forms/Field";
import { InlineError, PageLoader } from "@/components/common/States";

/** Landing page for password-reset AND staff-invitation links. */
export default function ResetPassword() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema) });
  if (loading) return <PageLoader />;
  if (!session) {
    return <AuthShell><h1>Link expired</h1><p>Request a new link to set your password.</p><Link className="btn btn--primary" to="/forgot-password">Request a new link</Link></AuthShell>;
  }
  const onSubmit = async ({ password }: { password: string }) => {
    const { error: err } = await supabase.auth.updateUser({ password });
    if (err) { setError(err.message); return; }
    navigate("/login", { replace: true });
  };
  return (
    <AuthShell>
      <h1>Choose a password</h1>
      <form className="form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <TextField label="New password" type="password" autoComplete="new-password" {...register("password")} error={errors.password?.message} />
        <TextField label="Confirm password" type="password" autoComplete="new-password" {...register("confirm")} error={errors.confirm?.message} />
        <InlineError message={error} />
        <button className="btn btn--primary btn--block" disabled={isSubmitting}>Save password</button>
      </form>
    </AuthShell>
  );
}
