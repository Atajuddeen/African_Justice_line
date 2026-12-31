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
  HeartHandshake,
  Smartphone,
  Building2,
  BarChart3,
  Volume2,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';

export default function HomePage() {
  const [health, setHealth] = useState<any>(null);
  const [helplines, setHelplines] = useState<any>(null);
  const [impact, setImpact] = useState<any>(null);

  useEffect(() => {
    apiFetch('/health')
      .then(setHealth)
      .catch(() => setHealth({ status: 'unreachable' }));
    apiFetch('/voice/helplines').then(setHelplines).catch(() => {});
    apiFetch('/impact/public').then(setImpact).catch(() => {});
  }, []);

  return (
    <div className="bg-slate-50">
      {/* ==================== HERO SECTION ==================== */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-900 via-brand-800 to-slate-950 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-20">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-1 text-xs font-semibold text-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              AI-Powered Access to Justice &amp; Child Protection Across Africa
            </span>
            <h1 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Know Your Rights. Protect Every Child. Reach Verified Justice — Online or by Phone.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-200 sm:text-lg">
              JusticeLine Africa connects citizens, survivors, families, children, and rural
              communities with verified Nigerian &amp; African laws, multilingual voice &amp; USSD
              access, human Safeguarding Officers, and verified pro bono lawyers — even with zero
              internet.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-gold-500 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-lg hover:bg-gold-600"
              >
                Open a Protected Case
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/child-protection"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-brand-900 shadow hover:bg-emerald-50"
              >
                <HeartHandshake className="h-4 w-4 text-brand-700" />
                Child Protection &amp; Safe Line
              </Link>
              <Link
                href="/learn"
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20"
              >
                <Volume2 className="h-4 w-4" />
                Listen &amp; USSD (*384*123#)
              </Link>
            </div>
          </div>

          {/* Live Platform Telemetry Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-white/15 bg-white/10 p-6 shadow-2xl backdrop-blur">
              <div className="flex items-center justify-between border-b border-white/15 pb-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-200">
                  <CheckCircle2
                    className={`h-4 w-4 ${health?.status === 'ok' ? 'text-emerald-400' : 'text-amber-400'}`}
                  />
                  Live Platform Status
                </div>
                <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
                  {health?.database === 'UP' ? 'PostgreSQL Online' : 'Connecting...'}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-black/25 p-3.5">
                  <div className="text-[11px] text-slate-300">Verified Statutes</div>
                  <div className="mt-1 text-2xl font-extrabold text-white">
                    {impact?.metrics?.verifiedLegalSources ?? '—'}
                  </div>
                </div>
                <div className="rounded-xl bg-black/25 p-3.5">
                  <div className="text-[11px] text-slate-300">Verified Lawyers</div>
                  <div className="mt-1 text-2xl font-extrabold text-white">
                    {impact?.metrics?.verifiedLawyers ?? '—'}
                  </div>
                </div>
                <div className="rounded-xl bg-black/25 p-3.5">
                  <div className="text-[11px] text-slate-300">Verified NGOs</div>
                  <div className="mt-1 text-2xl font-extrabold text-white">
                    {impact?.metrics?.verifiedOrganisations ?? '—'}
                  </div>
                </div>
                <div className="rounded-xl bg-black/25 p-3.5">
                  <div className="text-[11px] text-slate-300">Languages Supported</div>
                  <div className="mt-1 text-2xl font-extrabold text-white">
                    {impact?.metrics?.supportedLanguagesCount ?? '5+'}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3 text-[11px] text-slate-300">
                <span>AI: <strong className="text-white">{health?.config?.providers?.groq || 'ready'}</strong></span>
                <span>Voice: <strong className="text-white">{health?.config?.providers?.twilio || 'ready'}</strong></span>
                <Link href="/impact" className="font-bold text-emerald-300 hover:underline">
                  View Public Impact →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== CALL OR DIAL USSD (ZERO INTERNET) ==================== */}
      <section className="border-b border-emerald-200 bg-emerald-50/90">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white shadow">
                <PhoneCall className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-brand-950">
                  Offline Phone &amp; USSD Access — No Smartphone, No Internet, No Reading Needed
                </h2>
                <p className="mt-0.5 text-xs text-brand-900">
                  Call from any MTN, Airtel, Glo, or 9mobile phone or dial <code>*384*123#</code>.
                  Speak in English, Hausa, Yoruba, Igbo, or French — press <strong>7</strong> to
                  connect to a verified local lawyer &amp; human rights desk, or <strong>9</strong>{' '}
                  for Child Protection.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="tel:+2342013501097"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-800"
              >
                <PhoneCall className="h-4 w-4" /> Call Live Helpline: +234 201 350 1097
              </a>
              <Link
                href="/learn"
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-800"
              >
                <Smartphone className="h-4 w-4" /> Try USSD &amp; Audio Guides
              </Link>
            </div>
          </div>

          {helplines?.regionalNumbers && (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {helplines.regionalNumbers.map((item: any) => (
                <div
                  key={item.region}
                  className="rounded-xl border border-emerald-200 bg-white p-4 text-xs shadow-sm"
                >
                  <div className="font-bold text-slate-900">{item.region}</div>
                  {String(item.number || '').startsWith('+') ? (
                    <a
                      href={`tel:${String(item.number).replace(/\s+/g, '')}`}
                      className="mt-1 inline-block text-sm font-extrabold text-brand-700 hover:underline"
                    >
                      {item.number}
                    </a>
                  ) : (
                    <div className="mt-1 text-sm font-extrabold text-brand-700">{item.number}</div>
                  )}
                  <div className="mt-1 text-[11px] text-slate-500">{item.provider}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ==================== TWO CONNECTED SERVICE AREAS ==================== */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="text-center">
          <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Two Connected Missions, One Trusted Platform
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600">
            Serving ordinary citizens and legal professionals while enforcing strict separate
            safeguarding protections for children and vulnerable survivors.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {/* Service A */}
          <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-800">
              <Scale className="h-3.5 w-3.5" /> Service A · General Access to Justice
            </span>
            <h3 className="mt-4 text-xl font-extrabold text-slate-900">
              Verified Laws, Citizen Rights &amp; Free Legal Aid Referrals
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Check lawful Police, FRSC, and government agency powers against dual-approved
              Nigerian statutes (1999 Constitution, Police Act 2020, FRSC Act, VAPP Act), open
              encrypted cases, and connect with verified pro bono or private lawyers in your area.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/rights" className="rounded-xl bg-brand-700 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800">
                Check Agency Powers
              </Link>
              <Link href="/legal-research" className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50">
                Search Verified Laws
              </Link>
              <Link href="/lawyers" className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50">
                Find a Lawyer
              </Link>
            </div>
          </div>

          {/* Service B */}
          <div className="rounded-2xl border-2 border-brand-200 bg-white p-7 shadow-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-800">
              <HeartHandshake className="h-3.5 w-3.5" /> Service B · Child Protection &amp; Safe Referral
            </span>
            <h3 className="mt-4 text-xl font-extrabold text-slate-900">
              Child Safety, Survivor Care &amp; Anti-Intimidation Protection
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Dedicated safeguarding pathway for child sexual abuse, vulnerable women (including
              women with mental health conditions), GBV, and poverty/power-imbalance cases — with
              72-hour medical guidance, strict safeguarding isolation, and human Safeguarding
              Officer escalation.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/child-protection" className="rounded-xl bg-brand-700 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800">
                Child Protection System
              </Link>
              <Link href="/organisations" className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50">
                Verified Protection NGOs
              </Link>
              <Link href="/learn" className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50">
                Audio Survivor Guides
              </Link>
            </div>
          </div>
        </div>

        {/* ==================== FULL PLATFORM CAPABILITIES ==================== */}
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: BookOpen,
              title: '13-Stage Verified Law Library',
              desc: '7 official Nigerian federal & state statutes dual-approved and grounded directly into AI answers with 100% citation scoring.',
              href: '/legal-research',
            },
            {
              icon: Users,
              title: 'Same-Area Verified Lawyers',
              desc: 'Consent-first hierarchical matching (Local → State → Country → International) with transparent fee & pro bono disclosure.',
              href: '/lawyers',
            },
            {
              icon: Building2,
              title: 'Verified Legal-Aid & Protection NGOs',
              desc: 'Independently verified Legal-Aid, Child-Protection, and Human-Rights organisations ready to receive safe referrals.',
              href: '/organisations',
            },
            {
              icon: ShieldCheck,
              title: 'Encrypted Case Continuity',
              desc: 'AES-256-GCM encrypted evidence & Call Record Files, unique Caller IDs, Message IDs, and phone-only PIN recovery.',
              href: '/dashboard',
            },
            {
              icon: Globe2,
              title: 'Multi-Country African Governance',
              desc: 'Configurable Country → State → LGA → City hierarchy with Country Onboarding Verification Gates across Africa.',
              href: '/countries',
            },
            {
              icon: BarChart3,
              title: 'Privacy-Safe Public Impact',
              desc: 'Real-time PostgreSQL measurements with automatic <5 k-anonymity suppression to protect every child’s identity.',
              href: '/impact',
            },
          ].map((card) => (
            <Link
              key={card.title}
              href={card.href}
              className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-600 hover:shadow-md"
            >
              <card.icon className="h-7 w-7 text-brand-700" />
              <h3 className="mt-4 text-base font-bold text-slate-900 group-hover:text-brand-700">
                {card.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{card.desc}</p>
            </Link>
          ))}
        </div>

        {/* Legal & Safeguarding Disclaimer */}
        <div className="mt-12 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-xs leading-relaxed text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <strong>Important Legal &amp; Safety Notice:</strong> JusticeLine Africa provides
            verified legal information and safe referrals — its AI assistant is{' '}
            <strong>not a licensed lawyer</strong> and never invents laws or penalties. Telephone
            and USSD helplines are <strong>not emergency dispatch services</strong>. If you or a
            child is in immediate physical danger, call <strong>112</strong> (Nigeria) or local
            emergency services immediately.
          </div>
        </div>
      </section>
    </div>
  );
}
