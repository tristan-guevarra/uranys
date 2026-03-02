"use client";
import { useState, useEffect } from "react";
import { useBillingPlans, useCurrentSubscription } from "@/hooks/useApi";
import { billingApi } from "@/lib/api";

const fallbackPlans = [
  { id: "starter", name: "Starter", price_monthly: 49, price_annual: 39, features: ["Up to 100 customers","Basic churn scoring","Email alerts","5 playbooks"], customer_limit: 100 },
  { id: "growth", name: "Growth", price_monthly: 149, price_annual: 119, features: ["Up to 500 customers","Advanced ML models","Slack + Email alerts","Unlimited playbooks","Cohort analysis"], customer_limit: 500, popular: true },
  { id: "scale", name: "Scale", price_monthly: 399, price_annual: 319, features: ["Unlimited customers","All ML models","Priority support","Custom integrations","API access","Dedicated CSM"], customer_limit: 999999 },
];

export default function BillingPage() {
  const { data: plansData } = useBillingPlans();
  const { data: subData } = useCurrentSubscription();
  const [annual, setAnnual] = useState(false);
  const [upgrading, setUpgrading] = useState<string | null>(null);

  const plans = plansData?.length ? plansData : fallbackPlans;
  const currentPlan = subData?.plan_id || "growth";
  const customerCount = subData?.customer_count || 247;
  const customerLimit = subData?.customer_limit || 500;
  const renewalDate = subData?.renewal_date || "Apr 15, 2026";

  const handleUpgrade = async (planId: string) => {
    setUpgrading(planId);
    try {
      const { data } = await billingApi.checkout({ plan_id: planId, annual });
      if (data?.checkout_url) window.open(data.checkout_url, "_blank");
      else alert(`Upgrade to ${planId} initiated. In production, this redirects to Stripe Checkout.`);
    } catch {
      alert(`Upgrade to ${planId} plan initiated. Stripe Checkout would open in production.`);
    }
    setUpgrading(null);
  };

  return (
    <div className="space-y-6 stagger-children">
      <div><h2 className="text-lg font-semibold text-carbon-900">Billing & Plans</h2><p className="text-sm text-carbon-500">Manage your subscription and payment methods</p></div>

      <div className="card p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-carbon-500">Current Plan</p>
            <p className="text-lg font-bold mt-0.5 text-brand-600">{plans.find((p: any) => p.id === currentPlan)?.name || "Growth"}</p>
            <p className="text-xs mt-1 text-carbon-500">Renews {renewalDate}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-carbon-500">Usage</p>
            <p className="text-sm font-mono font-medium text-carbon-900">{customerCount} / {customerLimit} customers</p>
            <div className="progress-bar mt-1.5" style={{ width: 120 }}><div className="progress-bar-fill" style={{ width: `${Math.min(100, (customerCount / customerLimit) * 100)}%`, background: customerCount / customerLimit > 0.8 ? "var(--warning)" : "var(--brand-500)" }} /></div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center gap-3">
        <span className={`text-sm ${annual ? "text-carbon-400" : "text-carbon-900"}`}>Monthly</span>
        <button className={`toggle-switch ${annual ? "bg-brand-500" : "bg-carbon-300"}`} data-active={annual} onClick={() => setAnnual(!annual)}><div className="toggle-thumb" style={{ transform: annual ? "translateX(18px)" : "translateX(2px)" }} /></button>
        <span className={`text-sm ${annual ? "text-carbon-900" : "text-carbon-400"}`}>Annual</span>
        {annual && <span className="badge badge-success text-[10px]">Save 20%</span>}
      </div>

      <div className="grid grid-cols-3 gap-4">
        {plans.map((plan: any) => (
          <div key={plan.id} className={`card p-5 relative ${plan.popular ? "ring-2 ring-brand-500" : ""}`}>
            {plan.popular && <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full text-[10px] font-bold bg-brand-500 text-white">POPULAR</div>}
            <p className="text-sm font-semibold text-carbon-900">{plan.name}</p>
            <p className="mt-2"><span className="text-2xl font-bold text-carbon-900">${annual ? plan.price_annual : plan.price_monthly}</span><span className="text-xs text-carbon-400">/mo</span></p>
            <ul className="mt-4 space-y-2">{(Array.isArray(plan.features) ? plan.features : Object.entries(plan.features || {}).filter(([, v]: any) => v).map(([k]: any) => k.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()))).map((f: string, i: number) => <li key={i} className="flex items-center gap-2 text-xs text-carbon-500"><span style={{ color: "var(--success)" }}>&#10003;</span>{f}</li>)}</ul>
            <button className={plan.id === currentPlan ? "btn-secondary w-full mt-4 text-xs" : "btn-primary w-full mt-4 text-xs"} disabled={plan.id === currentPlan || upgrading === plan.id} onClick={() => handleUpgrade(plan.id)}>{plan.id === currentPlan ? "Current Plan" : upgrading === plan.id ? "Processing..." : "Upgrade"}</button>
          </div>
        ))}
      </div>

      <div className="card p-5">
        <h3 className="text-sm font-semibold text-carbon-900 mb-3">Payment Method</h3>
        <div className="flex items-center justify-between p-3 rounded-lg bg-carbon-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-7 rounded flex items-center justify-center text-[10px] font-bold" style={{ background: "linear-gradient(135deg, #1a1f71, #2d5fdc)", color: "white" }}>VISA</div>
            <div><p className="text-sm font-medium text-carbon-900">&bull;&bull;&bull;&bull; &bull;&bull;&bull;&bull; &bull;&bull;&bull;&bull; 4242</p><p className="text-xs text-carbon-500">Expires 12/27</p></div>
          </div>
          <button className="btn-ghost text-xs" onClick={() => alert("In production, this opens Stripe's payment method update portal.")}>Update</button>
        </div>
      </div>

      <div className="card overflow-hidden">
        <h3 className="text-sm font-semibold p-4 pb-2 text-carbon-900">Invoice History</h3>
        <table className="w-full text-sm">
          <thead><tr className="bg-carbon-50 border-b border-carbon-200">
            {["Date","Amount","Status",""].map(h => <th key={h} className="text-left py-2.5 px-4 text-xs font-semibold text-carbon-400">{h}</th>)}
          </tr></thead>
          <tbody>{[
            { date: "Feb 1, 2026", amount: "$149.00", status: "paid" },
            { date: "Jan 1, 2026", amount: "$149.00", status: "paid" },
            { date: "Dec 1, 2025", amount: "$149.00", status: "paid" },
            { date: "Nov 1, 2025", amount: "$149.00", status: "paid" },
          ].map((inv, i) => (
            <tr key={i} className="table-row">
              <td className="py-2.5 px-4 text-carbon-900">{inv.date}</td>
              <td className="py-2.5 px-4 font-mono text-carbon-900">{inv.amount}</td>
              <td className="py-2.5 px-4"><span className="badge badge-success">{inv.status}</span></td>
              <td className="py-2.5 px-4"><button className="btn-ghost text-xs" onClick={() => alert(`Invoice PDF for ${inv.date} would download. In production, this fetches from Stripe.`)}>Download</button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}
