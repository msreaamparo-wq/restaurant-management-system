import { useCallback, useEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Product } from "@/types/database";
import { publicImageUrl } from "@/utils/storage";
import { money } from "@/utils/format";

/**
 * A 3D "lazy Susan": the restaurant's dishes sit on a tilted, turning table,
 * the way shared plates come round at a Filipino family table.
 * Drag (or use the arrow buttons / arrow keys) to turn it; tap a plate to open it.
 * Auto-turns gently; stops on hover, focus, drag, or prefers-reduced-motion.
 */
export function LazySusan({ products, currency }: { products: Product[]; currency?: string }) {
  const n = products.length;
  const step = 360 / Math.max(n, 1);
  const [angle, setAngle] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [paused, setPaused] = useState(false);
  const drag = useRef<{ x: number; start: number; moved: boolean } | null>(null);
  const justDragged = useRef(false);
  const reduced = useRef(typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const front = n ? ((Math.round(-angle / step) % n) + n) % n : 0;
  const turn = useCallback((dir: 1 | -1) => setAngle((a) => Math.round(a / step) * step - dir * step), [step]);

  useEffect(() => {
    if (reduced.current || paused || dragging || n < 2) return;
    const t = window.setInterval(() => turn(1), 3800);
    return () => window.clearInterval(t);
  }, [paused, dragging, n, turn]);

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { x: e.clientX, start: angle, moved: false };
    setDragging(true);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    if (Math.abs(dx) > 4 && !drag.current.moved) {
      drag.current.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (drag.current.moved) setAngle(drag.current.start + dx * 0.45);
  };
  const onUp = () => {
    if (drag.current?.moved) {
      setAngle((a) => Math.round(a / step) * step);
      justDragged.current = true;
      window.setTimeout(() => { justDragged.current = false; }, 0);
    }
    drag.current = null;
    setDragging(false);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); turn(1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); turn(-1); }
  };

  if (!n) return null;
  const current = products[front];

  return (
    <div className="susan" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className="susan__stage" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        role="group" aria-roledescription="carousel" aria-label="Dishes on the turning table" tabIndex={0} onKeyDown={onKey}>
        <div className="susan__table">
          <div className={`susan__disc ${dragging ? "is-dragging" : ""}`} style={{ transform: `rotateZ(${angle}deg)` }}>
            <div className="susan__grain" aria-hidden />
            <div className="susan__hub" aria-hidden />
            {products.map((p, i) => {
              const src = publicImageUrl(p.image_path);
              return (
                <Link key={p.id} to={`/menu/${p.slug}`} draggable={false}
                  className={`susan__seat ${i === front ? "is-front" : ""}`}
                  style={{ transform: `rotateZ(${i * step}deg) translateY(var(--susan-r)) rotateZ(${-(i * step) - angle}deg)` }}
                  onClick={(e) => { if (justDragged.current) e.preventDefault(); }}
                  tabIndex={i === front ? 0 : -1} aria-label={`${p.name}, ${money(p.price, currency)}`}>
                  <span className="susan__plate">
                    {src ? <img src={src} alt="" draggable={false} loading={i < 4 ? "eager" : "lazy"} /> : <span className="susan__empty">{p.name}</span>}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      <div className="susan__caption" aria-live="polite">
        <button className="susan__arrow" onClick={() => turn(-1)} aria-label="Previous dish"><ChevronLeft size={18} /></button>
        <Link to={`/menu/${current.slug}`} className="susan__dish">
          <span className="susan__name">{current.name}</span>
          <span className="susan__price">{money(current.price, currency)}</span>
        </Link>
        <button className="susan__arrow" onClick={() => turn(1)} aria-label="Next dish"><ChevronRight size={18} /></button>
      </div>
    </div>
  );
}
