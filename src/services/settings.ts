import { supabase } from "@/lib/supabase";
import type { RestaurantSettings } from "@/types/database";

export async function fetchSettings(): Promise<RestaurantSettings> {
  const { data, error } = await supabase.from("restaurant_settings").select("*").eq("id", 1).single();
  if (error) throw error;
  return data as RestaurantSettings;
}

export async function updateSettings(patch: Partial<RestaurantSettings>) {
  const { id: _id, currency_code: _c, ...rest } = patch;
  const { error } = await supabase.from("restaurant_settings").update(rest).eq("id", 1);
  if (error) throw error;
}

export async function uploadRestaurantAsset(file: File, kind: "logo" | "hero"): Promise<string> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "png";
  const path = `${kind}/${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("restaurant-assets").upload(path, file, { contentType: file.type });
  if (error) throw error;
  return path;
}
