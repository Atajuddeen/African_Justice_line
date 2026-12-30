'use client';

import { useEffect, useState } from 'react';
import { ShieldAlert, HeartHandshake, CheckCircle2, AlertTriangle } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export function ChildProtectionPanel({
  countries,
  roles,
}: {
  countries: any[];
  roles: string[];
}) {
  const [cases, setCases] = useState<any[]>([]);
  const [cpOrgs, setCpOrgs] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState({
    countryId: countries[0]?.id || '',
    triageLevel: 'NON_URGENT_CONCERN',
    reporterType: 'TRUSTED_ADULT',
    ageBracket: '13_TO_15',
    category: 'ONLINE_SAFETY',
    summary: '',
    incidentPeriod: '',
  });
  const [selectedOrgByCase, setSelectedOrgByCase] = useState<Record<string, string>>({});

  const isSafeguardingOfficer =
    roles.includes('SAFEGUARDING_OFFICER') || roles.includes('GLOBAL_SUPER_ADMIN');

  async function load() {
    try {
      const [list, orgs] = await Promise.all([
        apiFetch('/child-protection/cases'),
        apiFetch('/organisations?serviceCategory=CHILD_PROTECTION'),
      ]);
      setCases(list);
      setCpOrgs(orgs);
    } catch (err: any) {
      setError(err.message || 'Unable to load child-protection records.');
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await apiFetch('/child-protection/cases', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          countryId: form.countryId || countries[0]?.id,
          emergencyWarningAcknowledged: true,
        }),
      });
      setNotice(
        `Safe report logged (${res.safeguardingReference}). ${res.emergencyGuidance}`,
      );
      setForm((p) => ({ ...p, summary: '', incidentPeriod: '' }));
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleRefer(caseId: string) {
    const orgId = selectedOrgByCase[caseId] || cpOrgs[0]?.id;
    if (!orgId) {
      setError('No verified child-protection organisation selected.');
      return;
    }
    setError('');
    setNotice('');
    try {
      await apiFetch(`/child-protection/cases/${caseId}/refer`, {
        method: 'POST',
        body: JSON.stringify({ referralOrganisationId: orgId }),
      });
      setNotice('Case referred to verified child-protection organisation.');
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleFollowUp(caseId: string, followUpStatus: string) {
    setError('');
    setNotice('');
    try {
      await apiFetch(`/child-protection/cases/${caseId}/follow-up`, {
        method: 'PATCH',
        body: JSON.stringify({
          followUpStatus,
          ...(followUpStatus === 'COMPLETED' ? { resolutionStatus: 'RESOLVED_AFTER_HUMAN_REVIEW' } : {}),
        }),
      });
      setNotice(`Follow-up status updated to ${followUpStatus}.`);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-2xl border-2 border-red-200 bg-red-50 p-4 text-xs text-red-950">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
        <div>
          <strong>Emergency &amp; AI Boundary Notice:</strong> JusticeLine Africa is NOT an
          emergency service — call local emergency services (e.g., 112 in Nigeria) in immediate
          danger. AI never investigates allegations or makes safeguarding decisions; serious
          concerns escalate directly to human Safeguarding Officers.
        </div>
      </div>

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
        {/* Safe Reporting Form */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <HeartHandshake className="h-4 w-4 text-brand-700" />
            Submit Protected Child-Safeguarding Report
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Data-minimised intake (no child photo or full DOB required). Stored as{' '}
            <code>HIGHLY_SENSITIVE_SAFEGUARDING</code> — inaccessible even to Country Admins.
          </p>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-xs">
            <div className="grid gap-2 sm:grid-cols-2">
              <select
                value={form.countryId || countries[0]?.id || ''}
                onChange={(e) => setForm({ ...form, countryId: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2"
              >
                {countries.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <select
                value={form.triageLevel}
                onChange={(e) => setForm({ ...form, triageLevel: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2"
              >
                <option value="GENERAL_INFO">General Child Rights Info</option>
                <option value="NON_URGENT_CONCERN">Non-Urgent Protection Concern</option>
                <option value="SERIOUS_SAFEGUARDING">Serious Safeguarding Concern (Auto-Escalate)</option>
                <option value="IMMEDIATE_DANGER">Immediate Danger / Emergency (Auto-Escalate)</option>
              </select>
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              <select
                value={form.reporterType}
                onChange={(e) => setForm({ ...form, reporterType: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2"
              >
                <option value="CHILD_YOUTH">Child / Youth</option>
                <option value="PARENT_GUARDIAN">Parent / Guardian</option>
                <option value="TRUSTED_ADULT">Trusted Adult</option>
                <option value="PROFESSIONAL">Professional</option>
              </select>
              <select
                value={form.ageBracket}
                onChange={(e) => setForm({ ...form, ageBracket: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2"
              >
                <option value="UNDER_13">Under 13</option>
                <option value="13_TO_15">Ages 13–15</option>
                <option value="16_TO_17">Ages 16–17</option>
                <option value="ADULT_ON_BEHALF">Adult on Behalf</option>
              </select>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2"
              >
                <option value="ONLINE_SAFETY">Online / Digital Safety</option>
                <option value="ABUSE_NEGLECT">Abuse or Neglect</option>
                <option value="EXPLOITATION">Exploitation</option>
                <option value="TRAFFICKING">Trafficking Risk</option>
                <option value="DETENTION_MINOR">Minor in Detention</option>
                <option value="RIGHTS_EDUCATION">Rights Education</option>
              </select>
            </div>

            <input
              placeholder="Approximate incident period (optional)"
              value={form.incidentPeriod}
              onChange={(e) => setForm({ ...form, incidentPeriod: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
            <textarea
              required
              rows={3}
              placeholder="Describe the concern safely without including unnecessary identifying details..."
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className="w-full rounded-xl border border-slate-300 p-3"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-brand-700 py-2.5 font-semibold text-white hover:bg-brand-800"
            >
              Submit Protected Report
            </button>
          </form>
        </div>

        {/* Restricted Queue / Own Reports */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">
            {isSafeguardingOfficer
              ? `Restricted Safeguarding Officer Queue (${cases.length})`
              : `Your Submitted Reports (${cases.length})`}
          </h2>
          <div className="mt-4 max-h-[420px] space-y-3 overflow-y-auto text-xs">
            {cases.length === 0 ? (
              <p className="text-slate-500">No child-protection reports in your authorised view.</p>
            ) : (
              cases.map((c) => (
                <div key={c.id} className="rounded-xl border border-slate-200 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{c.safeguardingReference}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        c.requiresHumanEscalation
                          ? 'bg-red-100 text-red-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {c.triageLevel}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-700">{c.summary}</p>
                  <div className="mt-1.5 text-[10px] text-slate-500">
                    Status: <strong>{c.resolutionStatus}</strong> · Follow-Up:{' '}
                    <strong>{c.followUpStatus}</strong>
                    {c.referralOrganisation ? ` · Referred to: ${c.referralOrganisation.name}` : ''}
                  </div>

                  {isSafeguardingOfficer && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
                      <select
                        value={selectedOrgByCase[c.id] || cpOrgs[0]?.id || ''}
                        onChange={(e) =>
                          setSelectedOrgByCase((p) => ({ ...p, [c.id]: e.target.value }))
                        }
                        className="rounded-lg border border-slate-300 px-2 py-1 text-[11px]"
                      >
                        {cpOrgs.map((o) => (
                          <option key={o.id} value={o.id}>{o.name}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => handleRefer(c.id)}
                        className="rounded-lg bg-brand-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        Refer to Verified Org
                      </button>
                      <button
                        onClick={() => handleFollowUp(c.id, 'COMPLETED')}
                        className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        Mark Follow-Up Complete
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
