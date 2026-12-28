'use client';

import { useState } from 'react';
import { apiFetch } from '@/lib/api';

export default function CaseRecoveryPage() {
  const [caseReference, setCaseReference] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newChannel, setNewChannel] = useState('PHONE');
  const [newContact, setNewContact] = useState('');
  const [result, setResult] = useState<string>('');
  const [error, setError] = useState<string>('');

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
    <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Secure Case Access Recovery</h1>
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
