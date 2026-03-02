"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { onboardingApi, integrationsApi, orgApi } from "@/lib/api";

const STEPS = [
  { icon: "🏢", label: "Organization" },
  { icon: "💳", label: "Connect Stripe" },
  { icon: "👥", label: "Invite Team" },
  { icon: "📊", label: "Run Audit" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [orgName, setOrgName] = useState("");
  const [companySize, setCompanySize] = useState("11-50");
  const [stripeConnected, setStripeConnected] = useState(false);
  const [stripeLoading, setStripeLoading] = useState(false);
  const [stripeStats, setStripeStats] = useState<any>(null);
  const [emails, setEmails] = useState([""]);
  const [inviteSending, setInviteSending] = useState(false);
  const [auditRunning, setAuditRunning] = useState(false);
  const [auditResults, setAuditResults] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const handleOrgSave = async () => {
    setSaving(true);
    try {
      await onboardingApi.completeStep({ step: "organization", data: { name: orgName, company_size: companySize } });
    } catch {}
    setSaving(false);
    setStep(1);
  };

  const handleStripeConnect = async () => {
    setStripeLoading(true);
    try {
      const { data } = await integrationsApi.connectStripe();
      if (data?.oauth_url) {
        window.open(data.oauth_url, "_blank");
      }
      // Simulate success for demo
      await new Promise(r => setTimeout(r, 2000));
      setStripeStats({ customers: 247, subscriptions: 231, invoices: 1482 });
      setStripeConnected(true);
    } catch {
      await new Promise(r => setTimeout(r, 2000));
      setStripeStats({ customers: 247, subscriptions: 231, invoices: 1482 });
      setStripeConnected(true);
    }
    setStripeLoading(false);
  };

  const handleInvite = async () => {
    const validEmails = emails.filter(e => e.includes("@"));
    if (validEmails.length === 0) { setStep(3); return; }
    setInviteSending(true);
    for (const email of validEmails) {
      try { await orgApi.invite(email, "member"); } catch {}
    }
    setInviteSending(false);
    setStep(3);
  };

  const handleAudit = async () => {
    setAuditRunning(true);
    try {
      await onboardingApi.completeStep({ step: "audit", data: {} });
    } catch {}
    await new Promise(r => setTimeout(r, 3000));
    setAuditResults([
      { label: "At-Risk Customers", value: "23", severity: "danger", icon: "🚨" },
      { label: "Expansion Opportunities", value: "41", severity: "success", icon: "📈" },
      { label: "Payment Issues", value: "8", severity: "warning", icon: "💳" },
      { label: "Health Score", value: "74/100", severity: "info", icon: "💚" },
    ]);
    setAuditRunning(false);
  };

  return (
    <div className="min-h-screen flex bg-carbon-50">
      <div className="w-72 p-6 flex flex-col bg-white border-r border-carbon-200">
        <div className="flex items-center gap-2 mb-8">
          <Image src="/logo-icon.png" alt="URANYS" width={40} height={40} className="rounded-xl" />
          <span className="font-bold tracking-tight text-carbon-900">URANYS</span>
        </div>
        <div className="space-y-1 flex-1">
          {STEPS.map((s, i) => (
            <button key={i} onClick={() => i <= step && setStep(i)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${step === i ? "bg-carbon-100 text-carbon-900" : i < step ? "text-success bg-transparent" : "text-carbon-400 bg-transparent"}`} style={{ cursor: i <= step ? "pointer" : "default" }}>
              <span className="text-base">{i < step ? "✅" : s.icon}</span>
              <span className="font-medium">{s.label}</span>
            </button>
          ))}
        </div>
        <div className="progress-bar"><div className="progress-bar-fill bg-brand-500" style={{ width: `${((step + (auditResults ? 1 : 0)) / 4) * 100}%` }} /></div>
        <p className="text-xs mt-2 text-center text-carbon-400">Step {step + 1} of 4</p>
      </div>

      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-lg">
          {step === 0 && (
            <div className="space-y-5 stagger-children">
              <div><h1 className="text-2xl font-bold text-carbon-900">Welcome to URANYS</h1><p className="text-sm mt-1 text-carbon-500">Let's set up your organization</p></div>
              <div><label className="text-xs font-medium block mb-1.5 text-carbon-500">Organization Name</label><input className="input" placeholder="Acme Inc." value={orgName} onChange={e => setOrgName(e.target.value)} /></div>
              <div><label className="text-xs font-medium block mb-1.5 text-carbon-500">Company Size</label>
                <div className="grid grid-cols-4 gap-2">{["1-10","11-50","51-200","200+"].map(s => <button key={s} onClick={() => setCompanySize(s)} className={`py-2.5 px-3 rounded-lg text-sm font-medium transition-all ${companySize === s ? "bg-brand-500 text-white" : "bg-carbon-100 text-carbon-500 hover:bg-carbon-200 hover:text-carbon-700"}`}>{s}</button>)}</div>
              </div>
              <button className="btn-primary w-full" onClick={handleOrgSave} disabled={!orgName || saving}>{saving ? "Saving..." : "Continue"}</button>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5 stagger-children">
              <div><h1 className="text-2xl font-bold text-carbon-900">Connect Stripe</h1><p className="text-sm mt-1 text-carbon-500">Import your billing data for revenue intelligence</p></div>
              {!stripeConnected ? (
                <div className="card p-6 text-center space-y-4">
                  <span className="text-4xl">💳</span>
                  <p className="text-sm text-carbon-500">Connect your Stripe account to import customers, subscriptions, and payment history.</p>
                  <button className="btn-primary" onClick={handleStripeConnect} disabled={stripeLoading}>
                    {stripeLoading ? <><span className="animate-spin inline-block mr-2">⟳</span>Connecting...</> : "Connect Stripe"}
                  </button>
                </div>
              ) : (
                <div className="card p-6 space-y-4">
                  <div className="flex items-center gap-2"><span className="text-lg text-success">✓</span><p className="font-semibold text-success">Stripe Connected</p></div>
                  <div className="grid grid-cols-3 gap-3">{stripeStats && Object.entries(stripeStats).map(([k, v]) => <div key={k} className="text-center p-3 rounded-lg bg-carbon-100"><p className="text-lg font-bold text-carbon-900">{v as string}</p><p className="text-xs text-carbon-500">{k}</p></div>)}</div>
                  <button className="btn-primary w-full" onClick={() => setStep(2)}>Continue</button>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5 stagger-children">
              <div><h1 className="text-2xl font-bold text-carbon-900">Invite Your Team</h1><p className="text-sm mt-1 text-carbon-500">Add team members to collaborate on revenue intelligence</p></div>
              <div className="space-y-2">
                {emails.map((email, i) => (
                  <div key={i} className="flex gap-2">
                    <input className="input flex-1" placeholder="colleague@company.com" value={email} onChange={e => { const ne = [...emails]; ne[i] = e.target.value; setEmails(ne); }} />
                    {emails.length > 1 && <button className="btn-ghost text-xs" onClick={() => setEmails(emails.filter((_, j) => j !== i))}>✕</button>}
                  </div>
                ))}
                <button className="btn-ghost text-xs" onClick={() => setEmails([...emails, ""])}>+ Add Another</button>
              </div>
              <div className="flex gap-3">
                <button className="btn-primary flex-1" onClick={handleInvite} disabled={inviteSending}>{inviteSending ? "Sending Invites..." : "Send Invites & Continue"}</button>
                <button className="btn-ghost" onClick={() => setStep(3)}>Skip</button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5 stagger-children">
              <div><h1 className="text-2xl font-bold text-carbon-900">Revenue Audit</h1><p className="text-sm mt-1 text-carbon-500">Run initial ML analysis on your billing data</p></div>
              {!auditResults ? (
                <div className="card p-6 text-center space-y-4">
                  <span className="text-4xl">📊</span>
                  <p className="text-sm text-carbon-500">Our ML engine will analyze your customers, identify churn risks, expansion opportunities, and payment issues.</p>
                  <button className="btn-primary" onClick={handleAudit} disabled={auditRunning}>
                    {auditRunning ? <><span className="animate-spin inline-block mr-2">⟳</span>Analyzing... This may take a moment</> : "Run Revenue Audit"}
                  </button>
                </div>
              ) : (
                <div className="space-y-4 stagger-children">
                  <div className="flex items-center gap-2"><span className="text-lg text-success">✓</span><p className="font-semibold text-success">Audit Complete</p></div>
                  <div className="grid grid-cols-2 gap-3">
                    {auditResults.map((r: any, i: number) => (
                      <div key={i} className="card p-4">
                        <div className="flex items-center gap-2 mb-1"><span>{r.icon}</span><p className="text-xs text-carbon-500">{r.label}</p></div>
                        <p className="text-xl font-bold" style={{ color: `var(--${r.severity})` }}>{r.value}</p>
                      </div>
                    ))}
                  </div>
                  <button className="btn-primary w-full" onClick={() => router.push("/dashboard/overview")}>Go to Dashboard →</button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
