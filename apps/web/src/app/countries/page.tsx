'use client';

import { useEffect, useState } from 'react';
import { Globe2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export default function CountriesPage() {
  const [countries, setCountries] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [divisions, setDivisions] = useState<any[]>([]);

  useEffect(() => {
    apiFetch('/territory/countries?all=true')
      .then((list) => {
        setCountries(list);
        if (list[0]?.id) setSelectedId(list[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    apiFetch(`/territory/countries/${selectedId}/divisions`)
      .then(setDivisions)
      .catch(() => setDivisions([]));
  }, [selectedId]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex items-center gap-2.5">
        <Globe2 className="h-6 w-6 text-brand-700" />
        <h1 className="text-2xl font-bold text-slate-900">Countries &amp; Administrative Hierarchy</h1>
      </div>
      <p className="mt-1 text-sm text-slate-600">
        JusticeLine Africa starts with Nigeria and supports controlled expansion to other African
        countries via configurable administrative levels (Country → State/Province → LGA/District → City).
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <div className="space-y-3">
          {countries.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              className={`w-full rounded-xl border p-4 text-left transition ${
                selectedId === c.id
                  ? 'border-brand-700 bg-brand-50 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">
                  {c.name} ({c.isoCode})
                </span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  {c.status}
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Divisions: {c._count?.divisions ?? 0} · Cases: {c._count?.clientCases ?? 0} · Lawyers:{' '}
                {c._count?.lawyers ?? 0}
              </div>
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 md:col-span-2">
          <h2 className="text-sm font-bold text-slate-900">Configured Administrative Divisions</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Level</th>
                  <th className="py-2 pr-3">Division Name</th>
                  <th className="py-2 pr-3">Parent</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {divisions.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2 pr-3 font-medium text-brand-700">{d.levelType?.name}</td>
                    <td className="py-2 pr-3 font-semibold text-slate-900">{d.displayName}</td>
                    <td className="py-2 pr-3 text-slate-600">{d.parent?.displayName || '—'}</td>
                    <td className="py-2 text-slate-600">{d.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
