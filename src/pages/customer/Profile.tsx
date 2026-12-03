import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "@/features/auth/AuthProvider";
import { updateMyProfile } from "@/services/profile";
import { supabase } from "@/lib/supabase";
import { TextField } from "@/components/forms/Field";
import { InlineError } from "@/components/common/States";
import { PageHeader } from "@/components/common/PageHeader";
import { useToast } from "@/components/common/Toast";
import { phoneSchema } from "@/features/auth/schemas";
import { errorMessage } from "@/utils/errors";

const schema = z.object({ full_name: z.string().trim().min(2, "Enter your name").max(120), phone: phoneSchema });

export default function Profile() {
  const { user, profile, refreshProfile } = useAuth();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [pw, setPw] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema), values: { full_name: profile?.full_name ?? "", phone: profile?.phone ?? "" },
  });

  const onSubmit = async (v: z.infer<typeof schema>) => {
    setError(null);
    try { await updateMyProfile(user!.id, v); await refreshProfile(); toast("Profile saved"); }
    catch (e) { setError(errorMessage(e)); }
  };
  const changePassword = async () => {
    if (pw.length < 8) { toast("Use at least 8 characters", "bad"); return; }
    const { error: err } = await supabase.auth.updateUser({ password: pw });
    if (err) toast(err.message, "bad"); else { setPw(""); toast("Password changed"); }
  };

  return (
    <div style={{ maxWidth: 560 }}>
      <PageHeader title="Profile">{profile?.email}</PageHeader>
      <form className="form panel" onSubmit={handleSubmit(onSubmit)} noValidate>
        <TextField label="Full name" {...register("full_name")} error={errors.full_name?.message} />
        <TextField label="Mobile number" type="tel" {...register("phone")} error={errors.phone?.message} />
        <InlineError message={error} />
        <button className="btn btn--primary" disabled={isSubmitting}>Save profile</button>
      </form>
      <div className="form panel">
        <TextField label="New password" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        <button type="button" className="btn btn--ghost" onClick={changePassword}>Change password</button>
      </div>
    </div>
  );
}
