'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import Link from 'next/link';
import Image from 'next/image';
import { Eye, EyeOff, ArrowRight, Shield, TrendingUp, AlertTriangle, Zap } from 'lucide-react';

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      router.push('/dashboard/overview');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = () => {
    setEmail('demo@uranys.io');
    setPassword('demo1234');
  };

  return (
    <div className="min-h-screen flex bg-white">
      {/* left — branding panel */}
      <div className="hidden lg:flex lg:w-[52%] relative overflow-hidden flex-col justify-between p-12 bg-carbon-50">
        {/* background decoration */}
        <div className="absolute top-0 right-0 w-[600px] h-[600px] rounded-full opacity-[0.3]"
          style={{ background: 'radial-gradient(circle, rgba(123,168,216,0.15), transparent 70%)', filter: 'blur(80px)' }} />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] rounded-full opacity-[0.2]"
          style={{ background: 'radial-gradient(circle, rgba(123,168,216,0.1), transparent 70%)', filter: 'blur(60px)' }} />

        {/* grid pattern */}
        <div className="absolute inset-0 opacity-[0.3]" style={{
          backgroundImage: 'radial-gradient(circle, #cbd5e1 1px, transparent 1px)',
          backgroundSize: '24px 24px'
        }} />

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-3">
            <Image src="/logo-icon.png" alt="URANYS" width={40} height={40} className="rounded-xl" />
            <div>
              <span className="text-lg font-bold tracking-[0.12em] text-carbon-900">URANYS</span>
              <p className="text-[10px] font-semibold text-carbon-400 tracking-[0.15em]">REVENUE INTELLIGENCE</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-lg">
          <h1 className="text-4xl font-bold text-carbon-900 leading-tight tracking-tight mb-4">
            See the revenue<br />
            <span className="text-brand-500">
              you're about to lose.
            </span>
          </h1>
          <p className="text-carbon-500 text-base leading-relaxed mb-10">
            URANYS detects churn risk, failed payments, underpriced accounts, and expansion
            opportunities before they impact your bottom line.
          </p>

          {/* feature pills */}
          <div className="space-y-3">
            {[
              { icon: AlertTriangle, label: 'Churn Risk Detection', desc: 'ML-powered scoring on every account' },
              { icon: TrendingUp, label: 'Expansion Intelligence', desc: 'Identify upsell-ready customers' },
              { icon: Shield, label: 'Revenue Protection', desc: 'Payment recovery & concentration risk' },
            ].map((f) => (
              <div key={f.label} className="flex items-center gap-4 px-4 py-3 rounded-xl bg-white border border-carbon-200 shadow-sm">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50">
                  <f.icon className="h-4 w-4 text-brand-500" />
                </div>
                <div>
                  <p className="text-sm font-medium text-carbon-800">{f.label}</p>
                  <p className="text-xs text-carbon-400">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10">
          <p className="text-[11px] text-carbon-400">
            Trusted by revenue teams at high-growth SaaS companies
          </p>
        </div>
      </div>

      {/* right — login form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-sm animate-fade-in">
          {/* mobile logo */}
          <div className="lg:hidden flex items-center gap-3 mb-10">
            <Image src="/logo-icon.png" alt="URANYS" width={36} height={36} className="rounded-xl" />
            <span className="text-base font-bold tracking-[0.12em] text-carbon-900">URANYS</span>
          </div>

          <div className="mb-8">
            <h2 className="text-xl font-bold text-carbon-900 mb-1">Welcome back</h2>
            <p className="text-sm text-carbon-400">Sign in to your revenue intelligence platform</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-50 border border-red-100 text-sm text-danger animate-scale-in">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-carbon-600 mb-2 uppercase tracking-wider">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="input-field w-full"
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-semibold text-carbon-600 uppercase tracking-wider">Password</label>
                <button type="button" className="text-xs text-brand-500 hover:text-brand-600 transition-colors">
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="input-field w-full pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-carbon-400 hover:text-carbon-600 transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full py-3 mt-2">
              {loading ? (
                <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>Sign in <ArrowRight className="h-4 w-4" /></>
              )}
            </button>
          </form>

          {/* demo credentials */}
          <div className="mt-6 p-4 rounded-xl bg-carbon-50 border border-carbon-200">
            <div className="flex items-center gap-2 mb-2">
              <Zap className="h-3.5 w-3.5 text-brand-500" />
              <span className="text-xs font-semibold text-carbon-600">Demo Credentials</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="text-xs text-carbon-400">
                <span className="font-mono text-carbon-600">demo@uranys.io</span> / <span className="font-mono text-carbon-600">demo1234</span>
              </div>
              <button onClick={fillDemo} className="text-xs font-semibold text-brand-500 hover:text-brand-600 transition-colors">
                Fill
              </button>
            </div>
          </div>

          <p className="text-center text-xs text-carbon-400 mt-6">
            Don't have an account?{' '}
            <Link href="/auth/signup" className="text-brand-500 hover:text-brand-600 font-medium transition-colors">
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
