'use client';

import { useEffect, useState } from 'react';
import { Building2, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export default function OrganisationsDirectoryPage() {
  const [orgs, setOrgs] = useState<any[]>([]);
  const [category, setCategory] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (category) params.set('serviceCategory', category);
    if (q) params.set('q', q);
    try {
      const data = await apiFetch(`/organisations?${params.toString()}`);
      setOrgs(data);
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
      <div className="flex items-center gap-2.5">
        <Building2 className="h-6 w-6 text-brand-700" />
        <h1 className="text-2xl font-bold text-slate-900">
          Verified Legal-Aid, Child-Protection &amp; Human-Rights Directory
        </h1>
      </div>
      <p className="mt-1 text-sm text-slate-600">
        Only verified organisations appear in this public directory. Newly registered organisations
        require independent administrator verification before receiving referrals.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          load();
        }}
        className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3"
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search organisation name or location..."
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Service Categories</option>
          <option value="LEGAL_AID">Legal-Aid Organisations</option>
          <option value="CHILD_PROTECTION">Child-Protection Organisations</option>
          <option value="HUMAN_RIGHTS">Human-Rights Organisations</option>
          <option value="PUBLIC_INSTITUTION">Public Institutions</option>
          <option value="APPROVED_REFERRAL">Approved Referral Services</option>
        </select>
        <button
          type="submit"
          className="rounded-xl bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800"
        >
          Filter Verified Directory
        </button>
      </form>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {loading ? (
          <p className="text-sm text-slate-500">Loading verified organisations...</p>
        ) : orgs.length === 0 ? (
          <p className="text-sm text-slate-500">No verified organisations match this filter.</p>
        ) : (
          orgs.map((o) => (
            <div key={o.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{o.name}</h2>
                  <p className="text-xs text-slate-500">
                    {o.serviceCategory} · {o.country?.name} · {o.locationLabel}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                  <CheckCircle2 className="h-3 w-3" /> {o.verificationStatus}
                </span>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-700">{o.servicesDescription}</p>
              <div className="mt-3 text-[11px] text-slate-500">
                Languages: {o.supportedLanguages?.join(', ')}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
