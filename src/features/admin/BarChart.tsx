import { money } from "@/utils/format";

/** Simple accessible bar chart from real report rows (no chart library needed). */
export function BarChart({ rows, currency }: { rows: { day: string; revenue: number; orders: number }[]; currency?: string }) {
  const max = Math.max(1, ...rows.map((r) => Number(r.revenue)));
  if (!rows.length) return null;
  const label = (d: string) => new Date(`${d}T12:00:00+08:00`).toLocaleDateString("en-PH", { month: "short", day: "numeric" });
  return (
    <figure style={{ margin: 0 }}>
      <div className="bars" role="img" aria-label={`Revenue per day from ${label(rows[0].day)} to ${label(rows[rows.length - 1].day)}`}>
        {rows.map((r) => (
          <div key={r.day} className="bars__col" title={`${label(r.day)}: ${money(r.revenue, currency)} · ${r.orders} orders`}>
            <div className="bars__bar" style={{ height: `${(Number(r.revenue) / max) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="bars__axis"><span>{label(rows[0].day)}</span><span>Peak {money(max, currency)}</span><span>{label(rows[rows.length - 1].day)}</span></div>
    </figure>
  );
}
