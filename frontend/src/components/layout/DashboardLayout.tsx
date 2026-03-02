'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { useUnreadCount } from '@/hooks/useApi';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard, Users, TrendingUp, GitBranch, Bell, Settings,
  Shield, LogOut, ChevronRight, AlertTriangle, BarChart3, Zap,
  CreditCard, Target, Activity, Menu, X, PieChart, Waves,
  Search, Command, Sparkles, ChevronDown
} from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';

const NAV_ITEMS = [
  { label: 'INTELLIGENCE', items: [
    { href: '/dashboard/overview', icon: LayoutDashboard, label: 'Executive Overview', badge: null },
    { href: '/dashboard/risk-table', icon: AlertTriangle, label: 'Revenue Risk', badge: null },
    { href: '/dashboard/expansion', icon: TrendingUp, label: 'Expansion', badge: null },
    { href: '/dashboard/cohorts', icon: BarChart3, label: 'Cohort Analysis', badge: null },
    { href: '/dashboard/concentration', icon: PieChart, label: 'Concentration', badge: null },
    { href: '/dashboard/payments', icon: CreditCard, label: 'Payment Recovery', badge: null },
    { href: '/dashboard/forecasting', icon: Waves, label: 'Forecasting', badge: null },
  ]},
  { label: 'AUTOMATION', items: [
    { href: '/playbooks', icon: GitBranch, label: 'Playbooks', badge: null },
    { href: '/alerts', icon: Zap, label: 'Alerts', badge: 'alerts' },
  ]},
  { label: 'CONFIGURE', items: [
    { href: '/settings/profile', icon: Settings, label: 'Settings', badge: null },
    { href: '/settings/integrations', icon: Activity, label: 'Integrations', badge: null },
    { href: '/settings/billing', icon: Target, label: 'Billing', badge: null },
  ]},
];

const ADMIN_ITEMS = [
  { href: '/admin/organizations', icon: Shield, label: 'Admin Panel' },
];

const COMMAND_ITEMS = [
  { href: '/dashboard/overview', label: 'Executive Overview', section: 'Pages' },
  { href: '/dashboard/risk-table', label: 'Revenue Risk Table', section: 'Pages' },
  { href: '/dashboard/expansion', label: 'Expansion Candidates', section: 'Pages' },
  { href: '/dashboard/cohorts', label: 'Cohort Analysis', section: 'Pages' },
  { href: '/dashboard/concentration', label: 'Concentration Risk', section: 'Pages' },
  { href: '/dashboard/payments', label: 'Payment Recovery', section: 'Pages' },
  { href: '/dashboard/forecasting', label: 'Revenue Forecast', section: 'Pages' },
  { href: '/playbooks', label: 'Playbooks', section: 'Automation' },
  { href: '/alerts', label: 'Alerts', section: 'Automation' },
  { href: '/settings/profile', label: 'Settings', section: 'Configure' },
  { href: '/settings/integrations', label: 'Integrations', section: 'Configure' },
  { href: '/settings/billing', label: 'Billing', section: 'Configure' },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, org, isLoading, isAuthenticated, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const { data: unread } = useUnreadCount();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const cmdRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setCmdOpen(v => !v);
        setCmdQuery('');
      }
      if (e.key === 'Escape') setCmdOpen(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (cmdOpen && cmdRef.current) cmdRef.current.focus();
  }, [cmdOpen]);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) router.push('/auth/login');
  }, [isLoading, isAuthenticated, router]);

  const filteredCmd = COMMAND_ITEMS.filter(item =>
    item.label.toLowerCase().includes(cmdQuery.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-5 animate-fade-in">
          <Image src="/logo-icon.png" alt="URANYS" width={48} height={48} className="rounded-xl" />
          <div className="flex flex-col items-center gap-2">
            <p className="text-sm font-semibold text-carbon-900 tracking-wider">URANYS</p>
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-1.5 rounded-full bg-brand-500 animate-pulse" />
              <p className="text-xs text-carbon-400">Loading intelligence...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  const unreadCount = unread?.count || 0;
  const pageTitle = getPageTitle(pathname);

  return (
    <div className="flex h-screen overflow-hidden bg-carbon-50">
      {/* command palette overlay */}
      {cmdOpen && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[20vh]" onClick={() => setCmdOpen(false)}>
          <div className="fixed inset-0 bg-carbon-900/30 backdrop-blur-sm" />
          <div className="relative w-full max-w-lg mx-4 animate-scale-in" onClick={e => e.stopPropagation()}>
            <div className="rounded-2xl border border-carbon-200 bg-white shadow-2xl overflow-hidden">
              <div className="flex items-center gap-3 px-4 py-3 border-b border-carbon-100">
                <Search className="h-4 w-4 text-carbon-400" />
                <input
                  ref={cmdRef}
                  value={cmdQuery}
                  onChange={e => setCmdQuery(e.target.value)}
                  placeholder="Search pages, commands..."
                  className="flex-1 bg-transparent text-sm text-carbon-900 placeholder:text-carbon-400 outline-none"
                />
                <kbd className="hidden sm:flex items-center gap-1 text-[10px] text-carbon-400 bg-carbon-100 px-1.5 py-0.5 rounded">ESC</kbd>
              </div>
              <div className="max-h-72 overflow-y-auto py-2">
                {filteredCmd.length === 0 && (
                  <p className="text-center py-6 text-sm text-carbon-400">No results found</p>
                )}
                {['Pages', 'Automation', 'Configure'].map(section => {
                  const items = filteredCmd.filter(i => i.section === section);
                  if (items.length === 0) return null;
                  return (
                    <div key={section}>
                      <p className="px-4 py-1.5 text-[10px] font-bold tracking-[0.12em] text-carbon-400 uppercase">{section}</p>
                      {items.map(item => (
                        <button
                          key={item.href}
                          onClick={() => { router.push(item.href); setCmdOpen(false); }}
                          className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-carbon-600 hover:text-carbon-900 hover:bg-carbon-50 transition-colors"
                        >
                          <ChevronRight className="h-3 w-3 text-carbon-300" />
                          {item.label}
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-carbon-900/30 backdrop-blur-sm lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* sidebar */}
      <aside className={cn(
        'fixed inset-y-0 left-0 z-50 flex flex-col bg-white border-r border-carbon-200 transition-all duration-300 ease-out',
        collapsed ? 'w-[72px]' : 'w-64',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
      )}>
        {/* logo */}
        <div className="flex h-16 items-center gap-3 px-5 border-b border-carbon-100">
          <Image src="/logo-icon.png" alt="URANYS" width={36} height={36} className="shrink-0 rounded-lg" />
          {!collapsed && (
            <div className="flex flex-col">
              <span className="text-sm font-bold tracking-[0.12em] text-carbon-900">URANYS</span>
              <span className="text-[9px] font-medium text-carbon-400 tracking-[0.15em]">REVENUE INTEL</span>
            </div>
          )}
        </div>

        {/* search trigger */}
        {!collapsed && (
          <div className="px-3 pt-4 pb-2">
            <button
              onClick={() => setCmdOpen(true)}
              className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-xs text-carbon-400 hover:text-carbon-600 bg-carbon-50 border border-carbon-200 hover:border-carbon-300 transition-all"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search...</span>
              <kbd className="ml-auto flex items-center gap-0.5 text-[10px] text-carbon-300">
                <Command className="h-2.5 w-2.5" />K
              </kbd>
            </button>
          </div>
        )}

        {/* nav */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
          {NAV_ITEMS.map((section) => (
            <div key={section.label}>
              {!collapsed && (
                <p className="px-3 mb-2 text-[10px] font-semibold tracking-[0.15em] text-carbon-400">{section.label}</p>
              )}
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
                  return (
                    <Link key={item.href} href={item.href} onClick={() => setSidebarOpen(false)}
                      className={cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-all duration-150',
                        isActive
                          ? 'text-brand-700 bg-brand-50 border border-brand-100'
                          : 'text-carbon-500 hover:text-carbon-700 hover:bg-carbon-50 border border-transparent',
                        collapsed && 'justify-center px-0'
                      )}>
                      <item.icon className={cn('h-[17px] w-[17px] shrink-0', isActive ? 'text-brand-500' : '')} />
                      {!collapsed && <span>{item.label}</span>}
                      {!collapsed && item.badge === 'alerts' && unreadCount > 0 && (
                        <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1.5 text-[10px] font-bold text-white">
                          {unreadCount}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

          {user?.is_superadmin && (
            <div>
              {!collapsed && (
                <p className="px-3 mb-2 text-[10px] font-semibold tracking-[0.15em] text-carbon-400">SYSTEM</p>
              )}
              {ADMIN_ITEMS.map((item) => {
                const isActive = pathname.startsWith(item.href);
                return (
                  <Link key={item.href} href={item.href}
                    className={cn(
                      'flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-all duration-150',
                      isActive
                        ? 'text-brand-700 bg-brand-50 border border-brand-100'
                        : 'text-carbon-500 hover:text-carbon-700 hover:bg-carbon-50 border border-transparent',
                      collapsed && 'justify-center px-0'
                    )}>
                    <item.icon className={cn('h-[17px] w-[17px] shrink-0', isActive ? 'text-brand-500' : '')} />
                    {!collapsed && <span>{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          )}
        </nav>

        {/* user panel */}
        <div className="p-3 border-t border-carbon-100">
          <div className={cn('flex items-center gap-3 rounded-lg p-2.5', collapsed && 'justify-center')}>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 text-xs font-bold ring-1 ring-brand-100">
              {user?.first_name?.[0]}{user?.last_name?.[0]}
            </div>
            {!collapsed && (
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-carbon-800 truncate">{user?.first_name} {user?.last_name}</p>
                <p className="text-[11px] text-carbon-400 truncate">{org?.name}</p>
              </div>
            )}
            {!collapsed && (
              <button onClick={logout} className="p-1.5 rounded-lg text-carbon-400 hover:text-danger hover:bg-danger/10 transition-all" title="Sign out">
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* main content */}
      <div className={cn('flex-1 flex flex-col transition-all duration-300', collapsed ? 'lg:ml-[72px]' : 'lg:ml-64')}>
        {/* header */}
        <header className="flex h-14 shrink-0 items-center gap-4 px-6 bg-white border-b border-carbon-200">
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg text-carbon-400 hover:bg-carbon-50">
            <Menu className="h-5 w-5" />
          </button>
          <button onClick={() => setCollapsed(!collapsed)} className="hidden lg:flex p-1.5 rounded-lg text-carbon-400 hover:text-carbon-600 hover:bg-carbon-50 transition-all">
            <ChevronRight className={cn('h-4 w-4 transition-transform duration-200', collapsed ? '' : 'rotate-180')} />
          </button>

          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-carbon-900">{pageTitle}</h2>
          </div>

          <div className="flex-1" />

          {/* live indicator */}
          <div className="hidden md:flex items-center gap-2 rounded-lg px-3 py-1.5 bg-carbon-50 border border-carbon-200">
            <div className="h-1.5 w-1.5 rounded-full bg-success animate-pulse" />
            <span className="text-[11px] font-medium text-carbon-500">Live Sync</span>
          </div>

          {/* notifications */}
          <Link href="/alerts" className="relative p-2 rounded-lg text-carbon-400 hover:text-carbon-700 hover:bg-carbon-50 transition-all">
            <Bell className="h-[18px] w-[18px]" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </Link>

          {/* org badge */}
          <div className="hidden sm:flex items-center gap-2 rounded-lg px-3 py-1.5 bg-carbon-50 border border-carbon-200">
            <span className="text-xs font-medium text-carbon-700">{org?.name}</span>
            <span className="badge badge-info text-[10px] py-0.5">{org?.plan || 'Growth'}</span>
          </div>
        </header>

        {/* page content */}
        <main className="flex-1 overflow-y-auto">
          <div className="p-6 lg:p-8 max-w-[1600px] mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

function getPageTitle(pathname: string): string {
  const map: Record<string, string> = {
    '/dashboard/overview': 'Executive Overview',
    '/dashboard/risk-table': 'Revenue Risk',
    '/dashboard/expansion': 'Expansion Candidates',
    '/dashboard/cohorts': 'Cohort Analysis',
    '/dashboard/concentration': 'Concentration Risk',
    '/dashboard/payments': 'Payment Recovery',
    '/dashboard/forecasting': 'Revenue Forecast',
    '/playbooks': 'Playbooks',
    '/alerts': 'Alerts',
    '/settings/profile': 'Settings',
    '/settings/integrations': 'Integrations',
    '/settings/notifications': 'Notifications',
    '/settings/billing': 'Billing',
    '/admin/organizations': 'Admin Panel',
  };
  return map[pathname] || 'URANYS';
}
