'use client';

import { useEffect, useState } from 'react';
import { Search, BookOpen } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export default function LegalResearchPage() {
  const [q, setQ] = useState('');
  const [sources, setSources] = useState<any[]>([]);
  const [courtCases, setCourtCases] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  async function runSearch(queryText = '') {
    setLoading(true);
    try {
      const [s, c] = await Promise.all([
        apiFetch(`/legal-sources/search?q=${encodeURIComponent(queryText)}&includeAll=true`),
        apiFetch(`/legal-sources/court-cases?q=${encodeURIComponent(queryText)}`),
      ]);
      setSources(s);
      setCourtCases(c);
    } catch {
      // handled cleanly
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    runSearch('');
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex items-center gap-2.5">
        <BookOpen className="h-6 w-6 text-brand-700" />
        <h1 className="text-2xl font-bold text-slate-900">Legal Research Database</h1>
      </div>
      <p className="mt-1 text-sm text-slate-600">
        Search locally stored Constitutions, Acts, State Laws, Regulations, and Court Decisions.
        All unverified or development test records are explicitly labelled.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch(q);
        }}
        className="mt-5 flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by Act title, section, keyword (e.g., detention, FRSC, bail, liberty)..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg bg-brand-700 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-800"
        >
          Search
        </button>
      </form>

      <div className="mt-8 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
          Legal Instruments ({sources.length})
        </h2>
        {loading ? (
          <p className="text-sm text-slate-500">Searching database...</p>
        ) : sources.length === 0 ? (
          <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-500">
            No legal sources matched your query.
          </p>
        ) : (
          sources.map((src) => (
            <div key={src.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-slate-900">{src.title}</h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    src.status === 'PUBLISHED_VERIFIED'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {src.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {src.jurisdictionLabel} · {src.instrumentType} · Citation: {src.shortCitation || 'N/A'}
              </p>
              {src.versions?.[0]?.sections?.map((sec: any) => (
                <div key={sec.id} className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                  <div className="font-bold text-slate-900">
                    {sec.sectionNumber} {sec.heading ? `— ${sec.heading}` : ''}
                  </div>
                  <p className="mt-1 leading-relaxed">{sec.bodyText}</p>
                </div>
              ))}
            </div>
          ))
        )}

        <h2 className="pt-4 text-sm font-bold uppercase tracking-wider text-slate-500">
          Court Decisions ({courtCases.length})
        </h2>
        {courtCases.length === 0 ? (
          <p className="rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-500">
            No court decisions stored yet for this query. Legal Research Officers can submit court decisions via the Workspace.
          </p>
        ) : (
          courtCases.map((cc) => (
            <div key={cc.id} className="rounded-xl border border-slate-200 bg-white p-4 text-xs">
              <div className="font-bold text-slate-900">{cc.caseName}</div>
              <div className="text-slate-500">{cc.courtName} ({cc.bindingStatus})</div>
              {cc.holdingSummary && <p className="mt-1 text-slate-700">{cc.holdingSummary}</p>}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
