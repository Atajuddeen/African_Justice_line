import Link from 'next/link';
import { Scale } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-800 bg-slate-950 text-slate-300">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4">
        <div>
          <div className="flex items-center gap-2 text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700">
              <Scale className="h-4 w-4" />
            </span>
            <span className="text-sm font-extrabold">JusticeLine Africa</span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-400">
            AI-Powered Access to Justice, Child Protection and Legal Assistance Across Africa.
            Open-source (Apache-2.0), privacy-first, and accessible by phone, USSD, or web.
          </p>
          <p className="mt-2.5 text-xs font-bold text-emerald-400">
            Live Nigeria Helpline:{' '}
            <a href="tel:+2342013501097" className="underline hover:text-emerald-300">
              +234 201 350 1097
            </a>
          </p>
          <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] leading-relaxed text-amber-200">
            Legal &amp; Emergency Notice: JusticeLine AI is not a licensed lawyer and not an
            emergency dispatch service. In immediate danger, call 112 or local emergency services.
          </p>
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Citizens &amp; Survivors
          </h4>
          <ul className="mt-3 space-y-2 text-xs">
            <li><Link href="/rights" className="hover:text-white">Citizen Rights &amp; Agency Powers</Link></li>
            <li><Link href="/child-protection" className="hover:text-white">Child Protection &amp; Safe Referral</Link></li>
            <li><Link href="/learn" className="hover:text-white">Listen Aloud &amp; Zero-Data USSD</Link></li>
            <li><Link href="/case-recovery" className="hover:text-white">Recover Phone Case Access</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Directories &amp; Research
          </h4>
          <ul className="mt-3 space-y-2 text-xs">
            <li><Link href="/legal-research" className="hover:text-white">Verified Statutes &amp; Research</Link></li>
            <li><Link href="/lawyers" className="hover:text-white">Find a Verified Lawyer</Link></li>
            <li><Link href="/organisations" className="hover:text-white">Legal-Aid &amp; Child-Protection NGOs</Link></li>
            <li><Link href="/countries" className="hover:text-white">Countries &amp; Jurisdictions</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Transparency &amp; Governance
          </h4>
          <ul className="mt-3 space-y-2 text-xs">
            <li><Link href="/impact" className="hover:text-white">Public Impact Dashboard</Link></li>
            <li><Link href="/dashboard" className="hover:text-white">Role Workspaces &amp; Master Admin</Link></li>
            <li><Link href="/about#privacy" className="hover:text-white">Privacy &amp; Child Data Protection</Link></li>
            <li><Link href="/about#terms" className="hover:text-white">Terms &amp; Legal Disclaimer</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-800/80 py-4 text-center text-xs text-slate-500">
        JusticeLine Africa · Apache-2.0 Open-Source Digital Public Good · RUSHPOINT LOGISTICS LTD (RC 9722702)
      </div>
    </footer>
  );
}
