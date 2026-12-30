'use client';

import { useState } from 'react';
import Link from 'next/link';
import { HeartHandshake, ShieldAlert, Smartphone, Volume2, CheckCircle2 } from 'lucide-react';
import { API_BASE } from '@/lib/api';
import { ReadAloudButton } from '@/components/VoiceAndSafetyTools';

const AUDIO_MODULES = [
  {
    id: 'child-rape-support',
    badge: 'Urgent Survivor Care · Free Justice',
    title: 'If a Child Is Raped or Sexually Abused — Poverty Does Not Stop Justice',
    text: 'If a child has been raped or sexually assaulted, it is NEVER the child’s fault. First, get the child to a safe clinic or hospital within 72 hours for free emergency medical care and infection prevention. Do not wash away clothing evidence if safe. Even if the perpetrator is rich or powerful, you have the right to free pro bono legal aid and independent human Safeguarding Officer protection. Dial 112 in immediate danger, or call JusticeLine Africa in your own language — you do not need to read or write.',
  },
  {
    id: 'vulnerable-women-mental-health',
    badge: 'Vulnerable Adults & GBV Protection',
    title: 'Protecting Women with Mental Health Conditions & Vulnerable Community Members',
    text: 'Abusing or raping a woman with a mental health condition or disability is a grave criminal offence. Bystanders, neighbours, community leaders, and family members can report safely by calling JusticeLine Africa or dialing our USSD code on any basic phone. Our Safeguarding Officers flag power-imbalance cases for independent cross-territory oversight and free legal representation.',
  },
  {
    id: 'non-literate-voice-access',
    badge: 'No Reading or Writing Required',
    title: 'How to Get Help by Voice Call in Your Local Language (No Internet Needed)',
    text: 'You do not need a smartphone, internet, or the ability to read or write to get justice. Dial the JusticeLine regional number on any basic phone and press 1 for English, 2 for Hausa, 3 for Yoruba, 4 for Igbo, 9 for Child Protection, or 0 to speak directly to a human officer. Every call creates a protected case record automatically.',
  },
  {
    id: 'youth-digital-safety',
    badge: 'Ages 10–17 & Parents',
    title: 'Digital Safety & Stopping Online Blackmail or Exploitation',
    text: 'Never send private photos or personal location details to strangers online. If someone threatens or blackmails a child online, do not pay them and do not hide it out of shame. Tell a trusted adult or contact JusticeLine Child Protection safely for free human support.',
  },
];

export default function CommunityAudioLearnPage() {
  const [ussdPhone, setUssdPhone] = useState('+2348012345678');
  const [ussdText, setUssdText] = useState('');
  const [ussdScreen, setUssdScreen] = useState('Dial *384*123# to start zero-data USSD menu...');
  const [ussdInput, setUssdInput] = useState('');

  async function sendUssd(nextText: string) {
    try {
      const res = await fetch(`${API_BASE}/ussd/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: 'WEB_USSD_SIM',
          serviceCode: '*384*123#',
          phoneNumber: ussdPhone,
          text: nextText,
        }),
      });
      const txt = await res.text();
      setUssdScreen(txt);
      setUssdText(nextText);
      setUssdInput('');
    } catch {
      setUssdScreen('END Unable to reach local API.');
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex items-start gap-3 rounded-2xl border-2 border-red-300 bg-red-50 p-5 text-xs text-red-950">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
        <div>
          <strong>EMERGENCY MEDICAL &amp; SAFETY NOTICE:</strong> If a child or vulnerable person is
          in immediate danger, call <strong>112</strong> (Nigeria) or local emergency services right
          now. For sexual assault, seek hospital medical care within <strong>72 hours</strong>.
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-800">
            <Volume2 className="h-3.5 w-3.5" /> Audio-First · Offline-Ready Community Justice
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-slate-900">
            Listen &amp; Learn: Community Protection, Survivor Support &amp; USSD Access
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-600">
            Designed for local communities, parents, girls, youth, and non-literate citizens. Tap{' '}
            <strong>Listen</strong> on any card to hear it read aloud, or test the zero-data{' '}
            <code>*384*123#</code> basic-phone USSD helpline below.
          </p>
        </div>
        <Link
          href="/child-protection"
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-800"
        >
          <HeartHandshake className="h-4 w-4" /> Child Protection Desk
        </Link>
      </div>

      {/* Audio-First Cards */}
      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {AUDIO_MODULES.map((m) => (
          <div key={m.id} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                {m.badge}
              </span>
              <h2 className="mt-3 text-base font-bold text-slate-900">{m.title}</h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-700">{m.text}</p>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
              <ReadAloudButton text={`${m.title}. ${m.text}`} label="Listen Aloud" />
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" /> Works Offline (PWA)
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Live Zero-Data USSD (*384*123#) Feature-Phone Simulator */}
      <div className="mt-10 rounded-2xl border border-slate-200 bg-slate-900 p-6 text-white shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="text-base font-bold">
                Zero-Data Feature-Phone USSD Helpline Simulator (*384*123#)
              </h2>
              <p className="text-xs text-slate-300">
                Works on any ₦5,000 basic phone with ZERO internet data. Connects live to{' '}
                <code>POST /api/v1/ussd/webhook</code>.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => sendUssd('')}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
          >
            Dial *384*123#
          </button>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <pre className="min-h-[160px] whitespace-pre-wrap rounded-xl border border-slate-700 bg-black/60 p-4 font-mono text-xs text-emerald-300">
            {ussdScreen}
          </pre>
          <div className="space-y-3 text-xs">
            <input
              value={ussdPhone}
              onChange={(e) => setUssdPhone(e.target.value)}
              placeholder="Caller phone number (+234...)"
              className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-white"
            />
            <div className="flex gap-2">
              <input
                value={ussdInput}
                onChange={(e) => setUssdInput(e.target.value)}
                placeholder="Enter menu option (1, 2, 3, 4, or 5)"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-white"
              />
              <button
                type="button"
                disabled={!ussdInput.trim()}
                onClick={() =>
                  sendUssd(ussdText ? `${ussdText}*${ussdInput.trim()}` : ussdInput.trim())
                }
                className="rounded-xl bg-brand-600 px-4 py-2 font-bold text-white hover:bg-brand-500 disabled:opacity-50"
              >
                Send Reply
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              Try clicking <strong>Dial *384*123#</strong>, then send <strong>1</strong> → then{' '}
              <strong>2</strong> (Child Sexual Assault with Powerful Perpetrator) to see an instant
              zero-data safeguarding escalation &amp; Reference Number!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
