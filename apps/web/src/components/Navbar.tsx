'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Scale, Shield, LogOut, Menu, X } from 'lucide-react';
import { clearSession, getSession, StoredSession } from '@/lib/api';
import { LanguageSwitcher } from './VoiceAndSafetyTools';

const NAV_LINKS = [
  { href: '/rights', label: 'Rights' },
  { href: '/child-protection', label: 'Child Protection' },
  { href: '/learn', label: 'Listen & USSD' },
  { href: '/legal-research', label: 'Verified Laws' },
  { href: '/lawyers', label: 'Lawyers' },
  { href: '/organisations', label: 'Organisations' },
  { href: '/impact', label: 'Impact' },
];

export function Navbar() {
  const pathname = usePathname();
  const [session, setSession] = useState<StoredSession | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setSession(getSession());
  }, []);

  const handleLogout = () => {
    clearSession();
    setSession(null);
    window.location.href = '/';
  };

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-slate-200/90 bg-white/95 shadow-sm backdrop-blur">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 text-white shadow-sm">
            <Scale className="h-5 w-5" />
          </span>
          <div>
            <div className="text-base font-extrabold tracking-tight text-slate-900">
              JusticeLine Africa
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-brand-700">
              Access to Justice · Child Protection
            </div>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-brand-50 text-brand-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          <LanguageSwitcher />
          {session ? (
            <>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-800"
              >
                <Shield className="h-3.5 w-3.5" />
                Workspace
              </Link>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="rounded-xl bg-brand-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-800"
              >
                Get Help
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setOpen(!open)}
          className="rounded-lg border border-slate-200 p-2 text-slate-700 lg:hidden"
          aria-label="Toggle navigation"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-1.5 text-sm font-semibold text-slate-700">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-50"
              >
                {item.label}
              </Link>
            ))}
            <div className="px-3 py-2">
              <LanguageSwitcher />
            </div>
            {session ? (
              <div className="flex gap-2 pt-2">
                <Link
                  href="/dashboard"
                  onClick={() => setOpen(false)}
                  className="flex-1 rounded-xl bg-brand-700 py-2.5 text-center text-xs font-bold text-white"
                >
                  Open Workspace
                </Link>
                <button
                  onClick={handleLogout}
                  className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="flex gap-2 pt-2">
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="flex-1 rounded-xl border border-slate-300 py-2.5 text-center text-xs font-semibold"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  onClick={() => setOpen(false)}
                  className="flex-1 rounded-xl bg-brand-700 py-2.5 text-center text-xs font-bold text-white"
                >
                  Get Help
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
