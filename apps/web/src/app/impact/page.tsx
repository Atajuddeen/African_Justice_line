'use client';

import { useEffect, useState } from 'react';
import { BarChart3, ShieldCheck, AlertTriangle } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export default function PublicImpactPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/impact/public')
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex items-center gap-2.5">
        <BarChart3 className="h-6 w-6 text-brand-700" />
        <h1 className="text-2xl font-bold text-slate-900">
          Public Impact &amp; Measurement Dashboard
        </h1>
      </div>
      <p className="mt-1 text-sm text-slate-600">
        Real-time aggregated measurements directly from the JusticeLine Africa database. Zero
        invented results; child-protection statistics apply strict k-anonymity suppression.
      </p>

      {loading ? (
        <p className="mt-6 text-sm text-slate-500">Loading real-time measurements...</p>
      ) : !data ? (
        <p className="mt-6 text-sm text-red-600">Unable to load impact metrics.</p>
      ) : (
        <div className="mt-6 space-y-6">
          {/* Environment & Timestamp Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <strong>{data.environmentNotice}</strong>
            </div>
            <span className="text-[11px] text-amber-800">
              Last Updated: <code>{data.updatedAt}</code>
            </span>
          </div>

          {/* Core Metrics */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Total Registered Users', value: data.metrics.totalUsers },
              { label: 'Countries Configured', value: data.metrics.countriesConfigured },
              { label: 'Countries Operational (Verified)', value: data.metrics.countriesOperationalApproved },
              { label: 'Supported Languages', value: data.metrics.supportedLanguagesCount },
              { label: 'Verified Legal Sources', value: data.metrics.verifiedLegalSources },
              { label: 'AI Legal Interactions', value: data.metrics.legalInformationInteractions },
              { label: 'Verified Lawyers', value: data.metrics.verifiedLawyers },
              { label: 'Verified Organisations', value: data.metrics.verifiedOrganisations },
              { label: 'General Justice Cases', value: data.metrics.totalGeneralCases },
              { label: 'Referral Acceptance Rate', value: `${data.metrics.referralAcceptanceRatePct}%` },
              {
                label: 'Avg Understanding (1–5)',
                value: data.metrics.averageUnderstandingScore ?? 'No surveys yet',
              },
              {
                label: 'Avg Satisfaction (1–5)',
                value: data.metrics.averageSatisfactionScore ?? 'No surveys yet',
              },
            ].map((m) => (
              <div key={m.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {m.label}
                </div>
                <div className="mt-2 text-2xl font-extrabold text-slate-900">{String(m.value)}</div>
              </div>
            ))}
          </div>

          {/* Child Protection Privacy-Thresholded Block */}
          <div className="rounded-2xl border border-brand-200 bg-brand-50/70 p-6">
            <div className="flex items-center gap-2 text-sm font-bold text-brand-900">
              <ShieldCheck className="h-5 w-5 text-brand-700" />
              Child Protection Metrics (Privacy-Thresholded, k ≥ {data.childProtectionAggregated.privacyThresholdApplied})
            </div>
            <p className="mt-1 text-xs text-brand-800">{data.childProtectionAggregated.privacyNotice}</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-white p-4 text-xs shadow-sm">
                <div className="text-slate-500">Total Safe Reports</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {String(data.childProtectionAggregated.totalSafeReports)}
                </div>
              </div>
              <div className="rounded-xl bg-white p-4 text-xs shadow-sm">
                <div className="text-slate-500">Human Safeguarding Escalations</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {String(data.childProtectionAggregated.escalatedToHumanSafeguarding)}
                </div>
              </div>
              <div className="rounded-xl bg-white p-4 text-xs shadow-sm">
                <div className="text-slate-500">Completed Follow-Ups</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {String(data.childProtectionAggregated.completedFollowUps)}
                </div>
              </div>
            </div>
          </div>

          {/* Methodology */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs text-slate-600">
            <div className="font-bold text-slate-900">Measurement Methodology</div>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li><strong>Source:</strong> {data.methodology.source}</li>
              <li><strong>Referral Acceptance Rate:</strong> {data.methodology.referralAcceptanceRate}</li>
              <li><strong>Child Privacy Protection:</strong> {data.methodology.childPrivacyProtection}</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
