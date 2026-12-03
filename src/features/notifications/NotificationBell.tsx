import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bell } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/AuthProvider";
import { fetchNotifications, markRead } from "@/services/notifications";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { timeAgo } from "@/utils/format";

export function NotificationBell() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const key = ["notifications", user?.id];
  const { data = [] } = useQuery({ queryKey: key, queryFn: () => fetchNotifications(user!.id), enabled: !!user });
  useRealtimeInvalidate("notifications", [key], { filter: user ? `user_id=eq.${user.id}` : undefined, enabled: !!user });
  const read = useMutation({ mutationFn: markRead, onSuccess: () => qc.invalidateQueries({ queryKey: key }) });
  const unread = data.filter((n) => !n.read_at);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  if (!user) return null;
  return (
    <div className="notif" ref={box}>
      <button className="icon-btn" aria-label={`Notifications, ${unread.length} unread`}
        aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Bell size={18} />
      </button>
      {unread.length > 0 && <span className="notif__dot" aria-hidden />}
      {open && (
        <div className="notif__panel" role="dialog" aria-label="Notifications">
          <div className="notif__head">
            <span>Notifications</span>
            {unread.length > 0 && (
              <button className="btn btn--link small" onClick={() => read.mutate(unread.map((n) => n.id))}>Mark all as read</button>
            )}
          </div>
          {data.length === 0 && <p className="muted small" style={{ padding: "1rem" }}>Updates about your orders and bookings appear here.</p>}
          {data.map((n) => (
            <Link key={n.id} to={n.link ?? "#"} className={`notif__item ${n.read_at ? "" : "unread"}`}
              onClick={() => { if (!n.read_at) read.mutate([n.id]); setOpen(false); }}>
              <strong>{n.title}</strong>
              <span className="muted">{n.message}</span>
              <div className="small muted">{timeAgo(n.created_at)}</div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
