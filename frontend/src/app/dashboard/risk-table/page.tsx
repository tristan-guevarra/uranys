'use client';

import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { formatCurrency, riskBadgeColor, cn } from '@/lib/utils';
import { AlertTriangle, Search, Filter, ChevronRight, ArrowUpRight, TrendingDown, Shield, Users } from 'lucide-react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function RiskTablePage() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [minRisk, setMinRisk] = useState(0);
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['risk-table', page, minRisk],
    queryFn: async () => {
      const res = await api.get('/api/v1/customers/risk-table', { params: { page, per_page: 25, min_risk: minRisk } });
      return res.data;
    },
  });

  const items = (data?.items || []).filter((item: any) =>
    !search || item.name?.toLowerCase().includes(search.toLowerCase()) || item.email?.toLowerCase().includes(search.toLowerCase())
  );

  const stats = {
    critical: items.filter((i: any) => i.risk_level === 'critical').length,
    high: items.filter((i: any) => i.risk_level === 'high').length,
    medium: items.filter((i: any) => i.risk_level === 'medium').length,
    totalArr: items.reduce((s: number, i: any) => s + (i.arr || 0), 0),
  };

  return (
    <div className="space-y-6 stagger-children">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-carbon-900 tracking-tight">Revenue at Risk</h1>
          <p className="text-carbon-500 text-sm mt-1">Accounts sorted by churn probability</p>
        </div>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="glass rounded-xl px-4 py-3.5 flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-danger/10"><AlertTriangle className="h-4 w-4 text-danger" /></div>
          <div><p className="text-lg font-bold text-danger tabular-nums">{stats.critical}</p><p className="text-[11px] text-carbon-500">Critical</p></div>
        </div>
        <div className="glass rounded-xl px-4 py-3.5 flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-warning/10"><TrendingDown className="h-4 w-4 text-warning" /></div>
          <div><p className="text-lg font-bold text-warning tabular-nums">{stats.high}</p><p className="text-[11px] text-carbon-500">High Risk</p></div>
        </div>
        <div className="glass rounded-xl px-4 py-3.5 flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50"><Shield className="h-4 w-4 text-brand-600" /></div>
          <div><p className="text-lg font-bold text-brand-600 tabular-nums">{stats.medium}</p><p className="text-[11px] text-carbon-500">Medium</p></div>
        </div>
        <div className="glass rounded-xl px-4 py-3.5 flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-carbon-100"><Users className="h-4 w-4 text-carbon-500" /></div>
          <div><p className="text-lg font-bold text-carbon-900 tabular-nums">{formatCurrency(stats.totalArr)}</p><p className="text-[11px] text-carbon-500">Total ARR at Risk</p></div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-carbon-500" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search accounts..." className="input-field pl-10" />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-carbon-500" />
          {[{ label: 'All', val: 0 }, { label: 'Medium+', val: 40 }, { label: 'High+', val: 60 }, { label: 'Critical', val: 80 }].map(f => (
            <button key={f.val} onClick={() => { setMinRisk(f.val); setPage(1); }}
              className={cn('px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                minRisk === f.val ? 'bg-brand-50 text-brand-600 border border-brand-200' : 'text-carbon-500 hover:text-carbon-700 border border-transparent'
              )}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        {isLoading ? (
          <div className="p-8 space-y-3">{[...Array(5)].map((_, i) => <div key={i} className="skeleton h-14" />)}</div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3">
            <Shield className="h-10 w-10 text-carbon-400" />
            <p className="text-sm text-carbon-500">No accounts match your filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-carbon-50">
                  <th className="table-header">Account</th>
                  <th className="table-header">ARR</th>
                  <th className="table-header">Risk Score</th>
                  <th className="table-header">Risk Level</th>
                  <th className="table-header">Plan</th>
                  <th className="table-header hidden lg:table-cell">Tenure</th>
                  <th className="table-header hidden xl:table-cell">Suggested Action</th>
                  <th className="table-header w-10"></th>
                </tr>
              </thead>
              <tbody>
                {items.map((item: any) => (
                  <tr key={item.id}
                    onClick={() => router.push(`/customers/${item.id}`)}
                    className="cursor-pointer group hover:bg-carbon-50 transition-colors"
                  >
                    <td className="table-cell">
                      <div>
                        <p className="text-sm font-medium text-carbon-900 group-hover:text-brand-600 transition-colors">{item.name}</p>
                        <p className="text-xs text-carbon-500">{item.email}</p>
                      </div>
                    </td>
                    <td className="table-cell font-semibold text-carbon-900 tabular-nums">{formatCurrency(item.arr)}</td>
                    <td className="table-cell">
                      <div className="flex items-center gap-2">
                        <div className="w-12 h-1.5 rounded-full bg-carbon-100 overflow-hidden">
                          <div className="h-full rounded-full" style={{
                            width: `${item.risk_score}%`,
                            background: item.risk_score > 70 ? '#ff4757' : item.risk_score > 40 ? '#ffa502' : '#2ed573'
                          }} />
                        </div>
                        <span className="text-sm font-bold tabular-nums text-carbon-900">{item.risk_score}</span>
                      </div>
                    </td>
                    <td className="table-cell">
                      <span className={cn('badge', riskBadgeColor(item.risk_level))}>{item.risk_level}</span>
                    </td>
                    <td className="table-cell text-carbon-700">{item.plan || '—'}</td>
                    <td className="table-cell hidden lg:table-cell text-carbon-500">{item.tenure_months}mo</td>
                    <td className="table-cell hidden xl:table-cell">
                      <p className="text-xs text-carbon-500 max-w-[200px] truncate">{item.suggested_action}</p>
                    </td>
                    <td className="table-cell">
                      <ChevronRight className="h-4 w-4 text-carbon-400 group-hover:text-brand-600 transition-colors" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {data?.total > 25 && (
          <div className="flex items-center justify-between px-6 py-4" style={{ borderTop: '1px solid var(--surface-border)' }}>
            <p className="text-xs text-carbon-500">Showing {(page - 1) * 25 + 1}–{Math.min(page * 25, data.total)} of {data.total}</p>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn-secondary text-xs py-1.5 px-3 disabled:opacity-30">Prev</button>
              <button onClick={() => setPage(p => p + 1)} disabled={page * 25 >= data.total} className="btn-secondary text-xs py-1.5 px-3 disabled:opacity-30">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
