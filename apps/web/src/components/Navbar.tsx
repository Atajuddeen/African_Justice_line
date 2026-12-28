'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Scale, Shield, LogOut, Menu, X } from 'lucide-react';
import { clearSession, getSession, StoredSession } from '@/lib/api';

export function Navbar() {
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
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-700 text-white shadow-sm">
            <Scale className="h-5 w-5" />
          </span>
          <div>
            <div className="text-base font-bold tracking-tight text-slate-900">
              JusticeLine Africa
            </div>
            <div className="text-[11px] font-medium text-brand-700">
              Legal Information · Rights · Verified Referrals
            </div>
          </div>
        </Link>

        <nav className="hidden items-center gap-5 text-sm font-medium text-slate-700 md:flex">
          <Link href="/rights" className="hover:text-brand-700">Citizen Rights</Link>
          <Link href="/legal-research" className="hover:text-brand-700">Legal Research</Link>
          <Link href="/lawyers" className="hover:text-brand-700">Find a Lawyer</Link>
          <Link href="/countries" className="hover:text-brand-700">Countries</Link>
          <Link href="/about" className="hover:text-brand-700">About &amp; Policies</Link>
          {session ? (
            <div className="flex items-center gap-3 pl-2">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-800"
              >
                <Shield className="h-3.5 w-3.5" />
                Workspace
              </Link>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 pl-2">
              <Link
                href="/login"
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-brand-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-800"
              >
                Get Help / Register
              </Link>
            </div>
          )}
        </nav>

        <button
          onClick={() => setOpen(!open)}
          className="rounded-lg p-2 text-slate-700 md:hidden"
          aria-label="Toggle navigation"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-2 text-sm font-medium text-slate-700">
            <Link href="/rights" onClick={() => setOpen(false)} className="py-1.5">Citizen Rights</Link>
            <Link href="/legal-research" onClick={() => setOpen(false)} className="py-1.5">Legal Research</Link>
            <Link href="/lawyers" onClick={() => setOpen(false)} className="py-1.5">Find a Lawyer</Link>
            <Link href="/countries" onClick={() => setOpen(false)} className="py-1.5">Countries</Link>
            <Link href="/about" onClick={() => setOpen(false)} className="py-1.5">About &amp; Policies</Link>
            {session ? (
              <>
                <Link href="/dashboard" onClick={() => setOpen(false)} className="rounded bg-brand-700 px-3 py-2 text-center text-white">
                  Open Workspace
                </Link>
                <button onClick={handleLogout} className="rounded border px-3 py-2 text-center">
                  Sign Out
                </button>
              </>
            ) : (
              <div className="flex gap-2 pt-2">
                <Link href="/login" onClick={() => setOpen(false)} className="flex-1 rounded border py-2 text-center">
                  Sign In
                </Link>
                <Link href="/register" onClick={() => setOpen(false)} className="flex-1 rounded bg-brand-700 py-2 text-center text-white">
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
