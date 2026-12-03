import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { supabase } from "@/lib/supabase";
import { forgotSchema } from "@/features/auth/schemas";
import { AuthShell } from "@/features/auth/AuthShell";
import { TextField } from "@/components/forms/Field";

export default function ForgotPassword() {
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof forgotSchema>>({ resolver: zodResolver(forgotSchema) });
  const onSubmit = async ({ email }: { email: string }) => {
    await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
    setSent(true); // same message whether or not the account exists
  };
  return (
    <AuthShell>
      <h1>Reset your password</h1>
      {sent ? (
        <p>If an account exists for that email, a reset link is on its way. The link opens a page where you choose a new password.</p>
      ) : (
        <form className="form" onSubmit={handleSubmit(onSubmit)} noValidate>
          <TextField label="Email" type="email" autoComplete="email" {...register("email")} error={errors.email?.message} />
          <button className="btn btn--primary btn--block" disabled={isSubmitting}>{isSubmitting ? "Sending…" : "Send reset link"}</button>
        </form>
      )}
      <p className="small" style={{ marginTop: "1rem" }}><Link to="/login">Back to sign in</Link></p>
    </AuthShell>
  );
}
