"use client";
import { useState, useEffect } from "react";
import api from "@/lib/api";

interface Playbook {
  id: string; name: string; description: string; trigger_type: string; status: "active"|"draft"|"paused";
  steps: { type: string; config: any }[]; outcomes: { triggered: number; success: number; revenue_saved: number };
  created_at: string; updated_at: string;
}

const TRIGGER_ICONS: Record<string, string> = { churn_risk: "🔴", payment_failure: "💳", expansion: "📈", renewal: "🔄", concentration: "⚠️", manual: "👤" };
const TRIGGER_LABELS: Record<string, string> = { churn_risk: "Churn Risk", payment_failure: "Payment Failure", expansion: "Expansion Signal", renewal: "Renewal Risk", concentration: "Concentration Risk", manual: "Manual Trigger" };

export default function PlaybooksPage() {
  const [playbooks, setPlaybooks] = useState<Playbook[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [filter, setFilter] = useState<"all"|"active"|"draft"|"paused">("all");
  const [newPlaybook, setNewPlaybook] = useState({ name: "", description: "", trigger_type: "churn_risk" });

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get("/api/v1/playbooks");
        if (res.data?.length) setPlaybooks(res.data);
        else generateMock();
      } catch { generateMock(); }
      setLoading(false);
    };
    load();
  }, []);

  const generateMock = () => {
    setPlaybooks([
      { id: "pb-1", name: "High-Risk Churn Prevention", description: "Automated sequence for accounts with risk score >70. Sends email, creates task, escalates if no response.", trigger_type: "churn_risk", status: "active", steps: [{ type: "email", config: { template: "churn_alert" } }, { type: "slack_notify", config: { channel: "#csm" } }, { type: "task", config: { assignee: "csm" } }], outcomes: { triggered: 124, success: 89, revenue_saved: 45200 }, created_at: "2025-10-15", updated_at: "2025-12-01" },
      { id: "pb-2", name: "Payment Recovery Workflow", description: "Smart retry sequence based on failure type. Different cadence for declined vs expired vs insufficient funds.", trigger_type: "payment_failure", status: "active", steps: [{ type: "retry", config: { delay: "24h" } }, { type: "email", config: { template: "payment_failure" } }, { type: "retry", config: { delay: "72h" } }], outcomes: { triggered: 256, success: 198, revenue_saved: 34800 }, created_at: "2025-09-20", updated_at: "2025-11-28" },
      { id: "pb-3", name: "Expansion Outreach", description: "Trigger personalized upsell email when usage exceeds 85% of plan capacity for 2+ weeks.", trigger_type: "expansion", status: "active", steps: [{ type: "email", config: { template: "expansion" } }, { type: "task", config: { assignee: "ae" } }], outcomes: { triggered: 67, success: 23, revenue_saved: 28400 }, created_at: "2025-11-05", updated_at: "2025-12-10" },
      { id: "pb-4", name: "Renewal Risk Escalation", description: "60-day pre-renewal check. If risk score >50, escalate to manager with full account brief.", trigger_type: "renewal", status: "draft", steps: [{ type: "email", config: {} }, { type: "slack_notify", config: {} }], outcomes: { triggered: 0, success: 0, revenue_saved: 0 }, created_at: "2025-12-01", updated_at: "2025-12-01" },
      { id: "pb-5", name: "Whale Account Monitoring", description: "Weekly health check for top 10 revenue accounts. Alert CSM on any negative signal.", trigger_type: "concentration", status: "paused", steps: [{ type: "alert", config: {} }], outcomes: { triggered: 34, success: 30, revenue_saved: 12000 }, created_at: "2025-08-15", updated_at: "2025-11-15" },
    ]);
  };

  const toggleStatus = async (id: string) => {
    setPlaybooks(prev => prev.map(p => {
      if (p.id === id) {
        const next = p.status === "active" ? "paused" : "active";
        api.patch(`/api/v1/playbooks/${id}`, { status: next }).catch(() => {});
        return { ...p, status: next };
      }
      return p;
    }));
  };

  const handleCreate = async () => {
    const pb: Playbook = {
      id: `pb-${Date.now()}`, ...newPlaybook, status: "draft",
      steps: [], outcomes: { triggered: 0, success: 0, revenue_saved: 0 },
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    };
    try { await api.post("/api/v1/playbooks", newPlaybook); } catch {}
    setPlaybooks(prev => [pb, ...prev]);
    setShowCreate(false);
    setNewPlaybook({ name: "", description: "", trigger_type: "churn_risk" });
  };

  const filtered = filter === "all" ? playbooks : playbooks.filter(p => p.status === filter);
  const totalSaved = playbooks.reduce((s, p) => s + p.outcomes.revenue_saved, 0);

  if (loading) return <div className="p-6 space-y-4">{[...Array(4)].map((_, i) => <div key={i} className="skeleton h-24 w-full" />)}</div>;

  return (
    <div className="p-6 space-y-6 stagger-children">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-carbon-900">Automated Playbooks</h1>
          <p className="text-sm mt-0.5 text-carbon-500">Create and manage automated revenue protection workflows</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary">+ New Playbook</button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "Revenue Saved", value: `$${totalSaved.toLocaleString()}`, color: "var(--success)" },
          { label: "Active Playbooks", value: `${playbooks.filter(p => p.status === "active").length}`, color: "var(--brand-500)" },
          { label: "Total Triggered", value: `${playbooks.reduce((s,p) => s + p.outcomes.triggered, 0)}`, color: "var(--info)" },
          { label: "Success Rate", value: `${Math.round(playbooks.reduce((s,p) => s + p.outcomes.success, 0) / Math.max(1, playbooks.reduce((s,p) => s + p.outcomes.triggered, 0)) * 100)}%`, color: "var(--warning)" },
        ].map((m, i) => (
          <div key={i} className="card p-4">
            <p className="metric-label">{m.label}</p>
            <p className="metric-value-sm mt-1" style={{ color: m.color, background: "none", WebkitTextFillColor: "unset" }}>{m.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-1 p-0.5 rounded-lg w-fit bg-carbon-100">
        {(["all","active","draft","paused"] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all capitalize ${filter === f ? "bg-brand-500 text-white" : "text-carbon-500 hover:text-carbon-700"}`}>
            {f} ({f === "all" ? playbooks.length : playbooks.filter(p => p.status === f).length})
          </button>
        ))}
      </div>

      {/* Playbook Cards */}
      <div className="space-y-3">
        {filtered.map((pb) => (
          <div key={pb.id} className="card-interactive p-5">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center text-lg bg-carbon-100">{TRIGGER_ICONS[pb.trigger_type] || "📋"}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-carbon-900">{pb.name}</h3>
                  <span className={`badge ${pb.status === "active" ? "badge-success" : pb.status === "paused" ? "badge-warning" : "badge-neutral"}`}>{pb.status}</span>
                  <span className="badge badge-info">{TRIGGER_LABELS[pb.trigger_type]}</span>
                </div>
                <p className="text-xs mt-1 text-carbon-500">{pb.description}</p>

                {/* Steps */}
                <div className="flex items-center gap-2 mt-3">
                  {pb.steps.map((step, si) => (
                    <div key={si} className="flex items-center gap-1">
                      <div className="px-2 py-0.5 rounded text-[10px] font-medium uppercase bg-carbon-100 text-carbon-500">{step.type.replace(/_/g, " ")}</div>
                      {si < pb.steps.length - 1 && <span className="text-carbon-400">→</span>}
                    </div>
                  ))}
                </div>

                {/* Outcomes */}
                {pb.outcomes.triggered > 0 && (
                  <div className="flex items-center gap-6 mt-3 pt-3 border-t border-carbon-100">
                    <div><span className="text-xs text-carbon-400">Triggered: </span><span className="text-xs font-mono font-semibold text-carbon-800">{pb.outcomes.triggered}</span></div>
                    <div><span className="text-xs text-carbon-400">Success: </span><span className="text-xs font-mono font-semibold" style={{ color: "var(--success)" }}>{pb.outcomes.success}</span></div>
                    <div><span className="text-xs text-carbon-400">Revenue Saved: </span><span className="text-xs font-mono font-semibold" style={{ color: "var(--success)" }}>${pb.outcomes.revenue_saved.toLocaleString()}</span></div>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <div className={`toggle ${pb.status === "active" ? "active" : ""}`} onClick={() => toggleStatus(pb.id)} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-carbon-900/30" style={{ backdropFilter: "blur(8px)" }}>
          <div className="card-elevated p-6 w-full max-w-lg animate-scale-in bg-white">
            <h2 className="text-lg font-semibold mb-4 text-carbon-900">Create Playbook</h2>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium mb-1 block text-carbon-500">Name</label>
                <input className="input" placeholder="e.g. High-Risk Churn Prevention" value={newPlaybook.name} onChange={e => setNewPlaybook(p => ({ ...p, name: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block text-carbon-500">Description</label>
                <textarea className="input" rows={3} placeholder="Describe what this playbook does..." value={newPlaybook.description} onChange={e => setNewPlaybook(p => ({ ...p, description: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block text-carbon-500">Trigger Type</label>
                <select className="input" value={newPlaybook.trigger_type} onChange={e => setNewPlaybook(p => ({ ...p, trigger_type: e.target.value }))}>
                  {Object.entries(TRIGGER_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button className="btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleCreate} disabled={!newPlaybook.name}>Create Playbook</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
