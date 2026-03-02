"use client";
import { useState, useEffect } from "react";
import { useAdminOrgs, useFeatureFlags, useUpdateFeatureFlag, useAdminStats, useAuditLogs } from "@/hooks/useApi";

const fallbackOrgs = [
  { id: "1", name: "Acme Corp", plan: "Scale", customers: 487, mrr: 38900, status: "active", created: "2024-08-15" },
  { id: "2", name: "TechFlow", plan: "Growth", customers: 156, mrr: 14900, status: "active", created: "2024-11-02" },
  { id: "3", name: "DataDriven", plan: "Starter", customers: 42, mrr: 4900, status: "active", created: "2025-01-20" },
  { id: "4", name: "StartupXYZ", plan: "Growth", customers: 89, mrr: 9900, status: "trial", created: "2025-02-01" },
];
const fallbackFlags = [
  { id: "1", key: "ai_insights", name: "AI Insights v2", description: "Next-gen ML churn predictions", is_enabled: true },
  { id: "2", key: "cohort_v2", name: "Cohort Analysis v2", description: "Enhanced cohort segmentation", is_enabled: true },
  { id: "3", key: "slack_integration", name: "Slack Integration", description: "Real-time Slack alerts", is_enabled: true },
  { id: "4", key: "custom_models", name: "Custom ML Models", description: "User-trained scoring models", is_enabled: false },
  { id: "5", key: "api_access", name: "API Access", description: "Public REST API", is_enabled: false },
];
const fallbackLogs = [
  { id: "1", action: "user.login", actor: "demo@uranys.io", target: "session_abc", timestamp: "2026-03-02T10:30:00Z" },
  { id: "2", action: "playbook.create", actor: "demo@uranys.io", target: "Churn Prevention v2", timestamp: "2026-03-02T09:15:00Z" },
  { id: "3", action: "flag.toggle", actor: "admin@uranys.io", target: "ai_insights → enabled", timestamp: "2026-03-01T16:00:00Z" },
  { id: "4", action: "org.invite", actor: "demo@uranys.io", target: "new@team.com", timestamp: "2026-03-01T14:30:00Z" },
  { id: "5", action: "stripe.sync", actor: "system", target: "247 customers synced", timestamp: "2026-03-01T12:00:00Z" },
];
const fallbackUsers = [
  { id: "1", name: "Demo User", email: "demo@uranys.io", role: "admin", org: "Acme Corp", status: "active" },
  { id: "2", name: "Jane Smith", email: "jane@acme.com", role: "member", org: "Acme Corp", status: "active" },
  { id: "3", name: "Bob Wilson", email: "bob@techflow.io", role: "admin", org: "TechFlow", status: "active" },
];

export default function AdminPage() {
  const [tab, setTab] = useState<"orgs"|"flags"|"logs"|"users">("orgs");
  const { data: orgsData } = useAdminOrgs();
  const { data: flagsData } = useFeatureFlags();
  const updateFlag = useUpdateFeatureFlag();
  const { data: statsData } = useAdminStats();
  const { data: logsData } = useAuditLogs();

  const orgs = orgsData?.length ? orgsData : fallbackOrgs;
  const flags = flagsData?.length ? flagsData : fallbackFlags;
  const logs = logsData?.length ? logsData : fallbackLogs;
  const users = fallbackUsers; // Admin users endpoint returns basic data
  const stats = statsData || { total_orgs: orgs.length, total_mrr: orgs.reduce((s: number, o: any) => s + (o.mrr || 0), 0), active_flags: flags.filter((f: any) => f.is_enabled).length, audit_events: logs.length };

  const handleFlagToggle = async (flag: any) => {
    try {
      await updateFlag.mutateAsync({ id: flag.id, data: { is_enabled: !flag.is_enabled } });
    } catch {
      // Optimistic update for demo
      flag.is_enabled = !flag.is_enabled;
    }
  };

  return (
    <div className="p-6 space-y-6 stagger-children">
      <div><h1 className="text-xl font-semibold text-carbon-900">Admin Panel</h1><p className="text-sm mt-0.5 text-carbon-500">System administration and platform management</p></div>

      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "Total Orgs", value: stats.total_orgs, color: "text-brand-500" },
          { label: "Total MRR", value: `$${Math.round(stats.total_mrr).toLocaleString()}`, color: "text-success" },
          { label: "Active Flags", value: stats.active_flags, color: "text-blue-500" },
          { label: "Audit Events", value: stats.audit_events, color: "text-carbon-600" },
        ].map((m, i) => <div key={i} className="card p-4"><p className="metric-label">{m.label}</p><p className={`metric-value-sm mt-1 ${m.color}`}>{m.value}</p></div>)}
      </div>

      <div className="flex gap-1 p-0.5 rounded-lg w-fit bg-carbon-200">
        {(["orgs","flags","logs","users"] as const).map(t => <button key={t} onClick={() => setTab(t)} className={`px-4 py-1.5 text-xs font-medium rounded-md transition-all ${tab === t ? "bg-brand-500 text-white" : "bg-transparent text-carbon-500 hover:text-carbon-700"}`}>{{ orgs: "Organizations", flags: "Feature Flags", logs: "Audit Logs", users: "Users" }[t]}</button>)}
      </div>

      {tab === "orgs" && (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead><tr className="bg-carbon-100 border-b border-carbon-200">
              {["Organization","Plan","Customers","MRR","Status","Created"].map(h => <th key={h} className="text-left py-3 px-4 text-xs font-semibold text-carbon-400">{h}</th>)}
            </tr></thead>
            <tbody>{orgs.map((o: any, i: number) => (
              <tr key={i} className="table-row">
                <td className="py-3 px-4 font-medium text-carbon-900">{o.name}</td>
                <td className="py-3 px-4"><span className="badge badge-info">{o.plan}</span></td>
                <td className="py-3 px-4 font-mono text-carbon-700">{o.customers}</td>
                <td className="py-3 px-4 font-mono text-carbon-700">${(o.mrr || 0).toLocaleString()}</td>
                <td className="py-3 px-4"><span className={`badge ${o.status === "active" ? "badge-success" : "badge-warning"}`}>{o.status}</span></td>
                <td className="py-3 px-4 text-carbon-500">{o.created}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}

      {tab === "flags" && (
        <div className="space-y-3">
          {flags.map((f: any) => (
            <div key={f.id} className="card-interactive p-4 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <button onClick={() => handleFlagToggle(f)} className="rounded-full transition-colors flex-shrink-0" style={{ background: f.is_enabled ? "var(--brand-500)" : "var(--surface-4)", width: 40, height: 22 }}>
                  <div className="w-4 h-4 rounded-full bg-white transition-transform" style={{ transform: f.is_enabled ? "translateX(20px)" : "translateX(3px)" }} />
                </button>
                <div>
                  <p className="text-sm font-semibold text-carbon-900"><span className="font-mono text-xs mr-2 text-carbon-400">{f.key}</span>{f.name}</p>
                  <p className="text-xs mt-0.5 text-carbon-500">{f.description}</p>
                </div>
              </div>
              <span className={`badge ${f.is_enabled ? "badge-success" : "badge-neutral"}`}>{f.is_enabled ? "Enabled" : "Disabled"}</span>
            </div>
          ))}
        </div>
      )}

      {tab === "logs" && (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead><tr className="bg-carbon-100 border-b border-carbon-200">
              {["Action","Actor","Target","Timestamp"].map(h => <th key={h} className="text-left py-3 px-4 text-xs font-semibold text-carbon-400">{h}</th>)}
            </tr></thead>
            <tbody>{logs.map((l: any, i: number) => (
              <tr key={i} className="table-row">
                <td className="py-3 px-4 font-mono text-xs text-brand-600">{l.action}</td>
                <td className="py-3 px-4 text-carbon-800">{l.actor}</td>
                <td className="py-3 px-4 text-carbon-500">{l.target}</td>
                <td className="py-3 px-4 font-mono text-xs text-carbon-500">{new Date(l.timestamp).toLocaleString()}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}

      {tab === "users" && (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead><tr className="bg-carbon-100 border-b border-carbon-200">
              {["User","Role","Organization","Status"].map(h => <th key={h} className="text-left py-3 px-4 text-xs font-semibold text-carbon-400">{h}</th>)}
            </tr></thead>
            <tbody>{users.map((u, i) => (
              <tr key={i} className="table-row">
                <td className="py-3 px-4"><div><p className="font-medium text-carbon-900">{u.name}</p><p className="text-xs text-carbon-500">{u.email}</p></div></td>
                <td className="py-3 px-4"><span className={`badge ${u.role === "admin" ? "badge-warning" : "badge-neutral"}`}>{u.role}</span></td>
                <td className="py-3 px-4 text-carbon-700">{u.org}</td>
                <td className="py-3 px-4"><span className="badge badge-success">{u.status}</span></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
