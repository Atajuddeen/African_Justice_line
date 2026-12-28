'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BadgeCheck, MapPin, Languages } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export default function LawyersDirectoryPage() {
  const [lawyers, setLawyers] = useState<any[]>([]);
  const [area, setArea] = useState('');
  const [serviceType, setServiceType] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (area) params.set('areaOfLaw', area);
    if (serviceType) params.set('serviceType', serviceType);
    try {
      const data = await apiFetch(`/lawyers?${params.toString()}`);
      setLawyers(data);
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Find a Verified Lawyer</h1>
          <p className="mt-1 text-sm text-slate-600">
            Verified volunteer, legal aid, private, and international specialist lawyers. Private
            phone numbers are never exposed — all referrals use protected consent-based messaging.
          </p>
        </div>
        <Link
          href="/register?role=LAWYER"
          className="rounded-lg bg-brand-700 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800"
        >
          Join as a Lawyer
        </Link>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          load();
        }}
        className="mt-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3"
      >
        <input
          type="text"
          value={area}
          onChange={(e) => setArea(e.target.value)}
          placeholder="Area of law (e.g. Human Rights, Traffic, Bail)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          value={serviceType}
          onChange={(e) => setServiceType(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Service Types</option>
          <option value="VOLUNTEER">Volunteer / Pro Bono</option>
          <option value="SPONSORED">Sponsored Legal Aid</option>
          <option value="PRIVATE">Private (Paid)</option>
          <option value="INTERNATIONAL_SPECIALIST">International Specialist</option>
        </select>
        <button
          type="submit"
          className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800"
        >
          Filter Directory
        </button>
      </form>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {loading ? (
          <p className="text-sm text-slate-500">Loading verified lawyers...</p>
        ) : lawyers.length === 0 ? (
          <p className="text-sm text-slate-500">No verified lawyers match your filter.</p>
        ) : (
          lawyers.map((l) => (
            <div key={l.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{l.fullLegalName}</h2>
                  <p className="text-xs text-slate-500">
                    ID: <code>{l.lawyerCode}</code> · {l.regulatorName}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  {l.verificationStatus}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-brand-700" />
                  {l.country?.name} {l.division?.displayName ? `· ${l.division.displayName}` : ''}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Languages className="h-3.5 w-3.5 text-brand-700" />
                  {l.languages?.map((x: any) => x.languageCode).join(', ') || 'en'}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {l.specialisations?.map((s: any) => (
                  <span key={s.id} className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">
                    {s.areaOfLaw}
                  </span>
                ))}
              </div>

              {l.feeStructureNotes && (
                <p className="mt-3 text-xs text-slate-600">
                  <strong>Fee Disclosure:</strong> {l.feeStructureNotes}
                </p>
              )}

              <div className="mt-4">
                <Link
                  href="/dashboard"
                  className="inline-block rounded-lg border border-brand-700 px-3.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                >
                  Request Consent-Based Referral in Workspace
                </Link>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
