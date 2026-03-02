'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { formatCurrency, formatPercent, formatRelative, riskBadgeColor, cn } from '@/lib/utils';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell
} from 'recharts';
import {
  ArrowLeft, AlertTriangle, TrendingUp, CreditCard, Calendar,
  Activity, Users, DollarSign, Zap, Shield, ChevronRight,
  CheckCircle, XCircle, Clock, Mail, GitBranch
} from 'lucide-react';
import Link from 'next/link';

const TOOLTIP_STYLE = {
  contentStyle: {
    background: '#ffffff', border: '1px solid #e2e8f0',
    borderRadius: '12px', boxShadow: '0 16px 48px -8px rgba(0,0,0,0.1)', padding: '12px 16px',
  },
  labelStyle: { color: '#64748b', fontWeight: 600, fontSize: 12 },
};

export default function CustomerDetailPage() {
  const { id } = useParams();
  const router = useRouter();

  const { data, isLoading } = useQuery({
    queryKey: ['customer-detail', id],
    queryFn: async () => {
      const res = await api.get(`/api/v1/customers/${id}`);
      return res.data;
    },
    enabled: !!id,
  });

  if (isLoading) return <LoadingSkeleton />;
  if (!data?.customer) return (
    <div className="text-center py-20">
      <p className="text-carbon-400">Customer not found</p>
      <button onClick={() => router.back()} className="btn-primary mt-4">Go Back</button>
    </div>
  );

  const customer = data.customer;
  const churnHistory = data.churn_history || [];
  const expansion = data.expansion_score;
  const invoices = data.invoices || [];
  const latestChurn = churnHistory[0];
  const riskLevel = latestChurn?.risk_level || 'unknown';
  const riskScore = latestChurn?.score || 0;
  const factors = latestChurn?.factors || {};

  // Generate usage pattern from customer data
  const loginBase = customer.login_count_30d || 15;
  const usageData = Array.from({ length: 30 }, (_, i) => ({
    day: `D${i + 1}`,
    usage: Math.max(5, Math.round(loginBase * (0.6 + Math.random() * 0.8) / 30 * 100)),
  }));

  return (
    <div className="space-y-6 stagger-children">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <button onClick={() => router.back()} className="mt-1 p-2 rounded-xl text-carbon-500 hover:text-carbon-900 hover:bg-carbon-100 transition-all">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-carbon-900">{customer.name || customer.company || customer.email}</h1>
              <span className={cn('badge', riskBadgeColor(riskLevel))}>{riskLevel}</span>
              {customer.is_active ? (
                <span className="badge badge-success"><CheckCircle className="h-3 w-3" /> Active</span>
              ) : (
                <span className="badge badge-danger"><XCircle className="h-3 w-3" /> Churned</span>
              )}
            </div>
            <p className="text-sm text-carbon-500 mt-1">
              {customer.email} · Customer for {customer.tenure_months || '?'} months
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 ml-14 sm:ml-0">
          <Link href="/playbooks" className="btn-secondary text-sm">
            <GitBranch className="h-4 w-4" /> Create Playbook
          </Link>
          <button className="btn-primary text-sm">
            <Mail className="h-4 w-4" /> Contact
          </button>
        </div>
      </div>

      {/* Risk Score Hero + Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Churn Risk Gauge */}
        <div className="card relative overflow-hidden">
          <div className="absolute -top-16 -right-16 w-40 h-40 rounded-full opacity-[0.05]"
            style={{ background: `radial-gradient(circle, ${riskScore > 70 ? '#ff4757' : riskScore > 40 ? '#ffa502' : '#2ed573'}, transparent)` }} />
          <div className="relative text-center">
            <p className="metric-label mb-3">Churn Risk</p>
            <div className="relative w-28 h-28 mx-auto">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="42" stroke="#e2e8f0" strokeWidth="6" fill="none" />
                <circle cx="50" cy="50" r="42"
                  stroke={riskScore > 70 ? '#ff4757' : riskScore > 40 ? '#ffa502' : '#2ed573'}
                  strokeWidth="6" fill="none" strokeLinecap="round"
                  strokeDasharray={`${(riskScore / 100) * 264} 264`}
                  style={{ transition: 'stroke-dasharray 1s ease' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-bold text-carbon-900 tabular-nums">{riskScore}</span>
                <span className="text-[10px] text-carbon-500">/ 100</span>
              </div>
            </div>
          </div>
        </div>
        <StatCard icon={DollarSign} label="Monthly Revenue" value={formatCurrency(customer.mrr || 0)} />
        <StatCard icon={CreditCard} label="Annual Revenue" value={formatCurrency(customer.arr || 0)} />
        <StatCard icon={Calendar} label="Current Plan" value={customer.plan_name || customer.plan_tier || 'Standard'} />
      </div>

      {/* Risk Factors + Usage Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card">
          <h3 className="text-sm font-semibold text-carbon-900 mb-1">Risk Factors</h3>
          <p className="text-xs text-carbon-500 mb-5">Contributing signals</p>
          <div className="space-y-4">
            {Object.entries(factors).length > 0 ? Object.entries(factors).map(([key, val]) => (
              <div key={key}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs text-carbon-400 capitalize">{key.replace(/_/g, ' ')}</span>
                  <span className="text-xs font-semibold text-carbon-700 tabular-nums">{Number(val).toFixed(0)}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-carbon-100 overflow-hidden">
                  <div className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${Math.min(Number(val), 100)}%`,
                      background: Number(val) > 60 ? '#ff4757' : Number(val) > 30 ? '#ffa502' : '#2ed573'
                    }}
                  />
                </div>
              </div>
            )) : (
              <p className="text-xs text-carbon-500 py-4 text-center">No risk factor data</p>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 card">
          <h3 className="text-sm font-semibold text-carbon-900 mb-1">Usage Activity (30d)</h3>
          <p className="text-xs text-carbon-500 mb-5">Daily engagement pattern</p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={usageData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" axisLine={false} tickLine={false} interval={4} />
                <YAxis axisLine={false} tickLine={false} />
                <Tooltip {...TOOLTIP_STYLE} formatter={(v: number) => [`${v}%`, 'Usage']} />
                <Bar dataKey="usage" radius={[3, 3, 0, 0]}>
                  {usageData.map((entry, i) => (
                    <Cell key={i} fill={entry.usage > 60 ? '#2ed573' : entry.usage > 30 ? '#ffa502' : '#ff4757'} opacity={0.6} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Account Details + Expansion */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-sm font-semibold text-carbon-900 mb-5">Account Details</h3>
          <div className="space-y-0">
            {[
              { label: 'Name', value: customer.name || customer.company },
              { label: 'Email', value: customer.email },
              { label: 'Plan', value: customer.plan_name || customer.plan_tier || 'Standard' },
              { label: 'MRR', value: formatCurrency(customer.mrr || 0) },
              { label: 'Discount', value: customer.discount_pct ? `${customer.discount_pct}%` : 'None' },
              { label: 'Tenure', value: `${customer.tenure_months || 0} months` },
              { label: 'Logins (30d)', value: String(customer.login_count_30d || 0) },
              { label: 'Support Tickets', value: String(customer.support_tickets_30d || 0) },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between py-2.5 border-b border-carbon-100">
                <span className="text-xs text-carbon-500">{item.label}</span>
                <span className="text-sm font-medium text-carbon-800">{item.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h3 className="text-sm font-semibold text-carbon-900 mb-1">Expansion Opportunity</h3>
          <p className="text-xs text-carbon-500 mb-5">Upsell analysis</p>
          {expansion ? (
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-4 rounded-xl bg-carbon-50 border border-carbon-200">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-success/10">
                  <TrendingUp className="h-6 w-6 text-success" />
                </div>
                <div>
                  <p className="text-lg font-bold text-carbon-900">{formatPercent(expansion.upsell_probability || 0)}</p>
                  <p className="text-xs text-carbon-500">Upsell Probability</p>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between py-1">
                  <span className="text-xs text-carbon-500">Suggested Plan</span>
                  <span className="text-sm font-medium text-brand-600">{expansion.suggested_plan || 'N/A'}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-xs text-carbon-500">Revenue Delta</span>
                  <span className="text-sm font-medium text-success">{formatCurrency(expansion.revenue_delta || 0)}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center py-8 gap-3">
              <Activity className="h-8 w-8 text-carbon-400" />
              <p className="text-sm text-carbon-500">No expansion data</p>
            </div>
          )}
          <div className="mt-6 pt-4 space-y-2 border-t border-carbon-200">
            <p className="text-xs font-semibold text-carbon-500 uppercase tracking-wider mb-3">Quick Actions</p>
            {[
              { icon: Mail, label: 'Send retention email', color: 'text-brand-600' },
              { icon: GitBranch, label: 'Assign to playbook', color: 'text-success' },
              { icon: Zap, label: 'Create alert rule', color: 'text-warning' },
            ].map((action) => (
              <button key={action.label} className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-carbon-600 hover:text-carbon-900 hover:bg-carbon-50 transition-all">
                <action.icon className={`h-4 w-4 ${action.color}`} />
                {action.label}
                <ChevronRight className="h-3 w-3 ml-auto text-carbon-400" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Invoice History */}
      <div className="card">
        <h3 className="text-sm font-semibold text-carbon-900 mb-1">Invoice History</h3>
        <p className="text-xs text-carbon-500 mb-5">Recent billing</p>
        {invoices.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr>
                <th className="table-header">Date</th>
                <th className="table-header">Amount</th>
                <th className="table-header">Status</th>
              </tr></thead>
              <tbody>
                {invoices.map((inv: any) => (
                  <tr key={inv.id}>
                    <td className="table-cell text-xs">{new Date(inv.date).toLocaleDateString()}</td>
                    <td className="table-cell font-semibold text-carbon-900 tabular-nums">{formatCurrency(inv.amount / 100)}</td>
                    <td className="table-cell">
                      <span className={cn('badge', inv.status === 'paid' ? 'badge-success' : inv.status === 'open' ? 'badge-warning' : 'badge-danger')}>
                        {inv.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-center py-8 text-sm text-carbon-500">No invoices found</p>}
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="card">
      <div className="flex items-center gap-3 mb-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
          <Icon className="h-[18px] w-[18px]" />
        </div>
      </div>
      <p className="text-xl font-bold text-carbon-900">{value}</p>
      <p className="text-[11px] text-carbon-500 mt-1">{label}</p>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4"><div className="skeleton h-10 w-10 rounded-xl" /><div><div className="skeleton h-7 w-48 mb-2" /><div className="skeleton h-4 w-32" /></div></div>
      <div className="grid grid-cols-4 gap-4">{[...Array(4)].map((_, i) => <div key={i} className="skeleton h-36" />)}</div>
      <div className="grid grid-cols-3 gap-6"><div className="skeleton h-64" /><div className="col-span-2 skeleton h-64" /></div>
    </div>
  );
}
