"use client";
import { useState, useEffect, useMemo } from "react";
import { useCohorts } from "@/hooks/useApi";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell, Legend } from "recharts";

const COHORT_COLORS = ["#8b5cf6","#3b82f6","#10b981","#f59e0b","#ef4444","#ec4899","#14b8a6","#f97316","#6366f1","#84cc16","#06b6d4","#e879f9"];

interface CohortRow { month: string; size: number; retention: number[]; }

function generateFallbackCohorts(): CohortRow[] {
  const months = ["Jan '25","Feb '25","Mar '25","Apr '25","May '25","Jun '25","Jul '25","Aug '25","Sep '25","Oct '25","Nov '25","Dec '25"];
  return months.map((m, i) => {
    const size = 40 + Math.floor(Math.random() * 30);
    const ret: number[] = [100];
    for (let j = 1; j <= 11 - i; j++) { ret.push(Math.round(ret[j-1] * (0.88 + Math.random() * 0.08))); }
    return { month: m, size, retention: ret };
  });
}

const segmentData = [
  { segment: "Enterprise", m1: 98, m3: 94, m6: 88, m12: 82 },
  { segment: "Growth", m1: 95, m3: 87, m6: 78, m12: 68 },
  { segment: "Starter", m1: 88, m3: 72, m6: 58, m12: 42 },
  { segment: "Free Trial", m1: 72, m3: 48, m6: 32, m12: 18 },
];

export default function CohortsPage() {
  const { data: apiData, isLoading } = useCohorts();
  const [view, setView] = useState<"heatmap"|"curves"|"segments">("heatmap");
  const [segmentBy, setSegmentBy] = useState<"plan"|"revenue">("plan");

  const cohorts: CohortRow[] = useMemo(() => {
    if (apiData?.cohorts?.length) {
      return apiData.cohorts.map((c: any) => ({
        month: c.cohort || c.month,
        size: c.cohort_size || c.size || 0,
        retention: c.retention || (c.curve ? c.curve.map((p: any) => Math.round(p.retention)) : [100]),
      }));
    }
    return generateFallbackCohorts();
  }, [apiData]);

  const getColor = (v: number) => {
    if (v >= 90) return "rgba(16,185,129,0.18)";
    if (v >= 80) return "rgba(16,185,129,0.12)";
    if (v >= 70) return "rgba(59,130,246,0.12)";
    if (v >= 60) return "rgba(245,158,11,0.12)";
    if (v >= 50) return "rgba(239,68,68,0.10)";
    return "rgba(239,68,68,0.15)";
  };

  const avgRetention = cohorts.length ? Math.round(cohorts.reduce((sum, c) => sum + (c.retention[3] || 0), 0) / cohorts.length) : 0;
  const bestCohort = cohorts.length ? cohorts.reduce((best, c) => (c.retention[3] || 0) > (best.retention[3] || 0) ? c : best, cohorts[0]) : null;

  if (isLoading) return <div className="p-6 space-y-4">{[...Array(4)].map((_, i) => <div key={i} className="skeleton h-16 w-full" />)}</div>;

  return (
    <div className="p-6 space-y-6 stagger-children">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-carbon-900">Cohort Analysis</h1>
          <p className="text-sm mt-0.5 text-carbon-500">Track retention curves and identify decay patterns</p>
        </div>
        <div className="flex gap-1 p-0.5 rounded-lg bg-carbon-100">
          {(["heatmap","curves","segments"] as const).map(v => (
            <button key={v} onClick={() => setView(v)} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${view === v ? "bg-brand-500 text-white" : "text-carbon-500 hover:text-carbon-700"}`}>{v.charAt(0).toUpperCase() + v.slice(1)}</button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "Avg M3 Retention", value: `${avgRetention}%`, color: avgRetention > 80 ? "var(--success)" : "var(--warning)" },
          { label: "Best Cohort", value: bestCohort?.month || "-", color: "var(--brand-500)" },
          { label: "Total Cohorts", value: `${cohorts.length}`, color: "var(--info)" },
          { label: "Active Customers", value: `${cohorts.reduce((s,c) => s + c.size, 0)}`, color: "var(--text-primary)" },
        ].map((m, i) => (
          <div key={i} className="card p-4">
            <p className="metric-label">{m.label}</p>
            <p className="metric-value-sm mt-1" style={{ color: m.color, background: "none", WebkitTextFillColor: "unset" }}>{m.value}</p>
          </div>
        ))}
      </div>

      {view === "heatmap" && (
        <div className="card p-5 overflow-x-auto">
          <h3 className="text-sm font-semibold mb-4 text-carbon-600">Monthly Cohort Retention (%)</h3>
          <table className="w-full text-xs" style={{ minWidth: 900 }}>
            <thead>
              <tr>
                <th className="text-left py-2 px-3 font-semibold text-carbon-400" style={{ width: 100 }}>Cohort</th>
                <th className="text-center py-2 px-2 font-semibold text-carbon-400" style={{ width: 50 }}>Size</th>
                {[...Array(12)].map((_, i) => <th key={i} className="text-center py-2 px-1 font-semibold text-carbon-400">M{i}</th>)}
              </tr>
            </thead>
            <tbody>
              {cohorts.map((c, ci) => (
                <tr key={ci} className="border-b border-carbon-100">
                  <td className="py-2 px-3 font-medium text-carbon-700">{c.month}</td>
                  <td className="py-2 px-2 text-center font-mono text-carbon-500">{c.size}</td>
                  {[...Array(12)].map((_, mi) => {
                    const val = c.retention[mi];
                    return <td key={mi} className="py-2 px-1 text-center">{val !== undefined ? <div className="rounded px-1 py-1 font-mono font-medium" style={{ background: getColor(val), color: val >= 70 ? "var(--text-primary)" : "var(--text-secondary)" }}>{val}</div> : <div className="text-carbon-400">&mdash;</div>}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {view === "curves" && (
        <div className="card p-5">
          <h3 className="text-sm font-semibold mb-4 text-carbon-600">Retention Curves by Cohort</h3>
          <ResponsiveContainer width="100%" height={400}>
            <AreaChart data={Array.from({ length: 12 }, (_, i) => {
              const point: any = { month: `M${i}` };
              cohorts.slice(0, 6).forEach(c => { point[c.month] = c.retention[i] ?? null; });
              return point;
            })}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" /><YAxis domain={[0, 100]} />
              <Tooltip contentStyle={{ background: "var(--surface-3)", border: "1px solid var(--border-default)", borderRadius: 10, fontSize: 12 }} />
              {cohorts.slice(0, 6).map((c, i) => <Area key={c.month} type="monotone" dataKey={c.month} stroke={COHORT_COLORS[i]} fill={COHORT_COLORS[i]} fillOpacity={0.08} strokeWidth={2} dot={false} connectNulls />)}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {view === "segments" && (
        <div className="card p-5">
          <h3 className="text-sm font-semibold mb-4 text-carbon-600">Retention by Segment</h3>
          <ResponsiveContainer width="100%" height={350}>
            <BarChart data={segmentData} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="segment" /><YAxis domain={[0, 100]} />
              <Tooltip contentStyle={{ background: "var(--surface-3)", border: "1px solid var(--border-default)", borderRadius: 10, fontSize: 12 }} />
              <Legend />
              <Bar dataKey="m1" name="Month 1" fill="#8b5cf6" radius={[4,4,0,0]} />
              <Bar dataKey="m3" name="Month 3" fill="#3b82f6" radius={[4,4,0,0]} />
              <Bar dataKey="m6" name="Month 6" fill="#f59e0b" radius={[4,4,0,0]} />
              <Bar dataKey="m12" name="Month 12" fill="#ef4444" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
          <div className="grid grid-cols-2 gap-3 mt-5">
            {segmentData.map((s, i) => (
              <div key={i} className="card-interactive p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-carbon-800">{s.segment}</p>
                  <span className={`badge ${s.m12 > 70 ? "badge-success" : s.m12 > 50 ? "badge-warning" : "badge-danger"}`}>{s.m12 > 70 ? "Strong" : s.m12 > 50 ? "At Risk" : "Critical"}</span>
                </div>
                <div className="progress-bar mt-2"><div className="progress-bar-fill" style={{ width: `${s.m12}%`, background: s.m12 > 70 ? "var(--success)" : s.m12 > 50 ? "var(--warning)" : "var(--danger)" }} /></div>
                <p className="text-xs mt-1 text-carbon-500">12-month retention: {s.m12}%</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
