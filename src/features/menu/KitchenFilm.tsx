import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { Play } from "lucide-react";

export interface Chapter { key: string; label: string; title: string; line: string; image: string }

const u = (id: string, w = 2000) => `https://images.unsplash.com/photo-${id}?w=${w}&q=80`;

/** The day of the kitchen, told in six scenes. */
export const CHAPTERS: Chapter[] = [
  { key: "market", label: "Market", title: "A cold grill, a full market.", line: "Six in the morning. Calamansi, eggplant, pork belly, picked by hand.", image: u("1488459716781-31db52582fe9") },
  { key: "prep", label: "Prep", title: "Then the knives come out.", line: "Garlic for the adobo, vinegar for the kinilaw, annatto for the inasal.", image: u("1556910103-1c02745aae4d") },
  { key: "fire", label: "Fire", title: "The coals take an hour.", line: "Liempo and inasal go on once the charcoal turns white.", image: u("1555939594-58d7cb561ad1") },
  { key: "plate", label: "Plate", title: "Every plate leaves hot.", line: "Cooked when you order, not before.", image: u("1414235077428-338989a2e8c0") },
  { key: "table", label: "Table", title: "Shared, the way it should be.", line: "Big plates in the middle. Rice for everyone.", image: u("1504674900247-0877df9cc836") },
  { key: "evening", label: "Evening", title: "Your table is ready.", line: "Order for pickup or delivery, or come and sit with us.", image: u("1517248135467-4c7edcad34c4") },
];

/**
 * Full-screen hero told as a short film. Each scene sits at its own depth; moving
 * between scenes dollies the camera forward through them (CSS 3D, no video).
 * "Light the grill" plays the day through; the chapter rail jumps to any scene.
 */
export function KitchenFilm({ heroOverride, restaurantName, orderLabel, showReserve }: {
  heroOverride?: string | null; restaurantName: string; orderLabel: string; showReserve: boolean;
}) {
  const chapters = useMemo(() => (heroOverride ? CHAPTERS.map((c, i) => (i === 0 ? { ...c, image: heroOverride } : c)) : CHAPTERS), [heroOverride]);
  const last = chapters.length - 1;
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const reduced = useRef(typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const go = useCallback((i: number) => { setPlaying(false); setCurrent(Math.max(0, Math.min(last, i))); }, [last]);

  useEffect(() => {
    if (!playing) return;
    if (current >= last) { setPlaying(false); return; }
    const t = window.setTimeout(() => setCurrent((c) => c + 1), reduced.current ? 1200 : 2600);
    return () => window.clearTimeout(t);
  }, [playing, current, last]);

  // Preload every scene so the dolly never reveals a blank frame.
  useEffect(() => { chapters.forEach((c) => { const img = new Image(); img.src = c.image; }); }, [chapters]);

  const look = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || reduced.current || !stage.current) return;
    const r = stage.current.getBoundingClientRect();
    stage.current.style.setProperty("--lx", `${(((e.clientX - r.left) / r.width) - 0.5) * 4}deg`);
    stage.current.style.setProperty("--ly", `${(((e.clientY - r.top) / r.height) - 0.5) * -3}deg`);
  };

  const ch = chapters[current];
  return (
    <section className="film" aria-label={`${restaurantName}: from market to table`} onPointerMove={look}>
      <div className="film__stage" ref={stage}>
        <div className="film__camera">
          {chapters.map((c, i) => {
            const d = i - current; // >0 ahead of the camera, <0 already passed
            return (
              <div key={c.key} className={`film__scene ${d === 0 ? "is-current" : ""}`} aria-hidden={d !== 0}
                style={{
                  transform: `translateZ(${d > 0 ? -520 * Math.min(d, 2) : d < 0 ? 300 : 0}px)`,
                  visibility: d < -1 || d > 2 ? "hidden" : "visible",
                  opacity: d < 0 ? 0 : d === 0 ? 1 : d === 1 ? 0.35 : 0,
                  zIndex: 10 - Math.abs(d),
                }}>
                <img src={c.image} alt="" className="film__img" loading={i < 2 ? "eager" : "lazy"} />
              </div>
            );
          })}
        </div>
        <div className="film__shade" aria-hidden />
      </div>

      <div className="film__copy wrap">
        <h1 key={ch.key} className="film__title">{ch.title}</h1>
        <p className="film__line">{current === 0 ? `${restaurantName}. ${ch.line}` : ch.line}</p>
        <div className="row film__actions">
          {current < last ? (
            <>
              {!playing && <button className="btn btn--accent" onClick={() => setPlaying(true)}><Play size={16} /> {current === 0 ? "Light the grill" : "Keep watching"}</button>}
              {playing && <button className="btn btn--ghost film__ghost" onClick={() => setPlaying(false)}>Pause</button>}
              <button className="btn btn--link film__skip" onClick={() => go(last)}>Skip to dinner</button>
            </>
          ) : (
            <>
              <Link className="btn btn--accent" to="/menu">{orderLabel}</Link>
              {showReserve && <Link className="btn btn--ghost film__ghost" to="/reservations/new">Reserve a table</Link>}
              <button className="btn btn--link film__skip" onClick={() => go(0)}>Watch again</button>
            </>
          )}
        </div>
      </div>

      <nav className="film__rail wrap" aria-label="Scenes">
        <span className="film__now" aria-live="polite">{ch.label}</span>
        <ol>
          {chapters.map((c, i) => (
            <li key={c.key}>
              <button className={i === current ? "is-on" : i < current ? "is-past" : ""} aria-current={i === current ? "step" : undefined}
                onClick={() => go(i)}>{c.label}</button>
            </li>
          ))}
        </ol>
        <div className="film__progress" aria-hidden><span style={{ width: `${(current / last) * 100}%` }} /></div>
      </nav>
    </section>
  );
}
