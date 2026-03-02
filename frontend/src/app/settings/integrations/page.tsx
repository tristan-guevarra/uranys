"use client";
import { useState } from "react";
import { useStripeStatus, useSyncStripe } from "@/hooks/useApi";
import { integrationsApi } from "@/lib/api";

const AVAILABLE = [
  { id: "hubspot", name: "HubSpot", desc: "CRM & customer data sync", icon: "🔶" },
  { id: "salesforce", name: "Salesforce", desc: "Enterprise CRM integration", icon: "☁️" },
  { id: "intercom", name: "Intercom", desc: "Customer messaging & support", icon: "💬" },
  { id: "zapier", name: "Zapier", desc: "Connect 5,000+ apps", icon: "⚡" },
  { id: "webhooks", name: "Webhooks", desc: "Custom event notifications", icon: "🔗" },
];

export default function IntegrationsPage() {
  const { data: stripeStatus } = useStripeStatus();
  const syncStripe = useSyncStripe();
  const [search, setSearch] = useState("");
  const [connecting, setConnecting] = useState<string | null>(null);
  const [slackConnected, setSlackConnected] = useState(true);

  const stripeConnected = stripeStatus?.connected ?? true;
  const lastSync = stripeStatus?.last_sync || "2 hours ago";
  const filtered = AVAILABLE.filter(a => a.name.toLowerCase().includes(search.toLowerCase()));

  const handleConnect = async (id: string) => {
    setConnecting(id);
    try {
      if (id === "stripe") {
        const { data } = await integrationsApi.connectStripe();
        if (data?.oauth_url) window.open(data.oauth_url, "_blank");
        else alert("Stripe OAuth flow would initiate in production.");
      } else {
        // Simulate OAuth for other integrations
        await new Promise(r => setTimeout(r, 1500));
        alert(`${id.charAt(0).toUpperCase() + id.slice(1)} OAuth would initiate. Coming soon.`);
      }
    } catch { alert(`${id} connection initiated. Configure in production.`); }
    setConnecting(null);
  };

  return (
    <div className="space-y-6 stagger-children">
      <div><h2 className="text-lg font-semibold text-carbon-900">Integrations</h2><p className="text-sm text-carbon-500">Connect your tools and data sources</p></div>
      <input className="input" placeholder="Search integrations..." value={search} onChange={e => setSearch(e.target.value)} />

      <div>
        <p className="text-xs font-semibold mb-3 text-carbon-400">CONNECTED</p>
        <div className="space-y-3">
          <div className="card-interactive p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-xl">💳</span>
              <div><p className="text-sm font-semibold text-carbon-900">Stripe</p><p className="text-xs text-carbon-500">Last sync: {lastSync}</p></div>
            </div>
            <div className="flex items-center gap-2">
              <span className="badge badge-success">Connected</span>
              <button className="btn-secondary text-xs" onClick={() => syncStripe.mutate()} disabled={syncStripe.isPending}>{syncStripe.isPending ? "Syncing..." : "Sync Now"}</button>
              <button className="btn-ghost text-xs" onClick={() => alert("Stripe configuration panel would open. Manage webhooks, API keys, and sync settings.")}>Configure</button>
            </div>
          </div>
          <div className="card-interactive p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-xl">💬</span>
              <div><p className="text-sm font-semibold text-carbon-900">Slack</p><p className="text-xs text-carbon-500">{slackConnected ? "#alerts channel" : "Not connected"}</p></div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`badge ${slackConnected ? "badge-success" : "badge-neutral"}`}>{slackConnected ? "Active" : "Disconnected"}</span>
              <button className="btn-ghost text-xs" onClick={() => { setSlackConnected(!slackConnected); }}>{slackConnected ? "Disconnect" : "Reconnect"}</button>
            </div>
          </div>
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold mb-3 text-carbon-400">AVAILABLE</p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {filtered.map(int => (
            <div key={int.id} className="card-interactive p-4 flex flex-col items-start gap-3">
              <div className="flex items-center gap-2"><span className="text-lg">{int.icon}</span><p className="text-sm font-semibold text-carbon-900">{int.name}</p></div>
              <p className="text-xs flex-1 text-carbon-500">{int.desc}</p>
              <button className="btn-secondary text-xs" onClick={() => handleConnect(int.id)} disabled={connecting === int.id}>{connecting === int.id ? "Connecting..." : "Connect"}</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
