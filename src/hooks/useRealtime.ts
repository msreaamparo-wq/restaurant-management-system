import { useEffect } from "react";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

/**
 * Subscribes to postgres_changes on a table and invalidates the given queries.
 * Realtime applies RLS, so a customer only receives events for their own rows.
 * An optional filter (e.g. "user_id=eq.<id>") narrows the stream further.
 * The channel is removed when the component unmounts.
 */
export function useRealtimeInvalidate(table: string, keys: QueryKey[], opts: { filter?: string; enabled?: boolean; onEvent?: () => void } = {}) {
  const qc = useQueryClient();
  const { filter, enabled = true, onEvent } = opts;
  const keyString = JSON.stringify(keys);
  useEffect(() => {
    if (!enabled) return;
    const channel = supabase
      .channel(`rt-${table}-${filter ?? "all"}-${Math.random().toString(36).slice(2, 8)}`)
      .on("postgres_changes", { event: "*", schema: "public", table, ...(filter ? { filter } : {}) }, () => {
        for (const k of JSON.parse(keyString) as QueryKey[]) void qc.invalidateQueries({ queryKey: k });
        onEvent?.();
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [table, filter, enabled, keyString, qc, onEvent]);
}
