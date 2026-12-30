'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ShieldAlert,
  Building2,
  Scale,
  Car,
  ShieldCheck,
  Gavel,
  ExternalLink,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';

type TopicTab = 'all' | 'rights_claim' | 'police' | 'frsc' | 'child_gbv';

const TOPIC_TABS: Array<{ id: TopicTab; label: string; query: string }> = [
  { id: 'all', label: 'All Verified Statutes', query: '' },
  { id: 'rights_claim', label: 'Claim Your Rights & Legal Aid', query: 'claim' },
  { id: 'police', label: 'Police Act 2020, ACJA & Anti-Torture', query: 'police' },
  { id: 'frsc', label: 'FRSC Road Safety & Penalties', query: 'frsc' },
  { id: 'child_gbv', label: 'Child Protection, VAPP & Cybercrimes', query: 'child' },
];

export default function RightsPage() {
  const [institutions, setInstitutions] = useState<any[]>([]);
  const [statutes, setStatutes] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<TopicTab>('all');
  const [loadingInst, setLoadingInst] = useState(true);
  const [loadingLaw, setLoadingLaw] = useState(true);

  useEffect(() => {
    apiFetch('/legal-sources/institutions')
      .then(setInstitutions)
      .catch(() => {})
      .finally(() => setLoadingInst(false));
  }, []);

  useEffect(() => {
    const tab = TOPIC_TABS.find((t) => t.id === activeTab);
    setLoadingLaw(true);
    apiFetch(`/legal-sources/search?q=${encodeURIComponent(tab?.query || '')}`)
      .then((rows) => {
        const list = Array.isArray(rows) ? rows : [];
        setStatutes(list.filter((s: any) => s.status === 'PUBLISHED_VERIFIED'));
      })
      .catch(() => setStatutes([]))
      .finally(() => setLoadingLaw(false));
  }, [activeTab]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Verified Federal &amp; State Statutes · Live Database
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">
            Citizen Rights, Statutory Penalties &amp; Agency Powers
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
            Know your enforceable constitutional rights, Nigeria Police Act 2020 limits, official FRSC
            Road Safety offences &amp; Naira fines, Anti-Torture penalties, and how to claim redress
            in court or through free Legal Aid.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-800"
          >
            Ask AI / Open a Case <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/lawyers"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Find a Verified Lawyer
          </Link>
        </div>
      </div>

      {/* Safety Banner */}
      <div className="mt-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div>
          <strong>Safety &amp; Lawful Conduct:</strong> JusticeLine Africa provides verified legal
          information to help citizens claim their rights peacefully and lawfully. Never obstruct or
          confront officers on the roadside. Record officer badge/name, vehicle plate, time, and
          Notice of Offence sheet, and escalate through the Police CRU, FRSC Remita/Mobile Court,
          NHRC, Legal Aid Council, or a verified lawyer.
        </div>
      </div>

      {/* Quick Rights-Claim Action Cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab('rights_claim')}
          className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-brand-400 hover:shadow"
        >
          <Gavel className="h-5 w-5 text-brand-700" />
          <div className="mt-2 text-sm font-bold text-slate-900">Claim Rights &amp; Damages</div>
          <p className="mt-1 text-xs text-slate-600">
            CFRN s.35(6) &amp; s.46, FREP Rules 2009 (no time limit), free Legal Aid Act 2011 &amp; NHRC.
          </p>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('police')}
          className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-brand-400 hover:shadow"
        >
          <ShieldCheck className="h-5 w-5 text-emerald-700" />
          <div className="mt-2 text-sm font-bold text-slate-900">Police Act 2020 Limits</div>
          <p className="mt-1 text-xs text-slate-600">
            No civil debt arrest (s.32), no proxy arrest (s.36), 24h bail (s.62), 25-yr Anti-Torture penalty.
          </p>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('frsc')}
          className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-brand-400 hover:shadow"
        >
          <Car className="h-5 w-5 text-blue-700" />
          <div className="mt-2 text-sm font-bold text-slate-900">FRSC Official Penalties</div>
          <p className="mt-1 text-xs text-slate-600">
            Second Schedule codes, points &amp; official NGN fines — Remita payment only, zero cash bribes.
          </p>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('child_gbv')}
          className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-brand-400 hover:shadow"
        >
          <Scale className="h-5 w-5 text-rose-700" />
          <div className="mt-2 text-sm font-bold text-slate-900">Child &amp; Survivor Penalties</div>
          <p className="mt-1 text-xs text-slate-600">
            CRA 2003, Katsina &amp; Lagos Laws, VAPP Act 2015, Cybercrimes 2024 &amp; NDPA 2023.
          </p>
        </button>
      </div>

      {/* Verified Statutes & Penalties Browser */}
      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-slate-900">
            Verified Statutes, Citizen Rights &amp; Official Penalties ({statutes.length})
          </h2>
          <Link
            href="/legal-research"
            className="text-xs font-bold text-brand-700 hover:text-brand-800 hover:underline"
          >
            Open Full Legal Search →
          </Link>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {TOPIC_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === t.id
                  ? 'bg-brand-700 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-5 space-y-4">
          {loadingLaw ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              Loading verified statutes and statutory penalties from PostgreSQL...
            </div>
          ) : statutes.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              No verified statutes matched this filter yet.
            </div>
          ) : (
            statutes.map((src) => (
              <div key={src.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                        PUBLISHED_VERIFIED
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {src.instrumentType}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {src.jurisdictionLabel}
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-bold text-slate-900">{src.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Citation: <strong>{src.shortCitation || 'Official'}</strong> · {src.issuingAuthority}
                      {src.gazetteDetails ? ` · ${src.gazetteDetails}` : ''}
                    </p>
                  </div>
                  {src.sourceUrl && (
                    <a
                      href={src.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Official Source <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {src.versions?.[0]?.sections?.map((sec: any) => (
                    <div
                      key={sec.id}
                      className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs text-slate-700"
                    >
                      <div className="font-bold text-slate-900">
                        {sec.sectionNumber}
                        {sec.heading ? ` — ${sec.heading}` : ''}
                      </div>
                      <p className="mt-1.5 leading-relaxed text-slate-700">{sec.bodyText}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Public Institutions Directory */}
      <section className="mt-12">
        <h2 className="text-lg font-extrabold text-slate-900">
          Public Institutions: Lawful Mandates &amp; Statutory Limits
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {loadingInst ? (
            <p className="text-sm text-slate-500">Loading public institutions from database...</p>
          ) : institutions.length === 0 ? (
            <p className="text-sm text-slate-500">No institution records found.</p>
          ) : (
            institutions.map((inst) => (
              <div key={inst.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-5 w-5 text-brand-700" />
                    <h3 className="text-base font-bold text-slate-900">{inst.name}</h3>
                  </div>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    {inst.category}
                  </span>
                </div>
                {inst.enablingLawTitle && (
                  <p className="mt-2 text-xs font-medium text-brand-700">
                    Enabling Law: {inst.enablingLawTitle}
                  </p>
                )}
                <p className="mt-2 text-xs text-slate-600">
                  <strong>Mandate:</strong> {inst.mandateSummary}
                </p>
                <p className="mt-2 text-xs text-slate-600">
                  <strong>Statutory Limits:</strong> {inst.statutoryLimits}
                </p>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
