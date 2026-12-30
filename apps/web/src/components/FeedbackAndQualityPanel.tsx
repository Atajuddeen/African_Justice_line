'use client';

import { useEffect, useState } from 'react';
import { Star, AlertTriangle, CheckCircle2, FileText } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export function FeedbackAndQualityPanel({ countries }: { countries: any[] }) {
  const [lawyers, setLawyers] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Impact Feedback Survey
  const [survey, setSurvey] = useState({
    serviceArea: 'GENERAL_JUSTICE',
    understandingScore: 5,
    satisfactionScore: 5,
    accessibilityScore: 5,
    comment: '',
  });

  // Lawyer Review
  const [review, setReview] = useState({
    lawyerId: '',
    contactRating: 5,
    respectRating: 5,
    communicationRating: 5,
    reliabilityRating: 5,
    deliveryRating: 5,
    overallRating: 5,
    comment: '',
  });

  // Formal Complaint
  const [complaint, setComplaint] = useState({
    lawyerId: '',
    category: 'COMMUNICATION',
    description: '',
    evidenceNotes: '',
  });

  // Statute Section Importer
  const [statute, setStatute] = useState({
    countryId: countries[0]?.id || '',
    jurisdictionLabel: 'Federal Republic of Nigeria',
    title: '',
    shortCitation: '',
    instrumentType: 'ACT',
    issuingAuthority: 'National Assembly / Official Gazette',
    highImpact: true,
    rawText: '',
  });

  useEffect(() => {
    apiFetch('/lawyers')
      .then((list) => {
        setLawyers(list);
        if (list[0]?.id) {
          setReview((p) => ({ ...p, lawyerId: list[0].id }));
          setComplaint((p) => ({ ...p, lawyerId: list[0].id }));
        }
      })
      .catch(() => {});
  }, []);

  async function submitSurvey(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiFetch('/impact/feedback', { method: 'POST', body: JSON.stringify(survey) });
      setNotice('Thank you! Your feedback has been recorded in the live Public Impact Dashboard (/impact).');
      setSurvey((p) => ({ ...p, comment: '' }));
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function submitLawyerReview(e: React.FormEvent) {
    e.preventDefault();
    if (!review.lawyerId) return;
    setError('');
    setNotice('');
    try {
      await apiFetch(`/lawyers/${review.lawyerId}/reviews`, {
        method: 'POST',
        body: JSON.stringify(review),
      });
      setNotice('Post-service lawyer review submitted for moderation.');
      setReview((p) => ({ ...p, comment: '' }));
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function submitComplaint(e: React.FormEvent) {
    e.preventDefault();
    if (!complaint.lawyerId) return;
    setError('');
    setNotice('');
    try {
      await apiFetch(`/lawyers/${complaint.lawyerId}/complaints`, {
        method: 'POST',
        body: JSON.stringify(complaint),
      });
      setNotice('Private complaint submitted to Independent Complaint Reviewers (never published unreviewed).');
      setComplaint((p) => ({ ...p, description: '', evidenceNotes: '' }));
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function importStatute(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    const chunks = statute.rawText
      .split(/(?=Section\s+\d+[A-Za-z0-9.-]*)/i)
      .map((s) => s.trim())
      .filter(Boolean);

    const sections =
      chunks.length > 0
        ? chunks.map((chunk, idx) => {
            const firstLine = chunk.split('\n')[0];
            const secMatch = firstLine.match(/^(Section\s+\d+[A-Za-z0-9.-]*)/i);
            return {
              sectionNumber: secMatch ? secMatch[1] : `Section ${idx + 1}`,
              heading: firstLine.slice(0, 120),
              bodyText: chunk,
            };
          })
        : [{ sectionNumber: 'Section 1', bodyText: statute.rawText }];

    try {
      const created = await apiFetch('/legal-sources', {
        method: 'POST',
        body: JSON.stringify({
          countryId: statute.countryId || countries[0]?.id,
          jurisdictionLabel: statute.jurisdictionLabel,
          title: statute.title,
          shortCitation: statute.shortCitation,
          instrumentType: statute.instrumentType,
          issuingAuthority: statute.issuingAuthority,
          highImpact: statute.highImpact,
          fullText: statute.rawText,
          sections,
        }),
      });
      setNotice(
        `Imported "${created.title}" into ${sections.length} structured section(s) (Status: ${created.status} — awaiting independent review).`,
      );
      setStatute((p) => ({ ...p, title: '', shortCitation: '', rawText: '' }));
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> {notice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Post-Service Feedback Survey */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Star className="h-4 w-4 text-amber-500" />
            Platform Understanding &amp; Satisfaction Survey
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Feeds directly into the live Public Impact &amp; Measurement Dashboard (`/impact`).
          </p>
          <form onSubmit={submitSurvey} className="mt-4 space-y-3 text-xs">
            <select
              value={survey.serviceArea}
              onChange={(e) => setSurvey({ ...survey, serviceArea: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            >
              <option value="GENERAL_JUSTICE">General Access to Justice</option>
              <option value="CHILD_PROTECTION">Child Protection &amp; Digital Safety</option>
              <option value="LEGAL_RESEARCH">Legal Research</option>
            </select>
            <div className="grid grid-cols-3 gap-2">
              <label className="block">
                <span className="font-semibold">Understanding (1-5)</span>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={survey.understandingScore}
                  onChange={(e) => setSurvey({ ...survey, understandingScore: Number(e.target.value) })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-1.5"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Satisfaction (1-5)</span>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={survey.satisfactionScore}
                  onChange={(e) => setSurvey({ ...survey, satisfactionScore: Number(e.target.value) })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-1.5"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Accessibility (1-5)</span>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={survey.accessibilityScore}
                  onChange={(e) => setSurvey({ ...survey, accessibilityScore: Number(e.target.value) })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-1.5"
                />
              </label>
            </div>
            <textarea
              rows={2}
              placeholder="Optional comment..."
              value={survey.comment}
              onChange={(e) => setSurvey({ ...survey, comment: e.target.value })}
              className="w-full rounded-xl border border-slate-300 p-2.5"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-brand-700 py-2.5 font-semibold text-white hover:bg-brand-800"
            >
              Submit Impact Feedback
            </button>
          </form>
        </div>

        {/* Lawyer Quality Review & Formal Complaint */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">Rate Verified Lawyer After Service</h2>
            <form onSubmit={submitLawyerReview} className="mt-3 space-y-2.5 text-xs">
              <select
                value={review.lawyerId}
                onChange={(e) => setReview({ ...review, lawyerId: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              >
                {lawyers.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.fullLegalName} ({l.lawyerCode})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['contactRating', 'Contact'],
                    ['respectRating', 'Respect'],
                    ['communicationRating', 'Comms'],
                    ['reliabilityRating', 'Reliability'],
                    ['deliveryRating', 'Delivery'],
                    ['overallRating', 'Overall'],
                  ] as const
                ).map(([k, lbl]) => (
                  <label key={k} className="block">
                    <span className="text-[11px] font-semibold">{lbl} (1-5)</span>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={review[k]}
                      onChange={(e) => setReview({ ...review, [k]: Number(e.target.value) })}
                      className="mt-0.5 w-full rounded-lg border border-slate-300 px-2 py-1"
                    />
                  </label>
                ))}
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-slate-900 py-2 font-semibold text-white"
              >
                Submit Lawyer Review
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">File Private Complaint Against Lawyer</h2>
            <form onSubmit={submitComplaint} className="mt-3 space-y-2.5 text-xs">
              <select
                value={complaint.lawyerId}
                onChange={(e) => setComplaint({ ...complaint, lawyerId: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              >
                {lawyers.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.fullLegalName} ({l.lawyerCode})
                  </option>
                ))}
              </select>
              <textarea
                required
                rows={2}
                placeholder="Describe complaint privately for Independent Complaint Reviewer..."
                value={complaint.description}
                onChange={(e) => setComplaint({ ...complaint, description: e.target.value })}
                className="w-full rounded-xl border border-slate-300 p-2.5"
              />
              <button
                type="submit"
                className="w-full rounded-xl border border-red-300 bg-red-50 py-2 font-semibold text-red-700 hover:bg-red-100"
              >
                Submit Private Complaint
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Statute Section Parser & Importer */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <FileText className="h-4 w-4 text-brand-700" />
          Official Statute Multi-Section Importer (For Legal Research Officers)
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Paste gazetted statutory text containing &quot;Section 1... Section 2...&quot; — automatically
          splits into structured numbered sections and submits to the 13-stage independent review
          queue (never auto-published).
        </p>
        <form onSubmit={importStatute} className="mt-4 space-y-3 text-xs">
          <div className="grid gap-2 sm:grid-cols-3">
            <input
              required
              placeholder="Statute Title (e.g. Child Rights Act 2003)"
              value={statute.title}
              onChange={(e) => setStatute({ ...statute, title: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2"
            />
            <input
              placeholder="Short Citation (e.g. CRA-2003)"
              value={statute.shortCitation}
              onChange={(e) => setStatute({ ...statute, shortCitation: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2"
            />
            <input
              placeholder="Jurisdiction (e.g. Federal Republic of Nigeria)"
              value={statute.jurisdictionLabel}
              onChange={(e) => setStatute({ ...statute, jurisdictionLabel: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <textarea
            required
            rows={4}
            placeholder={"Section 1 Best interest of a child...\nSection 2 Right to survival and development..."}
            value={statute.rawText}
            onChange={(e) => setStatute({ ...statute, rawText: e.target.value })}
            className="w-full rounded-xl border border-slate-300 p-3 font-mono text-[11px]"
          />
          <button
            type="submit"
            className="rounded-xl bg-brand-700 px-5 py-2.5 font-semibold text-white hover:bg-brand-800"
          >
            Parse Sections &amp; Submit for Verification
          </button>
        </form>
      </div>
    </div>
  );
}
