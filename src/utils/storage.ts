import { supabase } from "@/lib/supabase";

/** Public buckets: returns a URL. Absolute URLs (e.g. seeded stock photos) pass through. */
export function publicImageUrl(path: string | null | undefined, bucket = "product-images"): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export function validateUpload(file: File, types = IMAGE_TYPES): string | null {
  if (!types.includes(file.type)) return "Use a JPG, PNG or WebP image.";
  if (file.size > MAX_UPLOAD_BYTES) return "The file must be 5 MB or smaller.";
  return null;
}

export function fileExt(file: File): string {
  const fromName = file.name.split(".").pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) return fromName;
  return file.type.split("/")[1] ?? "bin";
}
