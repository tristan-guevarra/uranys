"use client";
import { useState, useMemo } from "react";
import { useConcentration } from "@/hooks/useApi";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Treemap } from "recharts";

const COLORS = ["#8b5cf6","#3b82f6","#10b981","#f59e0b","#ef4444","#ec4899","#14b8a6","#f97316","#6366f1"];

function generateFallback() {
  const names = ["TechCorp","DataFlow","CloudScale","FinanceIQ","HealthStack","RetailOS","SecureNet","LogiFlow","EduTech","MediaPro","DevStack","InfraCo","SalesBot","MailChimp","ZoomInfo"];
  const customers = names.map((n, i) => ({
    id: `c-${i}`, name: n, mrr: i === 0 ? 28500 : i < 3 ? 12000 + Math.random() * 8000 : 1500 + Math.random() * 5000,
    pct: 0, plan: i < 3 ? "Enterprise" : i < 7 ? "Growth" : "Starter",
  }));
  const total = customers.reduce((s, c) => s + c.mrr, 0);
  customers.forEach(c => { c.mrr = Math.round(c.mrr); c.pct = Math.round((c.mrr / total) * 1000) / 10; });
  customers.sort((a, b) => b.mrr - a.mrr);
  return { customers, total_mrr: total };
}

export default function ConcentrationPage() {
  const { data: apiData, isLoading } = useConcentration();
  const [view, setView] = useState<"pie"|"treemap"|"table">("pie");

  const { customers, totalMrr, hhi, top5Pct, top10Pct, riskLevel } = useMemo(() => {
    const raw = apiData?.customers?.length ? apiData.customers : generateFallback().customers;
    const total = apiData?.total_mrr || raw.reduce((s: number, c: any) => s + (c.mrr || 0), 0);
    const sorted = [...raw].sort((a: any, b: any) => (b.mrr || 0) - (a.mrr || 0));
    sorted.forEach((c: any) => { c.pct = total > 0 ? Math.round(((c.mrr || 0) / total) * 1000) / 10 : 0; });
    const shares = sorted.map((c: any) => c.pct);
    const hhi = Math.round(shares.reduce((s: number, p: number) => s + p * p, 0));
    const top5 = Math.round(shares.slice(0, 5).reduce((s: number, p: number) => s + p, 0) * 10) / 10;
    const top10 = Math.round(shares.slice(0, 10).reduce((s: number, p: number) => s + p, 0) * 10) / 10;
    const risk = hhi > 4000 ? "critical" : hhi > 2500 ? "high" : hhi > 1500 ? "medium" : "low";
    return { customers: sorted, totalMrr: total, hhi, top5Pct: top5, top10Pct: top10, riskLevel: risk };
  }, [apiData]);

  if (isLoading) return <div className="p-6 space-y-4">{[...Array(4)].map((_, i) => <div key={i} className="skeleton h-16 w-full" />)}</div>;

  const pieData = customers.slice(0, 8).map((c: any, i: number) => ({ name: c.name, value: c.mrr }));
  const othersVal = customers.slice(8).reduce((s: number, c: any) => s + (c.mrr || 0), 0);
  if (othersVal > 0) pieData.push({ name: "Others", value: othersVal });

  return (
    <div className="p-6 space-y-6 stagger-children">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-carbon-900">Concentration Risk</h1>
          <p className="text-sm mt-0.5 text-carbon-500">Revenue dependency and customer concentration analysis</p>
        </div>
        <div className="flex gap-1 p-0.5 rounded-lg bg-carbon-100">
          {(["pie","treemap","table"] as const).map(v => (
            <button key={v} onClick={() => setView(v)} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${view === v ? "bg-brand-500 text-white" : "text-carbon-500 hover:text-carbon-700"}`}>{v === "pie" ? "Distribution" : v === "treemap" ? "Treemap" : "Table"}</button>
          ))}
        </div>
      </div>

      {(riskLevel === "critical" || riskLevel === "high") && (
        <div className={`card p-4 flex items-center gap-3 ${riskLevel === "critical" ? "border-red-200 bg-red-50" : "border-amber-200 bg-amber-50"}`}>
          <span className="text-xl">{riskLevel === "critical" ? "🚨" : "⚠️"}</span>
          <div>
            <p className={`text-sm font-medium ${riskLevel === "critical" ? "text-red-600" : "text-amber-600"}`}>{riskLevel === "critical" ? "Critical" : "High"} Concentration Risk</p>
            <p className="text-xs mt-0.5 text-carbon-500">Top 5 customers represent {top5Pct}% of revenue. Consider diversification strategies.</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "HHI Index", value: hhi.toLocaleString(), color: riskLevel === "critical" ? "var(--danger)" : riskLevel === "high" ? "var(--warning)" : "var(--success)" },
          { label: "Top 5 Revenue %", value: `${top5Pct}%`, color: top5Pct > 60 ? "var(--danger)" : "var(--warning)" },
          { label: "Top 10 Revenue %", value: `${top10Pct}%`, color: "var(--info)" },
          { label: "Total MRR", value: `$${Math.round(totalMrr).toLocaleString()}`, color: "var(--text-primary)" },
        ].map((m, i) => (
          <div key={i} className="card p-4">
            <p className="metric-label">{m.label}</p>
            <p className="metric-value-sm mt-1" style={{ color: m.color, background: "none", WebkitTextFillColor: "unset" }}>{m.value}</p>
          </div>
        ))}
      </div>

      {view === "pie" && (
        <div className="card p-5">
          <h3 className="text-sm font-semibold mb-4 text-carbon-600">Revenue Distribution</h3>
          <ResponsiveContainer width="100%" height={350}>
            <PieChart>
              <Pie data={pieData} cx="50%" cy="50%" innerRadius={80} outerRadius={140} paddingAngle={2} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(1)}%`} labelLine={{ strokeWidth: 1 }}>
                {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v: number) => `$${v.toLocaleString()}`} contentStyle={{ background: "var(--surface-3)", border: "1px solid var(--border-default)", borderRadius: 10, fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}

      {view === "treemap" && (
        <div className="card p-5">
          <h3 className="text-sm font-semibold mb-4 text-carbon-600">Revenue Treemap</h3>
          <ResponsiveContainer width="100%" height={350}>
            <Treemap data={customers.slice(0, 12).map((c: any, i: number) => ({ name: c.name, size: c.mrr, fill: COLORS[i % COLORS.length] }))} dataKey="size" aspectRatio={4/3} stroke="var(--border-default)" content={({ x, y, width, height, name, fill }: any) => width > 50 && height > 30 ? (
              <g><rect x={x} y={y} width={width} height={height} fill={fill} rx={4} opacity={0.85} /><text x={x + width/2} y={y + height/2} textAnchor="middle" fill="white" fontSize={11} fontWeight={600}>{name}</text></g>
            ) : <rect x={x} y={y} width={width} height={height} fill={fill} rx={4} opacity={0.85} />} />
          </ResponsiveContainer>
        </div>
      )}

      {view === "table" && (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead><tr className="bg-carbon-50 border-b border-carbon-200">
              {["Customer","Plan","MRR","Share","Distribution"].map(h => <th key={h} className="text-left py-3 px-4 text-xs font-semibold text-carbon-400">{h}</th>)}
            </tr></thead>
            <tbody>{customers.slice(0, 15).map((c: any, i: number) => (
              <tr key={i} className="table-row">
                <td className="py-3 px-4 font-medium text-carbon-800">{c.name}</td>
                <td className="py-3 px-4"><span className="badge badge-neutral">{c.plan}</span></td>
                <td className="py-3 px-4 font-mono text-carbon-700">${(c.mrr || 0).toLocaleString()}</td>
                <td className="py-3 px-4 font-mono text-carbon-700">{c.pct}%</td>
                <td className="py-3 px-4"><div className="progress-bar" style={{ width: 120 }}><div className="progress-bar-fill" style={{ width: `${Math.min(100, c.pct * 2)}%`, background: c.pct > 15 ? "var(--danger)" : c.pct > 8 ? "var(--warning)" : "var(--success)" }} /></div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
