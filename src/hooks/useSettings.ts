import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchSettings } from "@/services/settings";

export function useSettings() {
  const q = useQuery({ queryKey: ["settings"], queryFn: fetchSettings, staleTime: 5 * 60_000 });
  const name = q.data?.restaurant_name;
  useEffect(() => { if (name) document.title = name; }, [name]);
  return q;
}
