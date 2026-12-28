'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  Scale,
  ShieldCheck,
  BookOpen,
  Users,
  PhoneCall,
  Globe2,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';

export default function HomePage() {
  const [health, setHealth] = useState<any>(null);

  useEffect(() => {
    apiFetch('/health')
      .then(setHealth)
      .catch(() => setHealth({ status: 'unreachable' }));
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="bg-gradient-to-br from-brand-900 via-brand-800 to-slate-900 text-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              Nigeria First · Architected for Multi-Country African Expansion
            </span>
            <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-5xl">
              Know Your Rights. Verify the Law. Reach Qualified Legal Help.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-200 sm:text-lg">
              JusticeLine Africa connects citizens, detainees, drivers, law students, legal
              researchers, and verified lawyers through verified legal sources, AI-assisted legal
              information, protected case management, and human safeguarding.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-gold-500 px-5 py-3 text-sm font-bold text-slate-950 shadow hover:bg-gold-600"
              >
                Open a Case / Get Help
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/rights"
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20"
              >
                Check Agency &amp; FRSC Powers
              </Link>
              <Link
                href="/lawyers"
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10"
              >
                Find a Verified Lawyer
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Live Local System Status Bar */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs sm:px-6">
          <div className="flex items-center gap-2 font-medium text-slate-700">
            <CheckCircle2
              className={`h-4 w-4 ${health?.status === 'ok' ? 'text-emerald-600' : 'text-amber-500'}`}
            />
            <span>
              Local API Status:{' '}
              <strong className="uppercase">{health?.status || 'Checking...'}</strong>
              {health?.database ? ` · PostgreSQL: ${health.database}` : ''}
            </span>
          </div>
          {health?.config?.providers && (
            <div className="flex flex-wrap items-center gap-3 text-slate-600">
              <span>Groq AI: <strong>{health.config.providers.groq}</strong></span>
              <span>Twilio Voice: <strong>{health.config.providers.twilio}</strong></span>
              <span>Storage: <strong>{health.config.providers.objectStorage}</strong></span>
            </div>
          )}
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              icon: Scale,
              title: 'Citizen Rights & Agency Powers',
              desc: 'Check lawful mandates, officer authority, statutory limits, and safe complaint procedures for Police, FRSC, traffic agencies, and public institutions.',
              href: '/rights',
            },
            {
              icon: BookOpen,
              title: 'Verified Legal Research',
              desc: 'Search Constitutions, Acts, State laws, and court decisions governed by a 13-stage independent review and dual-approval workflow.',
              href: '/legal-research',
            },
            {
              icon: Users,
              title: 'Verified Lawyer Referrals',
              desc: 'Connect with verified volunteer, legal aid, private, or international specialist lawyers through consent-first hierarchical matching.',
              href: '/lawyers',
            },
            {
              icon: ShieldCheck,
              title: 'Protected Case Continuity',
              desc: 'Track cases with unique references (JL-NG-YYYY-XXXXXX), encrypted evidence uploads, protected messaging, and secure channel recovery.',
              href: '/dashboard',
            },
            {
              icon: PhoneCall,
              title: 'Telephone & Human Escalation',
              desc: 'Twilio Programmable Voice architecture with isolated call sessions, zero default recording, local call simulator, and immediate human safeguarding escalation.',
              href: '/dashboard',
            },
            {
              icon: Globe2,
              title: 'Multi-Country Governance',
              desc: 'Configurable Country → State/Province → LGA/District → City administrative hierarchy with strict server-side territory enforcement.',
              href: '/countries',
            },
          ].map((card) => (
            <Link
              key={card.title}
              href={card.href}
              className="group rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-500 hover:shadow-md"
            >
              <card.icon className="h-7 w-7 text-brand-700" />
              <h2 className="mt-4 text-base font-bold text-slate-900 group-hover:text-brand-700">
                {card.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{card.desc}</p>
            </Link>
          ))}
        </div>

        {/* Legal & Safeguarding Disclaimer */}
        <div className="mt-10 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <strong>Important Legal &amp; Safety Notice:</strong> JusticeLine Africa provides legal
            information and lawyer referrals — its AI assistant is <strong>not a licensed lawyer</strong>{' '}
            and never invents laws, case citations, or penalties. Telephone integration is{' '}
            <strong>not an emergency service</strong>. If you are in immediate physical danger,
            contact local emergency services and request human safeguarding support.
          </div>
        </div>
      </section>
    </div>
  );
}
