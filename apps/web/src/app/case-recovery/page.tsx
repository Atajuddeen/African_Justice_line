'use client';

import { useState } from 'react';
import { apiFetch } from '@/lib/api';

export default function CaseRecoveryPage() {
  const [statusRef, setStatusRef] = useState('');
  const [statusLast4, setStatusLast4] = useState('');
  const [statusData, setStatusData] = useState<any>(null);
  const [statusErr, setStatusErr] = useState('');
  const [statusLoading, setStatusLoading] = useState(false);

  const [caseReference, setCaseReference] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newChannel, setNewChannel] = useState('PHONE');
  const [newContact, setNewContact] = useState('');
  const [result, setResult] = useState<string>('');
  const [error, setError] = useState<string>('');

  async function handleStatusLookup(e: React.FormEvent) {
    e.preventDefault();
    setStatusErr('');
    setStatusData(null);
    setStatusLoading(true);
    try {
      const res = await apiFetch(
        `/voice/case-status?ref=${encodeURIComponent(statusRef.trim())}&phoneLast4=${encodeURIComponent(statusLast4.trim())}`,
      );
      setStatusData(res);
    } catch (err: any) {
      setStatusErr(err.message || 'No matching case found.');
    } finally {
      setStatusLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setResult('');
    try {
      const res = await apiFetch('/cases/recovery', {
        method: 'POST',
        body: JSON.stringify({ caseReference, recoveryCode, newChannel, newContact }),
      });
      setResult(`${res.message} (Challenge ID: ${res.challengeId})`);
    } catch (err: any) {
      setError(err.message || 'Recovery failed.');
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-12 sm:px-6">
      {/* Citizen Public Case Status Tracker (SMS Reference ID + Last 4 Digits of Phone) */}
      <div className="rounded-xl border border-emerald-200 bg-white p-6 shadow-sm">
        <span className="inline-block rounded-full bg-emerald-50 px-3 py-0.5 text-[11px] font-bold text-emerald-800">
          Citizen Live Case Tracker (No Login Needed)
        </span>
        <h1 className="mt-2 text-xl font-bold text-slate-900">Check Your Case Status</h1>
        <p className="mt-1 text-xs text-slate-600">
          Enter the <strong>Case ID</strong> sent to you by SMS after your call and the{' '}
          <strong>last 4 digits of your phone number</strong> to see live status and assigned lawyer details safely.
        </p>

        <form onSubmit={handleStatusLookup} className="mt-4 grid gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Case Reference ID</label>
            <input
              type="text"
              required
              placeholder="JL-NG-2027-000001"
              value={statusRef}
              onChange={(e) => setStatusRef(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Last 4 Phone Digits</label>
            <input
              type="text"
              required
              maxLength={4}
              placeholder="6081"
              value={statusLast4}
              onChange={(e) => setStatusLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={statusLoading}
              className="w-full rounded-lg bg-emerald-700 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {statusLoading ? 'Checking...' : 'Check Status'}
            </button>
          </div>
        </form>

        {statusErr && <div className="mt-3 rounded bg-red-50 p-3 text-xs text-red-700">{statusErr}</div>}
        {statusData && (
          <div className="mt-4 space-y-1.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold">Reference: {statusData.referenceNumber}</span>
              <span className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-[11px] font-bold text-white">
                Status: {statusData.status}
              </span>
            </div>
            <div>
              <strong>Action Taken:</strong> {statusData.actionTaken}
            </div>
            {statusData.assignedLawyer && (
              <div>
                <strong>Assigned Verified Lawyer:</strong> {statusData.assignedLawyer.fullLegalName} (
                {statusData.assignedLawyer.tier} · {statusData.assignedLawyer.area})
              </div>
            )}
            {statusData.resolutionNotes && (
              <div>
                <strong>Officer Notes:</strong> {statusData.resolutionNotes}
              </div>
            )}
            <div className="pt-1 text-[11px] text-emerald-800">
              Need follow-up? Call our live helpline: <strong>{statusData.helplineNumber}</strong>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Secure Case Access Recovery</h2>
        <p className="mt-1 text-xs text-slate-600">
          Changed phone numbers or lost email access? A case reference alone{' '}
          <strong>cannot</strong> authenticate you. Provide both your Case Reference and your
          one-time Recovery Code to initiate human-verified channel re-linking.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Case Reference</label>
            <input
              type="text"
              required
              placeholder="JL-NG-2026-000001"
              value={caseReference}
              onChange={(e) => setCaseReference(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">One-Time Recovery Code</label>
            <input
              type="text"
              required
              value={recoveryCode}
              onChange={(e) => setRecoveryCode(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">New Channel</label>
              <select
                value={newChannel}
                onChange={(e) => setNewChannel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="PHONE">Telephone</option>
                <option value="EMAIL">Email</option>
                <option value="IN_APP">In-App Account</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">New Contact</label>
              <input
                type="text"
                required
                value={newContact}
                onChange={(e) => setNewContact(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {error && <div className="rounded bg-red-50 p-3 text-xs text-red-700">{error}</div>}
          {result && <div className="rounded bg-emerald-50 p-3 text-xs text-emerald-800">{result}</div>}

          <button
            type="submit"
            className="w-full rounded-lg bg-brand-700 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
          >
            Submit Verified Recovery Request
          </button>
        </form>
      </div>
    </div>
  );
}
