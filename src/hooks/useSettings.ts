import { useQuery } from "@tanstack/react-query";
import { fetchSettings } from "@/services/settings";

export function useSettings() {
  return useQuery({ queryKey: ["settings"], queryFn: fetchSettings, staleTime: 5 * 60_000 });
}
