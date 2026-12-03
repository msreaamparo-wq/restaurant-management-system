import { useEffect, useRef, useState, type ReactNode } from "react";

interface Props {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  tone?: "danger" | "primary";
  requireNote?: boolean;
  notePlaceholder?: string;
  busy?: boolean;
  onConfirm: (note: string) => void;
  onCancel: () => void;
}

/** Accessible confirmation built on <dialog>. Used for every destructive action. */
export function ConfirmDialog({ open, title, children, confirmLabel, tone = "primary", requireNote, notePlaceholder, busy, onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [note, setNote] = useState("");
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { setNote(""); d.showModal(); }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="dialog" onCancel={(e) => { e.preventDefault(); onCancel(); }}>
      <h2 className="dialog__title">{title}</h2>
      {children && <div className="dialog__body">{children}</div>}
      {requireNote && (
        <label className="field">
          <span className="field__label">Reason</span>
          <textarea rows={3} value={note} placeholder={notePlaceholder} onChange={(e) => setNote(e.target.value)} />
        </label>
      )}
      <div className="dialog__actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={busy}>Keep as is</button>
        <button type="button" className={`btn ${tone === "danger" ? "btn--danger" : "btn--primary"}`}
          disabled={busy || (requireNote && note.trim().length < 3)} onClick={() => onConfirm(note.trim())}>
          {busy ? "Working…" : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
