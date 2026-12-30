'use client';

import { useEffect, useState } from 'react';
import { Search, BookOpen, ExternalLink, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';

const QUICK_TOPICS = [
  { label: 'All Verified Laws', q: '' },
  { label: 'Constitution (Ch. IV)', q: 'constitution' },
  { label: 'Police Act 2020', q: 'police' },
  { label: 'FRSC Penalties', q: 'frsc' },
  { label: 'Child Protection', q: 'child' },
  { label: 'Anti-Torture & ACJA', q: 'torture' },
  { label: 'Claim Rights & Legal Aid', q: 'claim' },
  { label: 'Cybercrimes & Privacy', q: 'cybercrimes' },
];

export default function LegalResearchPage() {
  const [q, setQ] = useState('');
  const [includeAll, setIncludeAll] = useState(false);
  const [sources, setSources] = useState<any[]>([]);
  const [courtCases, setCourtCases] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  async function runSearch(queryText = q, showAll = includeAll) {
    setLoading(true);
    try {
      const [s, c] = await Promise.all([
        apiFetch(
          `/legal-sources/search?q=${encodeURIComponent(queryText)}&includeAll=${showAll ? 'true' : 'false'}`,
        ),
        apiFetch(`/legal-sources/court-cases?q=${encodeURIComponent(queryText)}`),
      ]);
      setSources(Array.isArray(s) ? s : []);
      setCourtCases(Array.isArray(c) ? c : []);
    } catch {
      // handled cleanly
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    runSearch('', false);
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BookOpen className="h-6 w-6 text-brand-700" />
          <h1 className="text-2xl font-bold text-slate-900">Verified Legal Research Database</h1>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Dual-Approved Federal &amp; State Statutes
        </span>
      </div>
      <p className="mt-1.5 text-sm text-slate-600">
        Search verified Nigerian Federal &amp; State Constitutions, Acts, Rules, Statutory Penalties,
        and Court Decisions stored directly in PostgreSQL.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch(q, includeAll);
        }}
        className="mt-5 flex flex-col gap-2 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by Act, section, penalty, or right (e.g., dangerous driving, arrest in lieu, bail, 25 years, child)..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg bg-brand-700 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-800"
        >
          Search
        </button>
      </form>

      {/* Quick topic filters */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {QUICK_TOPICS.map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => {
                setQ(t.q);
                runSearch(t.q, includeAll);
              }}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                q === t.q
                  ? 'bg-brand-700 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
          <input
            type="checkbox"
            checked={includeAll}
            onChange={(e) => {
              setIncludeAll(e.target.checked);
              runSearch(q, e.target.checked);
            }}
            className="rounded border-slate-300"
          />
          Include pending / superseded records
        </label>
      </div>

      <div className="mt-8 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
          Legal Instruments ({sources.length})
        </h2>
        {loading ? (
          <p className="text-sm text-slate-500">Searching verified legal database...</p>
        ) : sources.length === 0 ? (
          <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-500">
            No legal sources matched your query.
          </p>
        ) : (
          sources.map((src) => (
            <div key={src.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-slate-900">{src.title}</h3>
                <div className="flex items-center gap-2">
                  {src.sourceUrl && (
                    <a
                      href={src.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 hover:underline"
                    >
                      Source <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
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
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {src.jurisdictionLabel} · {src.instrumentType} · Citation: {src.shortCitation || 'N/A'}
                {src.gazetteDetails ? ` · ${src.gazetteDetails}` : ''}
              </p>
              {src.versions?.[0]?.sections?.map((sec: any) => (
                <div key={sec.id} className="mt-3 rounded-lg bg-slate-50 p-3.5 text-xs text-slate-700">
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
