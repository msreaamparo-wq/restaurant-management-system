import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { errorMessage } from "@/utils/errors";

export function Spinner({ label = "Loading" }: { label?: string }) {
  return <Loader2 className="spin" size={18} aria-label={label} />;
}

export function PageLoader() {
  return <div className="state state--center" role="status"><Spinner /> <span>Loading…</span></div>;
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="state">
      <p className="state__title">{title}</p>
      {children && <p className="muted">{children}</p>}
      {action && <div className="state__action">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="state state--error" role="alert">
      <p className="state__title">This section could not load.</p>
      <p className="muted">{errorMessage(error)}</p>
      {onRetry && <button className="btn btn--ghost" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function InlineError({ message }: { message?: string | null }) {
  if (!message) return null;
  return <p className="form-error" role="alert">{message}</p>;
}
