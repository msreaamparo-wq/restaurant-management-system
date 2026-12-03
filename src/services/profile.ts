import { supabase } from "@/lib/supabase";
import type { Profile } from "@/types/database";

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

export async function updateMyProfile(userId: string, input: { full_name: string; phone: string | null }) {
  const { error } = await supabase.from("profiles").update(input).eq("id", userId);
  if (error) throw error;
}
