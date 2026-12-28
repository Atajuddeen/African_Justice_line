'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldAlert, Building2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export default function RightsPage() {
  const [institutions, setInstitutions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/legal-sources/institutions')
      .then(setInstitutions)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-slate-900">
        Citizen Rights, Government Powers &amp; FRSC / Traffic Guidance
      </h1>
      <p className="mt-2 max-w-3xl text-sm text-slate-600">
        Understand the lawful mandate, statutory limits, and safe complaint procedures when dealing
        with public agencies such as the Police, FRSC, traffic authorities, and regulators.
      </p>

      <div className="mt-5 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div>
          <strong>Safety First:</strong> JusticeLine Africa never encourages obstruction or
          confrontation with officers. Never assume an officer acted unlawfully without verifying
          applicable law and procedure. Sign in to run the interactive 7-point Agency Power Analyser
          or open a protected case.
        </div>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {loading ? (
          <p className="text-sm text-slate-500">Loading public institutions from database...</p>
        ) : institutions.length === 0 ? (
          <p className="text-sm text-slate-500">No institution records found.</p>
        ) : (
          institutions.map((inst) => (
            <div key={inst.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-brand-700" />
                  <h2 className="text-base font-bold text-slate-900">{inst.name}</h2>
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

      <div className="mt-8 rounded-xl border border-brand-200 bg-brand-50 p-6">
        <h3 className="text-base font-bold text-brand-900">Need Situation-Specific Guidance?</h3>
        <p className="mt-1 text-sm text-brand-800">
          Sign in to use the interactive Rights &amp; Powers Engine, log an FRSC/Traffic incident
          with evidence, or escalate urgent detention/abuse cases to human safeguarding officers.
        </p>
        <div className="mt-4 flex gap-3">
          <Link href="/dashboard" className="rounded-lg bg-brand-700 px-4 py-2 text-xs font-semibold text-white">
            Open Interactive Workspace
          </Link>
          <Link href="/lawyers" className="rounded-lg border border-brand-700 px-4 py-2 text-xs font-semibold text-brand-800">
            Find a Verified Lawyer
          </Link>
        </div>
      </div>
    </div>
  );
}
