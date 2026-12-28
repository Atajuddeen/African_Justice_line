import Link from 'next/link';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-slate-900 text-slate-300">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-4">
        <div>
          <h3 className="text-sm font-bold text-white">JusticeLine Africa</h3>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Legal information, rights awareness, verified legal research, and qualified lawyer
            referrals across Nigeria and Africa.
          </p>
          <p className="mt-3 rounded border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-200">
            Legal Disclaimer: JusticeLine Africa AI and informational tools are not a licensed
            lawyer and do not replace formal legal representation. Not an emergency dispatch service.
          </p>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Citizens &amp; Rights
          </h4>
          <ul className="mt-2.5 space-y-1.5 text-xs">
            <li><Link href="/rights" className="hover:text-white">Know Your Rights &amp; Agency Powers</Link></li>
            <li><Link href="/lawyers" className="hover:text-white">Find a Verified Lawyer</Link></li>
            <li><Link href="/case-recovery" className="hover:text-white">Recover Case Access</Link></li>
            <li><Link href="/register" className="hover:text-white">Open a Citizen Case</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Professionals &amp; Research
          </h4>
          <ul className="mt-2.5 space-y-1.5 text-xs">
            <li><Link href="/legal-research" className="hover:text-white">Legal Research Workbench</Link></li>
            <li><Link href="/register?role=LAWYER" className="hover:text-white">Join as a Lawyer</Link></li>
            <li><Link href="/countries" className="hover:text-white">Countries &amp; Jurisdictions</Link></li>
            <li><Link href="/dashboard" className="hover:text-white">Administration &amp; Operations</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Governance &amp; Policies
          </h4>
          <ul className="mt-2.5 space-y-1.5 text-xs">
            <li><Link href="/about#how-it-works" className="hover:text-white">How It Works</Link></li>
            <li><Link href="/about#legal-aid" className="hover:text-white">Legal Aid &amp; Volunteering</Link></li>
            <li><Link href="/about#privacy" className="hover:text-white">Privacy Policy &amp; Data Handling</Link></li>
            <li><Link href="/about#terms" className="hover:text-white">Terms of Service &amp; Disclaimer</Link></li>
            <li><Link href="/about#contact" className="hover:text-white">Contact &amp; Support</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-800 py-4 text-center text-xs text-slate-500">
        JusticeLine Africa — Local Development Build. Verify all legal provisions against official gazetted sources.
      </div>
    </footer>
  );
}
