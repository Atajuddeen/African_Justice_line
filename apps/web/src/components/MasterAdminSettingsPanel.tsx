'use client';

import { useEffect, useState } from 'react';
import {
  KeyRound,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Save,
  ShieldCheck,
  Eye,
  EyeOff,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface ProviderField {
  key: string;
  label: string;
  type: 'text' | 'secret' | 'number' | 'boolean' | 'select';
  placeholder?: string;
  options?: string[];
}

interface ProviderItem {
  providerKey: string;
  displayName: string;
  description: string;
  status: string;
  lastCheckedAt: string | null;
  fields: ProviderField[];
  values: Record<string, any>;
  secretStatus: Record<string, { configured: boolean; maskedHint: string | null }>;
}

interface SettingItem {
  key: string;
  category: string;
  label: string;
  type: 'text' | 'number' | 'boolean';
  description: string;
  value: string | number | boolean;
}

export function MasterAdminSettingsPanel({
  mode = 'apis',
}: {
  mode?: 'apis' | 'settings';
}) {
  const [subTab, setSubTab] = useState<'apis' | 'settings'>(mode);
  const [providers, setProviders] = useState<ProviderItem[]>([]);
  const [providerDrafts, setProviderDrafts] = useState<Record<string, Record<string, any>>>({});
  const [revealedSecrets, setRevealedSecrets] = useState<Record<string, boolean>>({});
  const [settings, setSettings] = useState<SettingItem[]>([]);
  const [settingsDraft, setSettingsDraft] = useState<Record<string, string | number | boolean>>({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [testingKey, setTestingKey] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; message: string }>>({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setSubTab(mode);
  }, [mode]);

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [provList, sysList] = await Promise.all([
        apiFetch<ProviderItem[]>('/settings/providers'),
        apiFetch<SettingItem[]>('/settings/system'),
      ]);
      setProviders(provList);
      const pDrafts: Record<string, Record<string, any>> = {};
      for (const p of provList) {
        pDrafts[p.providerKey] = { ...p.values };
      }
      setProviderDrafts(pDrafts);

      setSettings(sysList);
      const sDraft: Record<string, string | number | boolean> = {};
      for (const s of sysList) {
        sDraft[s.key] = s.value;
      }
      setSettingsDraft(sDraft);
    } catch (err: any) {
      setError(
        err.message ||
          'Access restricted: Master Admin APIs & Platform Settings require Global Super Administrator or Technical Administrator privileges.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleSaveProvider(providerKey: string, override?: Record<string, any>) {
    setSavingKey(providerKey);
    setError('');
    setNotice('');
    try {
      const payload = override || providerDrafts[providerKey] || {};
      const updated = await apiFetch<ProviderItem>(`/settings/providers/${providerKey}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setProviders((prev) => prev.map((p) => (p.providerKey === providerKey ? updated : p)));
      setProviderDrafts((prev) => ({ ...prev, [providerKey]: { ...updated.values } }));
      setNotice(`${updated.displayName} saved securely (secrets encrypted with AES-256-GCM and applied immediately).`);
    } catch (err: any) {
      setError(err.message || 'Failed to save provider configuration.');
    } finally {
      setSavingKey(null);
    }
  }

  async function handleTestProvider(providerKey: string) {
    setTestingKey(providerKey);
    setError('');
    try {
      const res = await apiFetch<{ ok: boolean; message: string }>(
        `/settings/providers/${providerKey}/test`,
        { method: 'POST' },
      );
      setTestResults((prev) => ({ ...prev, [providerKey]: res }));
    } catch (err: any) {
      setTestResults((prev) => ({
        ...prev,
        [providerKey]: { ok: false, message: err.message || 'Connection test failed.' },
      }));
    } finally {
      setTestingKey(null);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingKey('__SYSTEM_SETTINGS__');
    setError('');
    setNotice('');
    try {
      const updated = await apiFetch<SettingItem[]>('/settings/system', {
        method: 'PATCH',
        body: JSON.stringify({ settings: settingsDraft }),
      });
      setSettings(updated);
      setNotice('All 24 platform settings saved to PostgreSQL and logged in the Audit Trail.');
    } catch (err: any) {
      setError(err.message || 'Failed to save platform settings.');
    } finally {
      setSavingKey(null);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
        Loading encrypted provider credentials and platform settings...
      </div>
    );
  }

  const categories = Array.from(new Set(settings.map((s) => s.category)));

  return (
    <div className="space-y-6">
      {/* Executive Header Card */}
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-r from-brand-900 to-brand-800 p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
              <ShieldCheck className="h-5 w-5 text-emerald-300" />
            </div>
            <div>
              <h2 className="text-lg font-bold">
                {subTab === 'apis'
                  ? 'External API Keys & Integrations'
                  : 'Global Platform Settings'}
              </h2>
              <p className="mt-0.5 max-w-2xl text-xs text-emerald-100/90">
                Enter and test Groq AI, Twilio Voice, S3 Storage, Translation/Speech, SMTP Email,
                and SMS Gateway credentials directly here. Secrets are encrypted with AES-256-GCM at
                rest, never displayed in plaintext, and take effect immediately without restarting.
              </p>
            </div>
          </div>

          <div className="flex rounded-xl bg-black/20 p-1">
            <button
              onClick={() => setSubTab('apis')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                subTab === 'apis' ? 'bg-white text-brand-900 shadow-sm' : 'text-emerald-100 hover:text-white'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              API Keys ({providers.length})
            </button>
            <button
              onClick={() => setSubTab('settings')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                subTab === 'settings' ? 'bg-white text-brand-900 shadow-sm' : 'text-emerald-100 hover:text-white'
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              Settings ({settings.length})
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          {notice}
        </div>
      )}

      {/* SUBTAB: EXTERNAL APIs */}
      {subTab === 'apis' && (
        <div className="grid gap-5 xl:grid-cols-2">
          {providers.map((prov) => {
            const draft = providerDrafts[prov.providerKey] || {};
            const testRes = testResults[prov.providerKey];

            return (
              <div
                key={prov.providerKey}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{prov.displayName}</h3>
                      <p className="mt-0.5 text-xs text-slate-500">{prov.description}</p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                        prov.status === 'CONFIGURED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : prov.status === 'TEST_MODE'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          prov.status === 'CONFIGURED'
                            ? 'bg-emerald-600'
                            : prov.status === 'TEST_MODE'
                              ? 'bg-sky-600'
                              : 'bg-amber-500'
                        }`}
                      />
                      {prov.status}
                    </span>
                  </div>

                  <div className="mt-4 space-y-3.5 text-xs">
                    {prov.fields.map((f) => {
                      const sec = prov.secretStatus?.[f.key];
                      const revealId = `${prov.providerKey}:${f.key}`;
                      const isRevealed = Boolean(revealedSecrets[revealId]);

                      return (
                        <div key={f.key}>
                          {f.type === 'boolean' ? (
                            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                              <span className="font-semibold text-slate-800">{f.label}</span>
                              <input
                                type="checkbox"
                                className="h-4 w-4 rounded accent-brand-700"
                                checked={Boolean(draft[f.key])}
                                onChange={(e) =>
                                  setProviderDrafts((prev) => ({
                                    ...prev,
                                    [prov.providerKey]: { ...draft, [f.key]: e.target.checked },
                                  }))
                                }
                              />
                            </label>
                          ) : f.type === 'select' ? (
                            <>
                              <label className="block font-semibold text-slate-700">{f.label}</label>
                              <select
                                value={draft[f.key] ?? ''}
                                onChange={(e) =>
                                  setProviderDrafts((prev) => ({
                                    ...prev,
                                    [prov.providerKey]: { ...draft, [f.key]: e.target.value },
                                  }))
                                }
                                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-brand-600 focus:outline-none"
                              >
                                {f.options?.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            </>
                          ) : (
                            <>
                              <div className="flex items-center justify-between gap-2">
                                <label className="font-semibold text-slate-700">{f.label}</label>
                                {f.type === 'secret' && sec?.configured && (
                                  <div className="flex items-center gap-2">
                                    <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                                      Saved: <code>{sec.maskedHint}</code>
                                    </span>
                                    <button
                                      type="button"
                                      title="Clear saved encrypted key"
                                      onClick={() =>
                                        handleSaveProvider(prov.providerKey, {
                                          ...draft,
                                          [f.key]: '__CLEAR__',
                                        })
                                      }
                                      className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-red-600 hover:underline"
                                    >
                                      <Trash2 className="h-3 w-3" /> Clear
                                    </button>
                                  </div>
                                )}
                              </div>
                              <div className="relative mt-1.5">
                                <input
                                  type={
                                    f.type === 'secret' && !isRevealed
                                      ? 'password'
                                      : f.type === 'number'
                                        ? 'number'
                                        : 'text'
                                  }
                                  step={f.type === 'number' ? 'any' : undefined}
                                  value={draft[f.key] ?? ''}
                                  placeholder={
                                    f.type === 'secret' && sec?.configured
                                      ? 'Leave blank to keep saved key, or paste a new key'
                                      : f.placeholder || ''
                                  }
                                  onChange={(e) =>
                                    setProviderDrafts((prev) => ({
                                      ...prev,
                                      [prov.providerKey]: { ...draft, [f.key]: e.target.value },
                                    }))
                                  }
                                  className="w-full rounded-xl border border-slate-300 px-3 py-2 pr-9 text-xs focus:border-brand-600 focus:outline-none"
                                />
                                {f.type === 'secret' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRevealedSecrets((prev) => ({
                                        ...prev,
                                        [revealId]: !prev[revealId],
                                      }))
                                    }
                                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700"
                                    aria-label="Toggle visibility"
                                  >
                                    {isRevealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                  </button>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {testRes && (
                    <div
                      className={`mt-4 rounded-xl p-3 text-xs ${
                        testRes.ok
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-900'
                          : 'border border-amber-200 bg-amber-50 text-amber-900'
                      }`}
                    >
                      <strong>Connection Test:</strong> {testRes.message}
                    </div>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    disabled={savingKey === prov.providerKey}
                    onClick={() => handleSaveProvider(prov.providerKey)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-800 disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {savingKey === prov.providerKey ? 'Encrypting & Saving...' : 'Save Configuration'}
                  </button>
                  <button
                    type="button"
                    disabled={testingKey === prov.providerKey}
                    onClick={() => handleTestProvider(prov.providerKey)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${testingKey === prov.providerKey ? 'animate-spin' : ''}`}
                    />
                    {testingKey === prov.providerKey ? 'Testing...' : 'Test Connection'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* SUBTAB: PLATFORM SETTINGS */}
      {subTab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="space-y-5">
          {categories.map((cat) => (
            <div key={cat} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">
                {cat}
              </h3>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {settings
                  .filter((s) => s.category === cat)
                  .map((item) => (
                    <div
                      key={item.key}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs"
                    >
                      {item.type === 'boolean' ? (
                        <label className="flex cursor-pointer items-start justify-between gap-3">
                          <div>
                            <div className="font-semibold text-slate-900">{item.label}</div>
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              {item.description}
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            className="mt-0.5 h-4 w-4 shrink-0 rounded accent-brand-700"
                            checked={Boolean(settingsDraft[item.key])}
                            onChange={(e) =>
                              setSettingsDraft((prev) => ({ ...prev, [item.key]: e.target.checked }))
                            }
                          />
                        </label>
                      ) : (
                        <>
                          <label className="block font-semibold text-slate-900">{item.label}</label>
                          <div className="mt-0.5 text-[11px] text-slate-500">{item.description}</div>
                          <input
                            type={item.type === 'number' ? 'number' : 'text'}
                            value={String(settingsDraft[item.key] ?? '')}
                            onChange={(e) =>
                              setSettingsDraft((prev) => ({
                                ...prev,
                                [item.key]:
                                  item.type === 'number' ? Number(e.target.value) : e.target.value,
                              }))
                            }
                            className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-brand-600 focus:outline-none"
                          />
                        </>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          ))}

          <div className="sticky bottom-4 flex justify-end">
            <button
              type="submit"
              disabled={savingKey === '__SYSTEM_SETTINGS__'}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-6 py-3 text-sm font-semibold text-white shadow-lg hover:bg-brand-800 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {savingKey === '__SYSTEM_SETTINGS__'
                ? 'Saving All Settings...'
                : 'Save All Platform Settings'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
