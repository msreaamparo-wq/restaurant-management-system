import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchSalesReport } from "@/services/admin";
import { useSettings } from "@/hooks/useSettings";
import { BarChart } from "@/features/admin/BarChart";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorState, PageLoader } from "@/components/common/States";
import { manilaToday, money, orderStatusLabel } from "@/utils/format";
import type { OrderStatus } from "@/types/database";

const PRESETS = [
  { label: "Today", from: () => manilaToday(), to: () => manilaToday() },
  { label: "7 days", from: () => manilaToday(-6), to: () => manilaToday() },
  { label: "30 days", from: () => manilaToday(-29), to: () => manilaToday() },
  { label: "This month", from: () => manilaToday().slice(0, 8) + "01", to: () => manilaToday() },
];

function toCsv(rows: (string | number)[][]) {
  return rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
}

export default function AdminReports() {
  const { data: s } = useSettings();
  const cur = s?.currency_code;
  const [from, setFrom] = useState(manilaToday(-6));
  const [to, setTo] = useState(manilaToday());
  const q = useQuery({ queryKey: ["admin-report", from, to], queryFn: () => fetchSalesReport(from, to), enabled: from <= to });

  const download = () => {
    if (!q.data) return;
    const csv = toCsv([["Date", "Revenue", "Orders"], ...q.data.daily.map((d) => [d.day, d.revenue, d.orders]), [], ["Product", "Qty", "Revenue"], ...q.data.best_sellers.map((b) => [b.name, b.quantity, b.revenue])]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `sales-${from}-to-${to}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <PageHeader title="Reports" actions={<button className="btn btn--ghost btn--sm" onClick={download} disabled={!q.data}>Download CSV</button>}>
        Revenue counts completed orders. Dates are in Philippine time.
      </PageHeader>
      <div className="filters">
        <div className="tabs" role="group" aria-label="Quick range">
          {PRESETS.map((p) => <button key={p.label} className="tab" aria-pressed={from === p.from() && to === p.to()} onClick={() => { setFrom(p.from()); setTo(p.to()); }}>{p.label}</button>)}
        </div>
        <label className="field"><span className="field__label">From</span><input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="field"><span className="field__label">To</span><input type="date" value={to} min={from} max={manilaToday()} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      {q.isLoading ? <PageLoader /> : q.error ? <ErrorState error={q.error} onRetry={q.refetch} /> : q.data && (
        <>
          <div className="figures">
            <div className="figure"><div className="figure__label">Revenue</div><div className="figure__value">{money(q.data.revenue, cur)}</div></div>
            <div className="figure"><div className="figure__label">Completed orders</div><div className="figure__value">{q.data.orders_completed}</div></div>
            <div className="figure"><div className="figure__label">Average order</div><div className="figure__value">{money(q.data.average_order, cur)}</div></div>
            <div className="figure"><div className="figure__label">Cancelled / rejected</div><div className="figure__value">{q.data.orders_cancelled}</div></div>
          </div>
          <div className="panel"><h2 className="panel__title">Daily revenue</h2><BarChart rows={q.data.daily} currency={cur} /></div>
          <div className="grid-2" style={{ marginTop: "1rem" }}>
            <div className="panel">
              <h2 className="panel__title">Best-selling items</h2>
              {q.data.best_sellers.length === 0 ? <p className="small muted">No completed orders in this range.</p> : (
                <table className="data"><thead><tr><th>Item</th><th className="num">Sold</th><th className="num">Revenue</th></tr></thead>
                  <tbody>{q.data.best_sellers.map((b) => <tr key={b.name}><td>{b.name}</td><td className="num">{b.quantity}</td><td className="num">{money(b.revenue, cur)}</td></tr>)}</tbody></table>
              )}
            </div>
            <div className="panel">
              <h2 className="panel__title">Orders by status</h2>
              {Object.entries(q.data.by_status).map(([k, v]) => <div key={k} className="summary-line small"><span>{orderStatusLabel[k as OrderStatus]}</span><span>{v}</span></div>)}
              <h2 className="panel__title" style={{ marginTop: "1rem" }}>Revenue by payment</h2>
              {Object.entries(q.data.by_payment).map(([k, v]) => <div key={k} className="summary-line small"><span>{k === "gcash" ? "GCash" : "Cash"}</span><span>{money(Number(v), cur)}</span></div>)}
              <h2 className="panel__title" style={{ marginTop: "1rem" }}>Completed by type</h2>
              {Object.entries(q.data.by_type).map(([k, v]) => <div key={k} className="summary-line small"><span>{k}</span><span>{v}</span></div>)}
            </div>
          </div>
        </>
      )}
    </>
  );
}
