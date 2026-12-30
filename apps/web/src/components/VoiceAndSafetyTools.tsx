'use client';

import { useEffect, useState } from 'react';
import { Mic, MicOff, Volume2, VolumeX, LogOut, Globe } from 'lucide-react';

export const UI_LANGUAGES = [
  { code: 'en', label: 'English', speechLang: 'en-NG' },
  { code: 'ha', label: 'Hausa', speechLang: 'ha-NG' },
  { code: 'yo', label: 'Yorùbá', speechLang: 'yo-NG' },
  { code: 'ig', label: 'Igbo', speechLang: 'ig-NG' },
  { code: 'fr', label: 'Français', speechLang: 'fr-FR' },
] as const;

export function getStoredLanguage(): string {
  if (typeof window === 'undefined') return 'en';
  return window.localStorage.getItem('justiceline_lang') || 'en';
}

export function LanguageSwitcher() {
  const [lang, setLang] = useState('en');

  useEffect(() => {
    setLang(getStoredLanguage());
  }, []);

  function handleChange(next: string) {
    setLang(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('justiceline_lang', next);
      window.dispatchEvent(new CustomEvent('justiceline:lang', { detail: next }));
    }
  }

  return (
    <label className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700">
      <Globe className="h-3.5 w-3.5 text-brand-700" />
      <select
        aria-label="Select preferred language"
        value={lang}
        onChange={(e) => handleChange(e.target.value)}
        className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none"
      >
        {UI_LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * Survivor-Safe Quick Exit button (also triggered by pressing ESC twice quickly).
 * Immediately replaces current tab with a neutral public site.
 */
export function QuickExitButton() {
  useEffect(() => {
    let lastEsc = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const now = Date.now();
        if (now - lastEsc < 700) {
          window.location.replace('https://www.google.com');
        }
        lastEsc = now;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <button
      type="button"
      onClick={() => window.location.replace('https://www.google.com')}
      title="Quickly leave this page for your safety (or press ESC twice)"
      className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-red-700"
    >
      <LogOut className="h-3.5 w-3.5" />
      Quick Exit
    </button>
  );
}

/**
 * Browser Web Speech API Microphone Input (works locally with zero paid APIs).
 */
export function VoiceMicButton({
  onTranscript,
  label = 'Speak',
}: {
  onTranscript: (text: string) => void;
  label?: string;
}) {
  const [listening, setListening] = useState(false);
  const [unsupported, setUnsupported] = useState(false);

  function toggle() {
    if (typeof window === 'undefined') return;
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setUnsupported(true);
      return;
    }

    if (listening) {
      setListening(false);
      return;
    }

    const rec = new SpeechRec();
    const currentLang = getStoredLanguage();
    const match = UI_LANGUAGES.find((l) => l.code === currentLang);
    rec.lang = match?.speechLang || 'en-NG';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (event: any) => {
      const spoken = event.results?.[0]?.[0]?.transcript;
      if (spoken) onTranscript(spoken);
    };
    rec.start();
  }

  return (
    <button
      type="button"
      onClick={toggle}
      title={
        unsupported
          ? 'Browser voice input not supported in this browser — type your question instead'
          : 'Tap to speak your question'
      }
      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
        listening
          ? 'border-red-500 bg-red-50 text-red-700 animate-pulse'
          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
      }`}
    >
      {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5 text-brand-700" />}
      {listening ? 'Listening...' : unsupported ? 'Voice N/A' : label}
    </button>
  );
}

/**
 * Browser Text-to-Speech Read-Aloud button for low-literacy & accessibility support.
 */
export function ReadAloudButton({ text, label = 'Listen' }: { text: string; label?: string }) {
  const [speaking, setSpeaking] = useState(false);

  function toggle() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const currentLang = getStoredLanguage();
    const match = UI_LANGUAGES.find((l) => l.code === currentLang);
    utter.lang = match?.speechLang || 'en-NG';
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
        speaking
          ? 'border-brand-700 bg-brand-50 text-brand-800'
          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
      }`}
    >
      {speaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5 text-brand-700" />}
      {speaking ? 'Stop Audio' : label}
    </button>
  );
}
