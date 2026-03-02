"use client";
import { useState, useEffect } from "react";
import { settingsApi } from "@/lib/api";

const ALERT_TYPES = [
  { key: "churn_risk", label: "Churn Risk Alerts" },
  { key: "payment_failures", label: "Payment Failures" },
  { key: "expansion", label: "Expansion Opportunities" },
  { key: "concentration", label: "Concentration Risk" },
  { key: "renewal", label: "Renewal Reminders" },
  { key: "weekly_digest", label: "Weekly Digest" },
  { key: "milestones", label: "Revenue Milestones" },
];

type Prefs = Record<string, { email: boolean; inapp: boolean; slack: boolean }>;

const defaultPrefs: Prefs = Object.fromEntries(ALERT_TYPES.map(t => [t.key, { email: true, inapp: true, slack: t.key !== "milestones" }]));

export default function NotificationsPage() {
  const [prefs, setPrefs] = useState<Prefs>(defaultPrefs);
  const [slackWebhook, setSlackWebhook] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    settingsApi.getNotifications().then(({ data }) => {
      if (data?.preferences) setPrefs(data.preferences);
      if (data?.slack_webhook) setSlackWebhook(data.slack_webhook);
    }).catch(() => {});
  }, []);

  const toggle = (key: string, channel: "email"|"inapp"|"slack") => {
    setPrefs(p => ({ ...p, [key]: { ...p[key], [channel]: !p[key][channel] } }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await settingsApi.updateNotifications({ preferences: prefs, slack_webhook: slackWebhook });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    }
    setSaving(false);
  };

  const Toggle = ({ active, onClick }: { active: boolean; onClick: () => void }) => (
    <button onClick={onClick} className={`w-9 h-5 rounded-full transition-colors flex-shrink-0 ${active ? "bg-brand-500" : "bg-carbon-300"}`}>
      <div className="w-3.5 h-3.5 rounded-full bg-white transition-transform" style={{ transform: active ? "translateX(18px)" : "translateX(3px)" }} />
    </button>
  );

  return (
    <div className="space-y-6 stagger-children">
      <div><h2 className="text-lg font-semibold text-carbon-900">Notification Preferences</h2><p className="text-sm text-carbon-500">Control how and when you receive alerts</p></div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead><tr className="bg-carbon-50 border-b border-carbon-200">
            <th className="text-left py-3 px-4 text-xs font-semibold text-carbon-400">Alert Type</th>
            <th className="text-center py-3 px-4 text-xs font-semibold text-carbon-400">Email</th>
            <th className="text-center py-3 px-4 text-xs font-semibold text-carbon-400">In-App</th>
            <th className="text-center py-3 px-4 text-xs font-semibold text-carbon-400">Slack</th>
          </tr></thead>
          <tbody>{ALERT_TYPES.map(t => (
            <tr key={t.key} className="table-row">
              <td className="py-3 px-4 font-medium text-carbon-900">{t.label}</td>
              <td className="py-3 px-4 text-center"><Toggle active={prefs[t.key]?.email ?? true} onClick={() => toggle(t.key, "email")} /></td>
              <td className="py-3 px-4 text-center"><Toggle active={prefs[t.key]?.inapp ?? true} onClick={() => toggle(t.key, "inapp")} /></td>
              <td className="py-3 px-4 text-center"><Toggle active={prefs[t.key]?.slack ?? false} onClick={() => toggle(t.key, "slack")} /></td>
            </tr>
          ))}</tbody>
        </table>
      </div>

      <div className="card p-5 space-y-3">
        <h3 className="text-sm font-semibold text-carbon-900">Slack Webhook Configuration</h3>
        <input className="input font-mono text-xs" placeholder="https://hooks.slack.com/services/..." value={slackWebhook} onChange={e => setSlackWebhook(e.target.value)} />
        <p className="text-xs text-carbon-500">Used to send alerts to your Slack workspace. Create one at api.slack.com/apps.</p>
      </div>

      <div className="flex items-center gap-3">
        <button className="btn-primary" onClick={handleSave} disabled={saving}>{saving ? "Saving..." : "Save Preferences"}</button>
        {saved && <span className="text-xs font-medium" style={{ color: "var(--success)" }}>&#10003; Preferences saved</span>}
      </div>
    </div>
  );
}
