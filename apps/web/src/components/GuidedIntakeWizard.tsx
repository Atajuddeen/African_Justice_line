'use client';

import { useState } from 'react';
import {
  ShieldAlert,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Printer,
  HeartHandshake,
  Scale,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { VoiceMicButton, ReadAloudButton } from './VoiceAndSafetyTools';

export function GuidedIntakeWizard({
  countries,
  onCompleted,
}: {
  countries: any[];
  onCompleted?: () => void;
}) {
  const [step, setStep] = useState(1);
  const [topic, setTopic] = useState<
    'TRAFFIC_FRSC' | 'POLICE_DETENTION' | 'CHILD_PROTECTION' | 'RIGHTS_VIOLATION' | 'GENERAL'
  >('TRAFFIC_FRSC');
  const [inDanger, setInDanger] = useState(false);
  const [countryId, setCountryId] = useState(countries[0]?.id || '');
  const [location, setLocation] = useState('');
  const [summary, setSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  async function handleFinish() {
    setSubmitting(true);
    setError('');
    try {
      const targetCountry = countryId || countries[0]?.id;
      if (topic === 'CHILD_PROTECTION') {
        const res = await apiFetch('/child-protection/cases', {
          method: 'POST',
          body: JSON.stringify({
            countryId: targetCountry,
            jurisdictionLabel: location || undefined,
            triageLevel: inDanger ? 'IMMEDIATE_DANGER' : 'SERIOUS_SAFEGUARDING',
            reporterType: 'TRUSTED_ADULT',
            ageBracket: 'UNSPECIFIED',
            category: 'ABUSE_NEGLECT',
            summary,
            emergencyWarningAcknowledged: true,
          }),
        });
        setResult({ kind: 'CHILD_PROTECTION', ...res });
      } else {
        const res = await apiFetch('/cases', {
          method: 'POST',
          body: JSON.stringify({
            countryId: targetCountry,
            incidentLocation: location || undefined,
            caseType: topic,
            title: `${topic.replace(/_/g, ' ')} — Guided Intake`,
            summary,
            urgencyLevel: inDanger ? 'EMERGENCY' : topic === 'POLICE_DETENTION' ? 'HIGH' : 'STANDARD',
            isSeriousCase: inDanger || topic === 'POLICE_DETENTION',
          }),
        });
        setResult({ kind: 'GENERAL_CASE', ...res });
      }
      setStep(4);
      onCompleted?.();
    } catch (err: any) {
      setError(err.message || 'Could not submit intake.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Guided Step-by-Step Legal &amp; Protection Intake
          </h2>
          <p className="text-xs text-slate-500">
            Simple 3-step assistant designed for everyday citizens, guardians, and low-literacy users.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ReadAloudButton
            label="Read Instructions"
            text="Welcome to the JusticeLine Africa Guided Intake. Step 1: Choose what you need help with. Step 2: Tell us if anyone is in immediate danger. Step 3: Describe what happened using typing or the microphone."
          />
          <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-800">
            Step {step} of 4
          </span>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* STEP 1 */}
      {step === 1 && (
        <div className="mt-5 space-y-4">
          <div className="text-sm font-bold text-slate-800">1. What do you need help with today?</div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { key: 'TRAFFIC_FRSC', label: 'FRSC / Traffic Stop or Fine', icon: Scale },
              { key: 'POLICE_DETENTION', label: 'Police Arrest or Detention', icon: ShieldAlert },
              { key: 'CHILD_PROTECTION', label: 'Child Safety / Online Harm', icon: HeartHandshake },
              { key: 'RIGHTS_VIOLATION', label: 'Government Agency Rights Issue', icon: Scale },
              { key: 'GENERAL', label: 'Family, Tenancy, Work or Other', icon: Scale },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTopic(item.key as any)}
                className={`flex items-center gap-2.5 rounded-xl border p-4 text-left text-xs font-bold transition ${
                  topic === item.key
                    ? 'border-brand-700 bg-brand-50 text-brand-900 shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <item.icon className="h-4 w-4 shrink-0 text-brand-700" />
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-brand-800"
            >
              Continue <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2 */}
      {step === 2 && (
        <div className="mt-5 space-y-4">
          <div className="text-sm font-bold text-slate-800">
            2. Is anyone in immediate physical danger right now?
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setInDanger(false)}
              className={`rounded-xl border p-4 text-left text-xs font-bold ${
                !inDanger ? 'border-brand-700 bg-brand-50 text-brand-900' : 'border-slate-200'
              }`}
            >
              No — We are currently safe and need legal or protection guidance
            </button>
            <button
              type="button"
              onClick={() => setInDanger(true)}
              className={`rounded-xl border p-4 text-left text-xs font-bold ${
                inDanger ? 'border-red-600 bg-red-50 text-red-900' : 'border-slate-200'
              }`}
            >
              Yes — Urgent safety risk / detention / immediate danger
            </button>
          </div>

          {inDanger && (
            <div className="flex items-start gap-2.5 rounded-xl border-2 border-red-300 bg-red-50 p-4 text-xs text-red-950">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              <div>
                <strong>EMERGENCY WARNING:</strong> JusticeLine Africa is NOT an emergency dispatch
                service. Call <strong>112</strong> (Nigeria) or local emergency services immediately.
                Proceeding here will automatically flag your case for urgent human Safeguarding /
                Support escalation.
              </div>
            </div>
          )}

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-5 py-2.5 text-xs font-semibold text-white"
            >
              Continue <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3 */}
      {step === 3 && (
        <div className="mt-5 space-y-4 text-xs">
          <div className="text-sm font-bold text-slate-800">
            3. Tell us where and what happened (type or tap Speak)
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={countryId || countries[0]?.id || ''}
              onChange={(e) => setCountryId(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2"
            >
              {countries.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="State / City / Road / Location"
              className="rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="font-semibold text-slate-700">Describe what happened</label>
              <VoiceMicButton
                label="Speak Description"
                onTranscript={(spoken) => setSummary((prev) => (prev ? `${prev} ${spoken}` : spoken))}
              />
            </div>
            <textarea
              required
              rows={4}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Explain calmly what happened, dates, and what help you need..."
              className="w-full rounded-xl border border-slate-300 p-3"
            />
          </div>

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 font-semibold text-slate-700"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <button
              type="button"
              disabled={submitting || !summary.trim()}
              onClick={handleFinish}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-5 py-2.5 font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
            >
              {submitting ? 'Submitting Safely...' : 'Create Protected Record'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: CONFIRMATION + PRINTABLE SUMMARY */}
      {step === 4 && result && (
        <div className="mt-5 space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-xs text-emerald-950">
          <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            Protected Record Created Successfully
          </div>
          <div>
            <strong>Reference Number:</strong>{' '}
            <code className="rounded bg-white px-2 py-0.5 font-bold">
              {result.caseReference || result.safeguardingReference}
            </code>
          </div>
          {result.oneTimeRecoveryCode && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950">
              <strong>Save Your One-Time Recovery Code:</strong>{' '}
              <code className="font-bold">{result.oneTimeRecoveryCode}</code>
            </div>
          )}
          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 font-semibold text-white"
            >
              <Printer className="h-3.5 w-3.5" /> Print Case Summary
            </button>
            <button
              type="button"
              onClick={() => {
                setStep(1);
                setSummary('');
                setResult(null);
              }}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700"
            >
              Start Another Intake
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
