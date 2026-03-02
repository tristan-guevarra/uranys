"use client";
import { useState, useMemo } from "react";
import { useForecasts } from "@/hooks/useApi";
import { ComposedChart, Line, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

function generateFallback() {
  const base = 85000;
  return Array.from({ length: 18 }, (_, i) => {
    const isHistorical = i < 6;
    const month = new Date(2025, i, 1).toLocaleDateString("en", { month: "short", year: "2-digit" });
    const actual = isHistorical ? base + i * 2100 + (Math.random() - 0.5) * 3000 : null;
    const predicted = base + i * 2500;
    const confidence = Math.max(0.5, 0.95 - (i - 6) * 0.04);
    const band = predicted * (1 - confidence) * 0.5;
    return { month, actual: actual ? Math.round(actual) : null, predicted: Math.round(predicted), lower: Math.round(predicted - band), upper: Math.round(predicted + band), confidence: Math.round(confidence * 100), isHistorical };
  });
}

export default function ForecastingPage() {
  const { data: apiData, isLoading } = useForecasts();
  const [horizon, setHorizon] = useState<3|6|12>(6);
  const [scenario, setScenario] = useState<"pessimistic"|"base"|"optimistic">("base");

  const forecastData = useMemo(() => {
    if (apiData?.length) {
      return apiData.map((f: any) => ({
        month: f.month || f.forecast_month,
        actual: f.actual_mrr || null,
        predicted: Math.round((f.predicted_mrr || 0) * (scenario === "optimistic" ? 1.04 : scenario === "pessimistic" ? 0.97 : 1)),
        lower: Math.round((f.lower_bound || f.predicted_mrr * 0.9) * (scenario === "pessimistic" ? 0.95 : 1)),
        upper: Math.round((f.upper_bound || f.predicted_mrr * 1.1) * (scenario === "optimistic" ? 1.05 : 1)),
        confidence: f.confidence || 85,
        isHistorical: !!f.actual_mrr,
      }));
    }
    const fallback = generateFallback();
    return fallback.map(f => ({
      ...f,
      predicted: Math.round(f.predicted * (scenario === "optimistic" ? 1.04 : scenario === "pessimistic" ? 0.97 : 1)),
      lower: Math.round(f.lower * (scenario === "pessimistic" ? 0.95 : 1)),
      upper: Math.round(f.upper * (scenario === "optimistic" ? 1.05 : 1)),
    }));
  }, [apiData, scenario]);

  const sliced = forecastData.slice(0, 6 + horizon);
  const currentMrr = forecastData.find((f: any) => f.isHistorical && !forecastData[forecastData.indexOf(f) + 1]?.isHistorical)?.actual || forecastData[5]?.predicted || 0;
  const projectedArr = (sliced[sliced.length - 1]?.predicted || 0) * 12;
  const bestCase = (sliced[sliced.length - 1]?.upper || 0) * 12;
  const worstCase = (sliced[sliced.length - 1]?.lower || 0) * 12;

  if (isLoading) return <div className="p-6 space-y-4">{[...Array(4)].map((_, i) => <div key={i} className="skeleton h-16 w-full" />)}</div>;

  return (
    <div className="p-6 space-y-6 stagger-children">
      <div className="flex items-center justify-between">
        <div><h1 className="text-xl font-semibold text-carbon-900">Revenue Forecasting</h1><p className="text-sm mt-0.5 text-carbon-500">ML-powered revenue projections with confidence intervals</p></div>
        <div className="flex gap-3">
          <div className="flex gap-1 p-0.5 rounded-lg bg-carbon-100">
            {([3,6,12] as const).map(h => <button key={h} onClick={() => setHorizon(h)} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${horizon === h ? "bg-brand-500 text-white" : "text-carbon-500 hover:text-carbon-700"}`}>{h}M</button>)}
          </div>
          <div className="flex gap-1 p-0.5 rounded-lg bg-carbon-100">
            {(["pessimistic","base","optimistic"] as const).map(s => <button key={s} onClick={() => setScenario(s)} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${scenario === s ? (s === "optimistic" ? "bg-emerald-500 text-white" : s === "pessimistic" ? "bg-red-500 text-white" : "bg-brand-500 text-white") : "text-carbon-500 hover:text-carbon-700"}`}>{s.charAt(0).toUpperCase() + s.slice(1)}</button>)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "Current MRR", value: `$${Math.round(currentMrr).toLocaleString()}`, color: "var(--text-primary)" },
          { label: `Projected ARR (${horizon}M)`, value: `$${Math.round(projectedArr).toLocaleString()}`, color: "var(--brand-500)" },
          { label: "Best Case ARR", value: `$${Math.round(bestCase).toLocaleString()}`, color: "var(--success)" },
          { label: "Worst Case ARR", value: `$${Math.round(worstCase).toLocaleString()}`, color: "var(--danger)" },
        ].map((m, i) => <div key={i} className="card p-4"><p className="metric-label">{m.label}</p><p className="metric-value-sm mt-1" style={{ color: m.color, background: "none", WebkitTextFillColor: "unset" }}>{m.value}</p></div>)}
      </div>

      <div className="card p-5">
        <h3 className="text-sm font-semibold mb-4 text-carbon-600">MRR Forecast — {scenario.charAt(0).toUpperCase() + scenario.slice(1)} Scenario</h3>
        <ResponsiveContainer width="100%" height={380}>
          <ComposedChart data={sliced}>
            <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="month" /><YAxis tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
            <Area type="monotone" dataKey="upper" stroke="none" fill="#8b5cf6" fillOpacity={0.08} />
            <Area type="monotone" dataKey="lower" stroke="none" fill="#ffffff" fillOpacity={1} />
            <Area type="monotone" dataKey="upper" stroke="none" fill="#8b5cf6" fillOpacity={0.08} name="Confidence Band" />
            <Line type="monotone" dataKey="actual" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4, fill: "#10b981" }} name="Actual MRR" connectNulls={false} />
            <Line type="monotone" dataKey="predicted" stroke="#8b5cf6" strokeWidth={2} strokeDasharray="8 4" dot={false} name="Predicted MRR" />
            <Legend /><Tooltip contentStyle={{ background: "#ffffff", border: "1px solid var(--border-default)", borderRadius: 10, fontSize: 12 }} formatter={(v: number) => v ? `$${v.toLocaleString()}` : "N/A"} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead><tr className="bg-carbon-50 border-b border-carbon-200">
            {["Month","Predicted MRR","Lower Bound","Upper Bound","Confidence","Band Width"].map(h => <th key={h} className="text-left py-3 px-4 text-xs font-semibold text-carbon-400">{h}</th>)}
          </tr></thead>
          <tbody>{sliced.filter((f: any) => !f.isHistorical).map((f: any, i: number) => (
            <tr key={i} className="table-row">
              <td className="py-3 px-4 font-medium text-carbon-900">{f.month}</td>
              <td className="py-3 px-4 font-mono text-carbon-800">${f.predicted.toLocaleString()}</td>
              <td className="py-3 px-4 font-mono" style={{ color: "var(--danger)" }}>${f.lower.toLocaleString()}</td>
              <td className="py-3 px-4 font-mono" style={{ color: "var(--success)" }}>${f.upper.toLocaleString()}</td>
              <td className="py-3 px-4"><div className="flex items-center gap-2"><div className="progress-bar" style={{ width: 50 }}><div className="progress-bar-fill" style={{ width: `${f.confidence}%` }} /></div><span className="font-mono text-xs">{f.confidence}%</span></div></td>
              <td className="py-3 px-4 font-mono text-xs text-carbon-500">+/${Math.round((f.upper - f.lower) / 2).toLocaleString()}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}
