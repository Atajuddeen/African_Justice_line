'use client';

import { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  AlertTriangle,
  Download,
  UserCheck,
  Globe2,
  FileCheck2,
} from 'lucide-react';
import { API_BASE, apiFetch, getSession } from '@/lib/api';

export function AdminManagementPanel({
  countries,
  roles,
}: {
  countries: any[];
  roles: string[];
}) {
  const [selectedCountryId, setSelectedCountryId] = useState(countries[0]?.id || '');
  const [onboarding, setOnboarding] = useState<any>(null);
  const [orgs, setOrgs] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [allRoles, setAllRoles] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // New Org form
  const [newOrg, setNewOrg] = useState({
    countryId: countries[0]?.id || '',
    name: '',
    serviceCategory: 'CHILD_PROTECTION',
    locationLabel: '',
    email: '',
    phone: '',
    servicesDescription: '',
  });

  // Role Assignment form
  const [assignForm, setAssignForm] = useState({
    targetUserId: '',
    roleCode: 'STATE_ADMIN',
    countryId: countries[0]?.id || '',
    scopeLevel: 'COUNTRY',
  });

  const isGlobal = roles.includes('GLOBAL_SUPER_ADMIN');

  async function loadAll(cid: string) {
    setError('');
    try {
      const [orgList, roleList, userList] = await Promise.all([
        apiFetch('/organisations?includePending=true'),
        apiFetch('/territory/roles').catch(() => []),
        apiFetch('/territory/users').catch(() => []),
      ]);
      setOrgs(orgList);
      setAllRoles(roleList);
      setUsers(userList);
      if (cid) {
        apiFetch(`/territory/countries/${cid}/onboarding`)
          .then(setOnboarding)
          .catch(() => setOnboarding(null));
      }
    } catch (err: any) {
      setError(err.message);
    }
  }

  useEffect(() => {
    const cid = selectedCountryId || countries[0]?.id || '';
    if (cid && !selectedCountryId) setSelectedCountryId(cid);
    loadAll(cid);
  }, [selectedCountryId, countries.length]);

  async function handleSaveOnboarding(approveOperational?: boolean) {
    if (!onboarding) return;
    setError('');
    setNotice('');
    try {
      const updated = await apiFetch(
        `/territory/countries/${selectedCountryId}/onboarding`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            legalSourcesVerified: onboarding.legalSourcesVerified,
            serviceDirectoriesVerified: onboarding.serviceDirectoriesVerified,
            childProtectionOrgsVerified: onboarding.childProtectionOrgsVerified,
            emergencyContactsVerified: onboarding.emergencyContactsVerified,
            languagesValidated: onboarding.languagesValidated,
            privacyRequirementsReviewed: onboarding.privacyRequirementsReviewed,
            ...(approveOperational !== undefined ? { operationalApproved: approveOperational } : {}),
          }),
        },
      );
      setOnboarding(updated);
      setNotice('Country onboarding checklist updated.');
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleRegisterOrg(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const created = await apiFetch('/organisations', {
        method: 'POST',
        body: JSON.stringify({
          countryId: newOrg.countryId || countries[0]?.id,
          name: newOrg.name,
          serviceCategory: newOrg.serviceCategory,
          locationLabel: newOrg.locationLabel,
          officialContact: { email: newOrg.email, phone: newOrg.phone },
          servicesDescription: newOrg.servicesDescription,
          supportedLanguages: ['en'],
        }),
      });
      setNotice(`Organisation registered (${created.verificationStatus}). Ready for verification.`);
      setNewOrg((p) => ({ ...p, name: '', locationLabel: '', email: '', phone: '', servicesDescription: '' }));
      loadAll(selectedCountryId);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleVerifyOrg(id: string, decision: 'VERIFIED' | 'REJECTED') {
    setError('');
    setNotice('');
    try {
      await apiFetch(`/organisations/${id}/verify`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          verificationEvidence: `Verified via Admin Management Portal (${new Date().toISOString().slice(0, 10)})`,
        }),
      });
      setNotice(`Organisation status updated to ${decision}.`);
      loadAll(selectedCountryId);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleAssignRole(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiFetch('/territory/assignments', {
        method: 'POST',
        body: JSON.stringify({
          ...assignForm,
          countryId: assignForm.countryId || countries[0]?.id,
        }),
      });
      setNotice(`Assigned role ${assignForm.roleCode} successfully.`);
      loadAll(selectedCountryId);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleDownloadImpactCsv() {
    setError('');
    try {
      const sess = getSession();
      const res = await fetch(`${API_BASE}/impact/export`, {
        headers: sess?.accessToken ? { Authorization: `Bearer ${sess.accessToken}` } : {},
      });
      if (!res.ok) throw new Error(`Export failed (HTTP ${res.status})`);
      const csv = await res.text();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `justiceline_impact_report_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice('Aggregated Impact CSV report downloaded (zero child PII included).');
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

      {/* 1. Impact CSV Export + Country Onboarding Gate */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <Globe2 className="h-5 w-5 text-brand-700" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Country Onboarding Verification Gate &amp; Impact Export
              </h2>
              <p className="text-xs text-slate-500">
                No country can be marked Operational until all 6 verification criteria are checked.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDownloadImpactCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" /> Export Impact CSV
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
          <select
            value={selectedCountryId}
            onChange={(e) => setSelectedCountryId(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 font-semibold"
          >
            {countries.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.isoCode}) — {c.status}
              </option>
            ))}
          </select>
          {onboarding && (
            <span
              className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                onboarding.operationalApproved
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-900'
              }`}
            >
              {onboarding.operationalApproved ? 'OPERATIONAL APPROVED' : 'PRE-OPERATIONAL / VERIFYING'}
            </span>
          )}
        </div>

        {onboarding && (
          <div className="mt-4 space-y-4">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
              {[
                { key: 'legalSourcesVerified', label: 'Official Legal Sources Verified' },
                { key: 'serviceDirectoriesVerified', label: 'Legal-Aid & Lawyer Directories Verified' },
                { key: 'childProtectionOrgsVerified', label: 'Child-Protection Organisations Verified' },
                { key: 'emergencyContactsVerified', label: 'Emergency Numbers Verified' },
                { key: 'languagesValidated', label: 'Local Languages Human-Validated' },
                { key: 'privacyRequirementsReviewed', label: 'Country Privacy Law Reviewed' },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 font-medium text-slate-800"
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-brand-700"
                    checked={Boolean(onboarding[item.key])}
                    onChange={(e) =>
                      setOnboarding({ ...onboarding, [item.key]: e.target.checked })
                    }
                  />
                  {item.label}
                </label>
              ))}
            </div>
            {isGlobal && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveOnboarding()}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  Save Checklist Progress
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveOnboarding(true)}
                  className="rounded-xl bg-brand-700 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800"
                >
                  Approve Country Operational
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Verified Organisations Registration & Verification Queue */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Building2 className="h-4 w-4 text-brand-700" />
            Register Legal-Aid / Child-Protection / Human-Rights Organisation
          </div>
          <form onSubmit={handleRegisterOrg} className="mt-4 space-y-2.5 text-xs">
            <input
              required
              placeholder="Organisation Name"
              value={newOrg.name}
              onChange={(e) => setNewOrg({ ...newOrg, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newOrg.serviceCategory}
                onChange={(e) => setNewOrg({ ...newOrg, serviceCategory: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2"
              >
                <option value="CHILD_PROTECTION">Child Protection</option>
                <option value="LEGAL_AID">Legal Aid</option>
                <option value="HUMAN_RIGHTS">Human Rights</option>
                <option value="PUBLIC_INSTITUTION">Public Institution</option>
                <option value="APPROVED_REFERRAL">Approved Referral Service</option>
              </select>
              <input
                required
                placeholder="City / State Location"
                value={newOrg.locationLabel}
                onChange={(e) => setNewOrg({ ...newOrg, locationLabel: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                placeholder="Official Email"
                value={newOrg.email}
                onChange={(e) => setNewOrg({ ...newOrg, email: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2"
              />
              <input
                placeholder="Official Helpline / Phone"
                value={newOrg.phone}
                onChange={(e) => setNewOrg({ ...newOrg, phone: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <textarea
              required
              rows={2}
              placeholder="Services provided..."
              value={newOrg.servicesDescription}
              onChange={(e) => setNewOrg({ ...newOrg, servicesDescription: e.target.value })}
              className="w-full rounded-xl border border-slate-300 p-3"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-brand-700 py-2.5 font-semibold text-white hover:bg-brand-800"
            >
              Register Organisation (Pending Verification)
            </button>
          </form>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">
            Organisation Verification Queue ({orgs.length})
          </h2>
          <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto text-xs">
            {orgs.map((o) => (
              <div key={o.id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{o.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      o.verificationStatus === 'VERIFIED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {o.verificationStatus}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {o.serviceCategory} · {o.locationLabel}
                </div>
                {o.verificationStatus !== 'VERIFIED' && (
                  <div className="mt-2 flex gap-2">
                    <button
                      onClick={() => handleVerifyOrg(o.id, 'VERIFIED')}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      <FileCheck2 className="h-3 w-3" /> Verify
                    </button>
                    <button
                      onClick={() => handleVerifyOrg(o.id, 'REJECTED')}
                      className="rounded-lg border border-red-300 px-2.5 py-1 text-[11px] font-semibold text-red-700"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3. User & Subordinate Role Manager */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <UserCheck className="h-4 w-4 text-brand-700" />
          User &amp; Subordinate Role Assignment ({users.length} users in scope)
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Server-side anti-privilege-escalation enforced: lower administrators cannot assign equal
          or higher roles.
        </p>
        <form onSubmit={handleAssignRole} className="mt-4 grid gap-3 text-xs sm:grid-cols-4">
          <select
            required
            value={assignForm.targetUserId}
            onChange={(e) => setAssignForm({ ...assignForm, targetUserId: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2"
          >
            <option value="">Select User...</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.profile?.fullName || u.email || u.phone}
              </option>
            ))}
          </select>
          <select
            value={assignForm.roleCode}
            onChange={(e) => setAssignForm({ ...assignForm, roleCode: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2"
          >
            {allRoles.map((r) => (
              <option key={r.code} value={r.code}>
                {r.name}
              </option>
            ))}
          </select>
          <select
            value={assignForm.scopeLevel}
            onChange={(e) => setAssignForm({ ...assignForm, scopeLevel: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2"
          >
            <option value="COUNTRY">Country Scope</option>
            <option value="STATE">State / Province Scope</option>
            <option value="LGA">LGA / District Scope</option>
            <option value="CITY">City / Local Scope</option>
          </select>
          <button
            type="submit"
            className="rounded-xl bg-brand-700 px-4 py-2 font-semibold text-white hover:bg-brand-800"
          >
            Assign Role &amp; Territory
          </button>
        </form>
      </div>
    </div>
  );
}
