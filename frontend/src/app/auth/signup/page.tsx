'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/auth';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { toast } from 'sonner';

export default function SignupPage() {
  const { signup } = useAuth();
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', password: '', org_name: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password.length < 8) { toast.error('Password must be at least 8 characters'); return; }
    setLoading(true);
    try {
      await signup(form);
      toast.success('Account created!');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  const update = (field: string, value: string) => setForm({ ...form, [field]: value });

  return (
    <div className="min-h-screen flex items-center justify-center p-8 bg-white">
      <div className="w-full max-w-lg space-y-8">
        <div className="flex items-center gap-3">
          <Image src="/logo-icon.png" alt="URANYS" width={40} height={40} className="rounded-xl" />
          <span className="text-xl font-bold tracking-[0.1em] text-carbon-900">URANYS</span>
        </div>

        <div>
          <h2 className="text-2xl font-bold text-carbon-900">Create your account</h2>
          <p className="text-carbon-400 mt-2">Start detecting revenue leakage in minutes</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-carbon-600 mb-1.5">First name</label>
              <input type="text" value={form.first_name} onChange={(e) => update('first_name', e.target.value)} className="input-field" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-carbon-600 mb-1.5">Last name</label>
              <input type="text" value={form.last_name} onChange={(e) => update('last_name', e.target.value)} className="input-field" required />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-carbon-600 mb-1.5">Work email</label>
            <input type="email" value={form.email} onChange={(e) => update('email', e.target.value)} className="input-field" placeholder="you@company.com" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-carbon-600 mb-1.5">Company name</label>
            <input type="text" value={form.org_name} onChange={(e) => update('org_name', e.target.value)} className="input-field" placeholder="Acme Inc." required />
          </div>
          <div>
            <label className="block text-sm font-medium text-carbon-600 mb-1.5">Password</label>
            <input type="password" value={form.password} onChange={(e) => update('password', e.target.value)} className="input-field" placeholder="Min 8 characters" required />
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-3 mt-2">
            {loading ? <div className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" /> : <>Get started <ArrowRight className="h-4 w-4" /></>}
          </button>
        </form>

        <p className="text-center text-sm text-carbon-400">
          Already have an account? <Link href="/auth/login" className="text-brand-500 hover:text-brand-600 font-medium">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
