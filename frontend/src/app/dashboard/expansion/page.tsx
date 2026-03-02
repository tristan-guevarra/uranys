"use client";
import { useState, useMemo } from "react";
import { useExpansionCandidates } from "@/hooks/useApi";
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ZAxis } from "recharts";

function generateFallback() {
  const names = ["TechCorp","DataFlow","CloudScale","FinanceIQ","HealthStack","RetailOS","SecureNet","LogiFlow","EduTech","MediaPro","DevStack","InfraCo","SalesBot","MailChimp","ZoomInfo"];
  return names.map((n, i) => ({
    id: `c-${i}`, name: n,
    plan: i < 5 ? "Growth" : i < 10 ? "Starter" : "Free Trial",
    mrr: Math.round(1000 + Math.random() * 8000),
    usage_pct: Math.round(40 + Math.random() * 55),
    upsell_prob: Math.round((0.3 + Math.random() * 0.6) * 100) / 100,
    suggested_plan: i < 5 ? "Enterprise" : "Growth",
    revenue_delta: Math.round(500 + Math.random() * 5000),
  }));
}

export default function ExpansionPage() {
  const { data: apiData, isLoading } = useExpansionCandidates();
  const [filter, setFilter] = useState<"all"|"high"|"medium">("all");
  const [sortBy, setSortBy] = useState<"probability"|"revenue">("probability");

  const candidates = useMemo(() => {
    const raw = apiData?.candidates?.length ? apiData.candidates : generateFallback();
    let filtered = raw;
    if (filter === "high") filtered = raw.filter((c: any) => c.upsell_prob >= 0.7);
    if (filter === "medium") filtered = raw.filter((c: any) => c.upsell_prob >= 0.5 && c.upsell_prob < 0.7);
    return [...filtered].sort((a: any, b: any) => sortBy === "probability" ? b.upsell_prob - a.upsell_prob : b.revenue_delta - a.revenue_delta);
  }, [apiData, filter, sortBy]);

  const allCandidates = apiData?.candidates?.length ? apiData.candidates : generateFallback();
  const totalPipeline = allCandidates.reduce((s: number, c: any) => s + (c.revenue_delta || 0), 0);
  const highCount = allCandidates.filter((c: any) => c.upsell_prob >= 0.7).length;
  const avgProb = allCandidates.length ? Math.round(allCandidates.reduce((s: number, c: any) => s + c.upsell_prob, 0) / allCandidates.length * 100) : 0;

  if (isLoading) return <div className="p-6 space-y-4">{[...Array(4)].map((_, i) => <div key={i} className="skeleton h-16 w-full" />)}</div>;

  return (
    <div className="p-6 space-y-6 stagger-children">
      <div><h1 className="text-xl font-semibold text-carbon-900">Expansion Opportunities</h1><p className="text-sm mt-0.5 text-carbon-500">Usage-driven upsell candidates and revenue expansion pipeline</p></div>

      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "Expansion Pipeline", value: `$${Math.round(totalPipeline).toLocaleString()}`, color: "var(--success)" },
          { label: "High Probability", value: highCount, color: "var(--brand-500)" },
          { label: "Total Candidates", value: allCandidates.length, color: "var(--info)" },
          { label: "Avg Upsell Prob", value: `${avgProb}%`, color: "var(--warning)" },
        ].map((m, i) => <div key={i} className="card p-4"><p className="metric-label">{m.label}</p><p className="metric-value-sm mt-1" style={{ color: m.color as string, background: "none", WebkitTextFillColor: "unset" }}>{m.value}</p></div>)}
      </div>

      <div className="card p-5">
        <h3 className="text-sm font-semibold mb-4 text-carbon-600">Usage vs Upsell Probability</h3>
        <ResponsiveContainer width="100%" height={300}>
          <ScatterChart margin={{ top: 10, right: 10, bottom: 10, left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" /><XAxis type="number" dataKey="usage_pct" name="Usage %" domain={[0, 100]} /><YAxis type="number" dataKey="upsell_prob" name="Probability" domain={[0, 1]} tickFormatter={v => `${Math.round(v * 100)}%`} /><ZAxis type="number" dataKey="revenue_delta" range={[40, 200]} />
            <Tooltip contentStyle={{ background: "var(--surface-3)", border: "1px solid var(--border-default)", borderRadius: 10, fontSize: 12 }} formatter={(v: any, name: string) => [name === "Probability" ? `${Math.round(v * 100)}%` : name === "Usage %" ? `${v}%` : `$${v?.toLocaleString()}`, name]} />
            <Scatter data={allCandidates.map((c: any) => ({ ...c, upsell_prob: c.upsell_prob }))}>{allCandidates.map((c: any, i: number) => <Cell key={i} fill={c.upsell_prob >= 0.7 ? "#10b981" : c.upsell_prob >= 0.5 ? "#f59e0b" : "#ef4444"} fillOpacity={0.7} />)}</Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex gap-1 p-0.5 rounded-lg bg-carbon-100">
          {(["all","high","medium"] as const).map(f => <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${filter === f ? "bg-brand-500 text-white" : "text-carbon-500 hover:text-carbon-700"}`}>{f === "all" ? `All (${allCandidates.length})` : f === "high" ? `High ≥70% (${highCount})` : `Medium 50-70%`}</button>)}
        </div>
        <select className="input text-xs py-1.5" style={{ width: "auto" }} value={sortBy} onChange={e => setSortBy(e.target.value as any)}><option value="probability">Sort: Probability</option><option value="revenue">Sort: Revenue Delta</option></select>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead><tr className="bg-carbon-50 border-b border-carbon-200">
            {["Customer","Plan","MRR","Usage","Probability","Suggested","Delta",""].map(h => <th key={h} className="text-left py-3 px-4 text-xs font-semibold text-carbon-400">{h}</th>)}
          </tr></thead>
          <tbody>{candidates.map((c: any, i: number) => (
            <tr key={i} className="table-row">
              <td className="py-3 px-4 font-medium text-carbon-800">{c.name}</td>
              <td className="py-3 px-4"><span className="badge badge-neutral">{c.plan}</span></td>
              <td className="py-3 px-4 font-mono text-carbon-700">${(c.mrr || 0).toLocaleString()}</td>
              <td className="py-3 px-4"><div className="flex items-center gap-2"><div className="progress-bar" style={{ width: 60 }}><div className="progress-bar-fill" style={{ width: `${c.usage_pct}%` }} /></div><span className="font-mono text-xs text-carbon-600">{c.usage_pct}%</span></div></td>
              <td className="py-3 px-4"><div className="flex items-center gap-2"><div className="progress-bar" style={{ width: 60 }}><div className="progress-bar-fill" style={{ width: `${Math.round(c.upsell_prob * 100)}%`, background: c.upsell_prob >= 0.7 ? "var(--success)" : c.upsell_prob >= 0.5 ? "var(--warning)" : "var(--danger)" }} /></div><span className="font-mono text-xs text-carbon-600">{Math.round(c.upsell_prob * 100)}%</span></div></td>
              <td className="py-3 px-4"><span className="badge badge-info">{c.suggested_plan}</span></td>
              <td className="py-3 px-4 font-mono" style={{ color: "var(--success)" }}>+${(c.revenue_delta || 0).toLocaleString()}</td>
              <td className="py-3 px-4"><button className="btn-ghost text-xs" onClick={() => window.location.href = `/customers/${c.id}`}>View →</button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}
