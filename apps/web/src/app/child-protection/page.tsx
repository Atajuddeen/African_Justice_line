'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldAlert, HeartHandshake, Lock, BookOpen, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ReadAloudButton } from '@/components/VoiceAndSafetyTools';

export default function ChildProtectionPublicPage() {
  const [resources, setResources] = useState<any>(null);
  const [cpOrgs, setCpOrgs] = useState<any[]>([]);

  useEffect(() => {
    apiFetch('/child-protection/resources').then(setResources).catch(() => {});
    apiFetch('/organisations?serviceCategory=CHILD_PROTECTION').then(setCpOrgs).catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      {/* Emergency Warning */}
      <div className="flex items-start gap-3 rounded-2xl border-2 border-red-300 bg-red-50 p-5 text-sm text-red-950">
        <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
        <div>
          <div className="font-bold">EMERGENCY SAFETY WARNING</div>
          <p className="mt-1 text-xs leading-relaxed">
            {resources?.emergencyWarning ||
              'JusticeLine Africa is NOT an emergency dispatch service. If a child is in immediate physical danger, call local emergency services (e.g., 112 in Nigeria) or alert a trusted adult immediately.'}
          </p>
        </div>
      </div>

      {/* Header */}
      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-800">
            <HeartHandshake className="h-3.5 w-3.5" />
            Service B · Child Protection &amp; Digital Safety
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-slate-900">
            JusticeLine Child Protection &amp; Safe Referral System
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-600">
            Age-appropriate children&apos;s rights education, digital safety guidance, trusted-adult
            support pathways, and restricted human-escalated safeguarding referrals.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="rounded-xl bg-brand-700 px-5 py-3 text-xs font-bold text-white shadow hover:bg-brand-800"
        >
          Open Safe Reporting Pathway
        </Link>
      </div>

      {/* AI & Confidentiality Boundaries */}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
          <div className="font-bold">AI Safeguarding Boundary</div>
          <p className="mt-1 leading-relaxed">{resources?.aiBoundaryNotice}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-700">
          <div className="flex items-center gap-1.5 font-bold text-slate-900">
            <Lock className="h-4 w-4 text-brand-700" /> Child Privacy &amp; Confidentiality Notice
          </div>
          <p className="mt-1 leading-relaxed">{resources?.confidentialityNotice}</p>
        </div>
      </div>

      {/* Age-Appropriate Guides */}
      <h2 className="mt-10 flex items-center gap-2 text-lg font-bold text-slate-900">
        <BookOpen className="h-5 w-5 text-brand-700" />
        Age-Appropriate Rights &amp; Digital Safety Guides
      </h2>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {resources?.ageAppropriateGuides?.map((g: any) => (
          <div key={g.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
              {g.audience}
            </span>
            <h3 className="mt-3 text-base font-bold text-slate-900">{g.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">{g.summary}</p>
            <div className="mt-3">
              <ReadAloudButton text={`${g.title}. ${g.summary}`} label="Listen" />
            </div>
          </div>
        ))}
      </div>

      {/* Verified Child-Protection Organisations */}
      <h2 className="mt-10 text-lg font-bold text-slate-900">
        Verified Child-Protection Organisations ({cpOrgs.length})
      </h2>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {cpOrgs.map((org) => (
          <div key={org.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">{org.name}</h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                <CheckCircle2 className="h-3 w-3" /> {org.verificationStatus}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">{org.locationLabel}</p>
            <p className="mt-2 text-xs text-slate-700">{org.servicesDescription}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
