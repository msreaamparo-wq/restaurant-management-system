import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/AuthProvider";
import { submitGcashProof } from "@/services/payments";
import { TextField } from "@/components/forms/Field";
import { InlineError } from "@/components/common/States";
import { useToast } from "@/components/common/Toast";
import { validateUpload } from "@/utils/storage";
import { errorMessage } from "@/utils/errors";

const PROOF_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export function GcashProofForm({ orderId }: { orderId: string }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [ref, setRef] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^[A-Za-z0-9-]{4,40}$/.test(ref.trim())) { setError("Enter the reference number from your GCash receipt."); return; }
    if (!file) { setError("Attach a screenshot of the receipt."); return; }
    const bad = validateUpload(file, PROOF_TYPES);
    if (bad) { setError(bad); return; }
    setBusy(true);
    try {
      await submitGcashProof(user!.id, orderId, ref.trim(), file);
      toast("Receipt sent. Staff will check it shortly.");
      await qc.invalidateQueries({ queryKey: ["order", orderId] });
    } catch (err) {
      setError(errorMessage(err));
    } finally { setBusy(false); }
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      <TextField label="GCash reference number" name="reference" inputMode="numeric" value={ref} onChange={(e) => setRef(e.target.value)} />
      <label className="field">
        <span className="field__label">Receipt screenshot</span>
        <input type="file" accept={PROOF_TYPES.join(",")} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <span className="field__hint">JPG, PNG, WebP or PDF, up to 5 MB. Only you and restaurant staff can see it.</span>
      </label>
      <InlineError message={error} />
      <button className="btn btn--primary" disabled={busy}>{busy ? "Uploading…" : "Send receipt"}</button>
    </form>
  );
}
