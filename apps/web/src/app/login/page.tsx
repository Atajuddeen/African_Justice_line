'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import { apiFetch, saveSession } from '@/lib/api';

const DEV_QUICK_ACCOUNTS = [
  { label: 'Global Super Admin', email: 'global.admin@justiceline.local' },
  { label: 'Nigeria Country Admin', email: 'ng.admin@justiceline.local' },
  { label: 'Katsina State Admin', email: 'katsina.admin@justiceline.local' },
  { label: 'Katsina LGA Admin', email: 'katsina.lga@justiceline.local' },
  { label: 'Legal Research Officer', email: 'research.officer@justiceline.local' },
  { label: 'Legal Review Officer', email: 'review.officer@justiceline.local' },
  { label: 'Lawyer Verification Officer', email: 'lawyer.verifier@justiceline.local' },
  { label: 'Support Officer', email: 'support.officer@justiceline.local' },
  { label: 'Sample Citizen', email: 'citizen.test@justiceline.local' },
  { label: 'Sample Lawyer', email: 'lawyer.test@justiceline.local' },
  { label: 'Sample Researcher', email: 'researcher.test@justiceline.local' },
];

export default function LoginPage() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [mfaRequired, setMfaRequired] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isLocalDev, setIsLocalDev] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const host = window.location.hostname;
      setIsLocalDev(host === 'localhost' || host === '127.0.0.1');
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password, ...(totpCode ? { totpCode } : {}) }),
      });
      if (res.mfaRequired) {
        setMfaRequired(true);
        setLoading(false);
        return;
      }
      saveSession({ accessToken: res.accessToken, user: res.user });
      window.location.href = '/dashboard';
    } catch (err: any) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className={`grid gap-8 ${isLocalDev ? 'md:grid-cols-2' : 'mx-auto max-w-md'}`}>
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">Sign In to JusticeLine Africa</h1>
          <p className="mt-1 text-xs text-slate-600">
            Use your email address or phone number. Privileged accounts support TOTP MFA.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Email or Phone</label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.com or +234..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Password</label>
              <div className="relative mt-1">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-slate-300 py-2 pl-3 pr-10 text-sm focus:border-brand-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mfaRequired && (
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  6-Digit MFA Authenticator Code
                </label>
                <input
                  type="text"
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="123456"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-brand-700 py-2.5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-4 flex justify-between text-xs text-slate-600">
            <Link href="/register" className="text-brand-700 hover:underline">
              Create an account
            </Link>
            <Link href="/case-recovery" className="text-brand-700 hover:underline">
              Recover Case Access
            </Link>
          </div>
        </div>

        {/* Local Development Testing Quick-Fill Panel (Localhost ONLY — never exposed in production) */}
        {isLocalDev && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-6">
            <h2 className="text-sm font-bold text-amber-950">
              Local Development Test Accounts
            </h2>
            <p className="mt-1 text-xs text-amber-900">
              Click any role below to fill the email field. Development password is configured in{' '}
              <code>.env</code> (<code>DEV_ADMIN_PASSWORD</code>; default local dev:{' '}
              <code>JusticeLine!Dev2026</code>). Never use these accounts in production.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {DEV_QUICK_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setIdentifier(acc.email);
                    setPassword('JusticeLine!Dev2026');
                  }}
                  className="rounded border border-amber-300 bg-white px-2.5 py-1.5 text-left text-xs font-medium text-slate-800 hover:bg-amber-100"
                >
                  <div className="font-semibold">{acc.label}</div>
                  <div className="truncate text-[10px] text-slate-500">{acc.email}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
