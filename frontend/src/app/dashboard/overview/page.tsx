'use client';

import { useDashboardOverview } from '@/hooks/useApi';
import { formatCurrency, formatNumber, formatPercent, riskBadgeColor, healthGradeColor, formatRelative } from '@/lib/utils';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, RadialBarChart, RadialBar
} from 'recharts';
import {
  TrendingUp, TrendingDown, AlertTriangle, DollarSign, Shield,
  Users, Activity, ArrowUpRight, ArrowDownRight, Zap, Target,
  Sparkles, ChevronRight, ExternalLink, RefreshCw
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

const RISK_COLORS: Record<string, string> = {
  low: '#2ed573', medium: '#ffa502', high: '#ff7f50', critical: '#ff4757'
};

const TOOLTIP_STYLE = {
  contentStyle: {
    background: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
    boxShadow: '0 16px 48px -8px rgba(0,0,0,0.1)',
    padding: '12px 16px',
  },
  labelStyle: { color: '#64748b', fontWeight: 600, marginBottom: 4, fontSize: 12 },
  itemStyle: { color: '#0f172a', fontSize: 13 },
};

export default function OverviewPage() {
  const { data, isLoading, error, refetch } = useDashboardOverview();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setTimeout(() => setRefreshing(false), 800);
  };

  if (isLoading) return <LoadingSkeleton />;
  if (error || !data) return (
    <div className="flex flex-col items-center justify-center py-32 gap-4">
      <div className="h-16 w-16 rounded-2xl bg-danger/10 flex items-center justify-center">
        <AlertTriangle className="h-8 w-8 text-danger" />
      </div>
      <p className="text-carbon-400 text-sm">Failed to load dashboard data</p>
      <button onClick={() => refetch()} className="btn-primary text-sm">Retry</button>
    </div>
  );

  const riskPieData = data.risk_distribution
    ? Object.entries(data.risk_distribution).map(([key, value]) => ({ name: key, value: value as number }))
    : [];

  const healthRadial = [{ name: 'Health', value: data.health_score, fill: healthGradeColor(data.health_grade).includes('green') ? '#2ed573' : healthGradeColor(data.health_grade).includes('yellow') ? '#ffa502' : '#ff4757' }];

  return (
    <div className="space-y-6 stagger-children">
      {/* header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-brand-600 bg-brand-50 rounded-lg px-2.5 py-1 border border-brand-200">
              <Sparkles className="h-3 w-3" />
              AI-POWERED INSIGHTS
            </div>
          </div>
          <h1 className="text-2xl font-bold text-carbon-900 tracking-tight">Revenue Intelligence</h1>
          <p className="text-carbon-500 text-sm mt-1">Real-time analysis across {formatNumber(data.total_customers)} accounts</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleRefresh}
            className="btn-ghost text-xs"
            disabled={refreshing}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Syncing...' : 'Refresh'}
          </button>
          <Link href="/dashboard/risk-table" className="btn-primary text-sm">
            View Risk Table <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* health score + key metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-6 gap-4">
        {/* health score card */}
        <div className="lg:col-span-2 card relative overflow-hidden">
          {/* ambient glow */}
          <div className="absolute -top-20 -right-20 w-48 h-48 rounded-full opacity-[0.06]"
               style={{ background: 'radial-gradient(circle, var(--brand-500), transparent)' }} />
          <div className="relative flex flex-col items-center text-center py-2">
            <p className="metric-label mb-4">Platform Health Score</p>

            {/* circular gauge */}
            <div className="relative w-40 h-40">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="52" stroke="#e2e8f0" strokeWidth="8" fill="none" />
                <circle cx="60" cy="60" r="52" stroke="url(#healthGrad)" strokeWidth="8" fill="none"
                  strokeLinecap="round" strokeDasharray={`${(data.health_score / 100) * 327} 327`}
                  style={{ transition: 'stroke-dasharray 1s ease' }}
                />
                <defs>
                  <linearGradient id="healthGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#3366ff" />
                    <stop offset="100%" stopColor="#2ed573" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`text-5xl font-bold ${healthGradeColor(data.health_grade)}`}>
                  {data.health_grade}
                </span>
                <span className="text-lg font-bold text-carbon-900 tabular-nums">{data.health_score}</span>
              </div>
            </div>

            {/* breakdown bars */}
            {data.health_breakdown && (
              <div className="mt-5 w-full space-y-2.5 px-2">
                {Object.entries(data.health_breakdown).map(([key, val]) => (
                  <div key={key} className="flex items-center gap-3">
                    <span className="text-[11px] text-carbon-500 w-20 text-right capitalize">{key.replace(/_/g, ' ')}</span>
                    <div className="flex-1 h-1.5 rounded-full bg-carbon-100 overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-700 ease-out"
                        style={{
                          width: `${val}%`,
                          background: `linear-gradient(90deg, var(--brand-500), ${Number(val) > 70 ? '#2ed573' : Number(val) > 40 ? '#ffa502' : '#ff4757'})`
                        }}
                      />
                    </div>
                    <span className="text-[11px] font-semibold text-carbon-700 w-8 tabular-nums">{val as number}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* key metrics 2x2 */}
        <div className="lg:col-span-4 grid grid-cols-2 gap-4">
          <MetricCard
            label="Monthly Recurring Revenue"
            value={formatCurrency(data.mrr)}
            change="+4.2% vs last month"
            positive
            icon={DollarSign}
            accent="brand"
          />
          <MetricCard
            label="Revenue at Risk"
            value={formatCurrency(data.revenue_at_risk)}
            change={`${data.at_risk_customers} accounts flagged`}
            positive={false}
            icon={AlertTriangle}
            accent="danger"
          />
          <MetricCard
            label="Expansion Pipeline"
            value={formatCurrency(data.expansion_potential)}
            change="Ready for upsell"
            positive
            icon={TrendingUp}
            accent="success"
          />
          <MetricCard
            label="Recovery Gap"
            value={formatCurrency(data.recovery_gap)}
            change="Failed payment revenue"
            positive={false}
            icon={Target}
            accent="warning"
          />
        </div>
      </div>

      {/* secondary metrics row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <MiniMetric label="Annual Recurring Revenue" value={formatCurrency(data.arr)} icon={DollarSign} />
        <MiniMetric
          label="Net Revenue Retention"
          value={formatPercent(data.net_revenue_retention)}
          icon={Activity}
          color={data.net_revenue_retention >= 100 ? 'text-success' : 'text-warning'}
        />
        <MiniMetric label="Total Customers" value={formatNumber(data.total_customers)} icon={Users} />
        <MiniMetric label="At-Risk Customers" value={String(data.at_risk_customers)} icon={AlertTriangle} color="text-danger" />
      </div>

      {/* charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* mrr trend */}
        <div className="lg:col-span-2 card">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-sm font-semibold text-carbon-900">MRR Trend</h3>
              <p className="text-xs text-carbon-500 mt-0.5">Monthly recurring revenue trajectory</p>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-carbon-500">
              <div className="h-2 w-2 rounded-full bg-brand-500" /> MRR
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.mrr_trend || []}>
                <defs>
                  <linearGradient id="mrrGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3366ff" stopOpacity={0.2} />
                    <stop offset="100%" stopColor="#3366ff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} />
                <Tooltip {...TOOLTIP_STYLE} formatter={(value: number) => [formatCurrency(value), 'MRR']} />
                <Area type="monotone" dataKey="mrr" stroke="#3366ff" strokeWidth={2.5} fill="url(#mrrGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* risk distribution */}
        <div className="card flex flex-col">
          <h3 className="text-sm font-semibold text-carbon-900 mb-1">Risk Distribution</h3>
          <p className="text-xs text-carbon-500 mb-4">Customer health breakdown</p>
          <div className="flex-1 flex items-center justify-center">
            <div className="h-48 w-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={riskPieData} cx="50%" cy="50%" innerRadius={52} outerRadius={76} paddingAngle={3} dataKey="value" strokeWidth={0}>
                    {riskPieData.map((entry) => (
                      <Cell key={entry.name} fill={RISK_COLORS[entry.name] || '#60636d'} />
                    ))}
                  </Pie>
                  <Tooltip {...TOOLTIP_STYLE} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-4 pt-4" style={{ borderTop: '1px solid var(--surface-border)' }}>
            {riskPieData.map((item) => (
              <div key={item.name} className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-carbon-50 transition-colors">
                <div className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: RISK_COLORS[item.name] }} />
                <span className="text-xs text-carbon-400 capitalize flex-1">{item.name}</span>
                <span className="text-xs font-semibold text-carbon-900 tabular-nums">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* active alerts */}
      <div className="card">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-sm font-semibold text-carbon-900">Active Signals</h3>
            <p className="text-xs text-carbon-500 mt-0.5">Revenue intelligence alerts requiring attention</p>
          </div>
          <Link href="/alerts" className="btn-ghost text-xs">
            View all <ChevronRight className="h-3 w-3" />
          </Link>
        </div>
        <div className="space-y-2">
          {(data.top_alerts || []).slice(0, 5).map((alert: any, i: number) => (
            <div key={alert.id}
              className="flex items-start gap-4 px-4 py-3.5 rounded-xl transition-all duration-200 hover:bg-carbon-50 group"
              style={{ borderBottom: i < 4 ? '1px solid #e2e8f0' : 'none' }}
            >
              <div className={`shrink-0 mt-0.5 badge ${
                alert.severity === 'critical' ? 'badge-danger' :
                alert.severity === 'high' ? 'badge-warning' :
                'badge-info'
              }`}>
                {alert.severity}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-carbon-800 group-hover:text-carbon-900 transition-colors">{alert.title}</p>
                <p className="text-xs text-carbon-500 mt-0.5 truncate">{alert.message}</p>
              </div>
              <span className="text-[11px] text-carbon-400 shrink-0 tabular-nums">{formatRelative(alert.created_at)}</span>
            </div>
          ))}
          {(!data.top_alerts || data.top_alerts.length === 0) && (
            <div className="flex flex-col items-center py-10 gap-3">
              <div className="h-10 w-10 rounded-xl bg-success/10 flex items-center justify-center">
                <Shield className="h-5 w-5 text-success" />
              </div>
              <p className="text-sm text-carbon-500">All clear — no active alerts</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* sub-components */

function MetricCard({ label, value, change, positive, icon: Icon, accent }: {
  label: string; value: string; change: string; positive: boolean;
  icon: any; accent: 'brand' | 'danger' | 'success' | 'warning';
}) {
  const colors = {
    brand:   { icon: 'text-brand-600', iconBg: 'rgba(69,115,168,0.08)', glow: 'rgba(69,115,168,0.04)' },
    danger:  { icon: 'text-danger', iconBg: 'rgba(255,71,87,0.08)', glow: 'rgba(255,71,87,0.04)' },
    success: { icon: 'text-success', iconBg: 'rgba(46,213,115,0.08)', glow: 'rgba(46,213,115,0.04)' },
    warning: { icon: 'text-warning', iconBg: 'rgba(255,165,2,0.08)', glow: 'rgba(255,165,2,0.04)' },
  };
  const c = colors[accent];

  return (
    <div className="card relative overflow-hidden group glass-hover">
      {/* subtle ambient */}
      <div className="absolute -top-12 -right-12 w-32 h-32 rounded-full" style={{ background: `radial-gradient(circle, ${c.glow}, transparent)` }} />
      <div className="relative">
        <div className="flex items-center justify-between mb-4">
          <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${c.icon}`} style={{ background: c.iconBg }}>
            <Icon className="h-[18px] w-[18px]" />
          </div>
          <div className={`flex items-center gap-1 text-xs font-medium ${positive ? 'text-success' : 'text-carbon-500'}`}>
            {positive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
          </div>
        </div>
        <p className="metric-value">{value}</p>
        <div className="flex items-center justify-between mt-2 gap-2">
          <p className="text-[11px] font-medium text-carbon-500 truncate">{label}</p>
          <span className="text-[11px] font-medium text-carbon-500 truncate text-right">{change}</span>
        </div>
      </div>
    </div>
  );
}

function MiniMetric({ label, value, icon: Icon, color }: { label: string; value: string; icon: any; color?: string }) {
  return (
    <div className="glass rounded-xl px-4 py-3.5 flex items-center gap-3 glass-hover">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-carbon-100">
        <Icon className="h-4 w-4 text-carbon-500" />
      </div>
      <div className="min-w-0">
        <p className={`text-lg font-bold tabular-nums ${color || 'text-carbon-900'}`}>{value}</p>
        <p className="text-[11px] text-carbon-500 truncate">{label}</p>
      </div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <div>
          <div className="skeleton h-5 w-32 mb-2" />
          <div className="skeleton h-8 w-56 mb-1" />
          <div className="skeleton h-4 w-40" />
        </div>
        <div className="skeleton h-10 w-36 rounded-xl" />
      </div>
      <div className="grid grid-cols-6 gap-4">
        <div className="col-span-2 skeleton h-72" />
        <div className="col-span-4 grid grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-32" />)}
        </div>
      </div>
      <div className="grid grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-16" />)}
      </div>
      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2 skeleton h-80" />
        <div className="skeleton h-80" />
      </div>
    </div>
  );
}
