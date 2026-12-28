export default function AboutAndPoliciesPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-12 sm:px-6">
      <section id="about">
        <h1 className="text-3xl font-bold text-slate-900">About JusticeLine Africa</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          JusticeLine Africa is a legal assistance, legal information, legal research,
          rights-awareness, and verified lawyer referral platform built first for Nigeria and
          architected for controlled expansion across Africa.
        </p>
      </section>

      <section id="how-it-works" className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900">How It Works</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-600">
          <li>Select your language, country, and local jurisdiction.</li>
          <li>Search verified legal sources or consult the grounded AI legal information assistant.</li>
          <li>Open a protected case with encrypted evidence storage and a unique case reference.</li>
          <li>Request human safeguarding support or consent-based matching to a verified lawyer.</li>
        </ol>
      </section>

      <section id="legal-aid" className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900">Legal Aid &amp; Volunteering</h2>
        <p className="mt-2 text-sm text-slate-600">
          Qualified lawyers, law students, and international legal specialists can apply to join as
          pro bono volunteers, legal aid practitioners, or researchers. Private paid services are
          never described as free, and sponsored legal aid is never promised without confirmed
          eligibility and funding.
        </p>
      </section>

      <section id="privacy" className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900">Privacy Policy &amp; Data Handling</h2>
        <p className="mt-2 text-sm text-slate-600">
          Public legal sources are strictly separated from private client identities and case
          evidence. Uploaded evidence is encrypted at rest (AES-256-GCM) and accessed only through
          short-lived signed links. Personal data sent to external AI providers is minimised. Calls
          are never recorded by default.
        </p>
      </section>

      <section id="terms" className="rounded-xl border border-amber-200 bg-amber-50 p-6">
        <h2 className="text-lg font-bold text-amber-950">Terms of Service &amp; Legal Disclaimer</h2>
        <p className="mt-2 text-sm text-amber-900">
          JusticeLine Africa is not a law firm and its AI assistant is not a licensed lawyer.
          Information provided does not constitute formal legal representation. A lawyer referral is
          not an accepted engagement until the verified lawyer formally accepts after a conflict
          check. Telephone features are not emergency response services.
        </p>
      </section>

      <section id="contact" className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900">FAQ &amp; Contact</h2>
        <p className="mt-2 text-sm text-slate-600">
          For human support, safeguarding escalations, or local administrative coordination, sign in
          to your JusticeLine Africa workspace and open a protected support ticket.
        </p>
      </section>
    </div>
  );
}
