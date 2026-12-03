import { useRef, type PointerEvent } from "react";

/** Two photos layered in depth. Follows the pointer slightly (fine pointers only,
 *  never with reduced motion) so the layers separate like a real stack of prints. */
export function TiltStack({ back, front, backAlt, frontAlt }: { back: string; front: string; backAlt: string; frontAlt: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = ref.current!.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    ref.current!.style.setProperty("--rx", `${(-y * 10).toFixed(2)}deg`);
    ref.current!.style.setProperty("--ry", `${(x * 14).toFixed(2)}deg`);
  };
  const leave = () => { ref.current?.style.setProperty("--rx", "0deg"); ref.current?.style.setProperty("--ry", "0deg"); };
  return (
    <div className="tilt" ref={ref} onPointerMove={move} onPointerLeave={leave}>
      <div className="tilt__inner">
        <img className="tilt__back" src={back} alt={backAlt} loading="lazy" />
        <img className="tilt__front" src={front} alt={frontAlt} loading="lazy" />
      </div>
    </div>
  );
}
