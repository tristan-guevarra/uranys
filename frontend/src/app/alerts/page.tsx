"use client";
import { useState, useEffect } from "react";
import { useApi } from "@/hooks/useApi";

interface Alert { id: string; type: string; severity: "critical"|"high"|"medium"|"low"; title: string; description: string; customer_name?: string; metric_value?: string; is_read: boolean; is_resolved: boolean; created_at: string; }

const SEVERITY_COLORS: Record<string, string> = { critical: "#ef4444", high: "#f97316", medium: "#f59e0b", low: "#3b82f6" };
const ALERT_ICONS: Record<string, string> = { churn_risk: "🔴", payment_failure: "💳", revenue_spike: "📈", concentration: "⚠️", expansion: "🚀", renewal: "🔄" };

export default function AlertsPage() {
  const api = useApi();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all"|"unread"|"critical"|"resolved">("all");

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get("/api/v1/alerts");
        if (res.data?.length) setAlerts(res.data);
        else generateMock();
      } catch { generateMock(); }
      setLoading(false);
    };
    load();
  }, []);

  const generateMock = () => {
    const items: Alert[] = [
      { id: "a1", type: "churn_risk", severity: "critical", title: "Critical churn risk: TechCorp", description: "Risk score jumped to 87. Usage dropped 45% in 14 days. 3 failed payments.", customer_name: "TechCorp", metric_value: "87", is_read: false, is_resolved: false, created_at: "2025-12-15T10:30:00Z" },
      { id: "a2", type: "payment_failure", severity: "high", title: "Payment failure cluster detected", description: "12 payments failed in the last 24 hours. Estimated $4,800 at risk.", metric_value: "$4,800", is_read: false, is_resolved: false, created_at: "2025-12-15T09:15:00Z" },
      { id: "a3", type: "concentration", severity: "high", title: "Revenue concentration threshold exceeded", description: "Top 5 customers now represent 58% of MRR. Fragility index is elevated.", metric_value: "58%", is_read: true, is_resolved: false, created_at: "2025-12-14T16:00:00Z" },
      { id: "a4", type: "expansion", severity: "medium", title: "Expansion opportunity: DataFlow", description: "DataFlow at 95% usage for 3 weeks. High upsell probability (82%).", customer_name: "DataFlow", metric_value: "82%", is_read: true, is_resolved: false, created_at: "2025-12-14T11:00:00Z" },
      { id: "a5", type: "churn_risk", severity: "high", title: "Rising churn risk: CloudScale", description: "Risk score increased 23 points in 7 days. Support tickets spiked.", customer_name: "CloudScale", metric_value: "72", is_read: false, is_resolved: false, created_at: "2025-12-14T08:30:00Z" },
      { id: "a6", type: "revenue_spike", severity: "low", title: "MRR milestone reached", description: "Monthly recurring revenue crossed $75,000. Up 8% from last month.", metric_value: "$75K", is_read: true, is_resolved: true, created_at: "2025-12-13T12:00:00Z" },
      { id: "a7", type: "renewal", severity: "medium", title: "Upcoming renewal: NetSecure", description: "Contract renewal in 21 days. Current risk score: 55. Schedule review.", customer_name: "NetSecure", metric_value: "21 days", is_read: true, is_resolved: false, created_at: "2025-12-13T09:00:00Z" },
      { id: "a8", type: "payment_failure", severity: "medium", title: "Recurring payment issue: AI Labs", description: "3rd consecutive failed payment. Card may be expired.", customer_name: "AI Labs", metric_value: "$299", is_read: false, is_resolved: false, created_at: "2025-12-12T14:00:00Z" },
    ];
    setAlerts(items);
  };

  const markRead = (id: string) => {
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, is_read: true } : a));
    api.patch(`/api/v1/alerts/${id}`, { is_read: true }).catch(() => {});
  };

  const resolve = (id: string) => {
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, is_resolved: true, is_read: true } : a));
    api.patch(`/api/v1/alerts/${id}`, { is_resolved: true }).catch(() => {});
  };

  const markAllRead = () => {
    setAlerts(prev => prev.map(a => ({ ...a, is_read: true })));
    api.post("/api/v1/alerts/mark-all-read").catch(() => {});
  };

  const filtered = filter === "all" ? alerts : filter === "unread" ? alerts.filter(a => !a.is_read) : filter === "critical" ? alerts.filter(a => a.severity === "critical" || a.severity === "high") : alerts.filter(a => a.is_resolved);
  const unreadCount = alerts.filter(a => !a.is_read).length;

  if (loading) return <div className="p-6 space-y-4">{[...Array(6)].map((_, i) => <div key={i} className="skeleton h-20 w-full" />)}</div>;

  return (
    <div className="p-6 space-y-6 stagger-children">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-semibold">Alerts</h1>
          {unreadCount > 0 && <span className="badge badge-danger">{unreadCount} unread</span>}
        </div>
        <button className="btn-secondary text-xs" onClick={markAllRead}>Mark All Read</button>
      </div>

      <div className="flex gap-1 p-0.5 rounded-lg w-fit bg-carbon-100">
        {(["all","unread","critical","resolved"] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all capitalize ${filter === f ? "bg-brand-500 text-white" : "text-carbon-500 hover:text-carbon-700"}`}>
            {f} ({f === "all" ? alerts.length : f === "unread" ? alerts.filter(a=>!a.is_read).length : f === "critical" ? alerts.filter(a=>a.severity==="critical"||a.severity==="high").length : alerts.filter(a=>a.is_resolved).length})
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {filtered.map(a => (
          <div key={a.id} className={`card p-4 transition-all ${!a.is_read ? "border-l-2" : ""}`} style={{ borderLeftColor: !a.is_read ? SEVERITY_COLORS[a.severity] : undefined, opacity: a.is_resolved ? 0.6 : 1 }}>
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center text-base flex-shrink-0" style={{ background: SEVERITY_COLORS[a.severity] + "18" }}>{ALERT_ICONS[a.type] || "🔔"}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold">{a.title}</p>
                  <span className={`badge badge-${a.severity === "critical" || a.severity === "high" ? "danger" : a.severity === "medium" ? "warning" : "info"}`} style={{ textTransform: "capitalize" }}>{a.severity}</span>
                  {a.metric_value && <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-carbon-100 text-carbon-600">{a.metric_value}</span>}
                </div>
                <p className="text-xs mt-1 text-carbon-500">{a.description}</p>
                <p className="text-[10px] mt-1.5 text-carbon-400">{new Date(a.created_at).toLocaleString()}</p>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                {!a.is_read && <button className="btn-ghost text-xs" onClick={() => markRead(a.id)}>Read</button>}
                {!a.is_resolved && <button className="btn-secondary text-xs" onClick={() => resolve(a.id)}>Resolve</button>}
                {a.customer_name && <button className="btn-ghost text-xs" onClick={() => window.location.href = `/customers/${a.id}`}>View →</button>}
              </div>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="empty-state py-12">
            <p className="text-2xl mb-2">🔔</p>
            <p className="text-sm font-medium">No alerts match this filter</p>
            <p className="text-xs mt-1 text-carbon-400">Alerts appear when URANYS detects revenue risk signals</p>
          </div>
        )}
      </div>
    </div>
  );
}
