import { useState } from "react";
import { publicImageUrl } from "@/utils/storage";

/** Real photo when available; otherwise a quiet panel with the dish name (no fake food art). */
export function FoodImage({ path, alt, className = "" }: { path: string | null; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const src = publicImageUrl(path);
  if (!src || failed) return <div className={`food-img food-img--empty ${className}`} aria-label={alt}><span>{alt}</span></div>;
  return <img className={`food-img ${className}`} src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} />;
}
