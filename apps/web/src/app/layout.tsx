import type { Metadata } from 'next';
import './globals.css';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { PwaRegister } from '@/components/PwaRegister';

export const metadata: Metadata = {
  title: 'JusticeLine Africa — AI Access to Justice, Child Protection & Legal Assistance',
  description:
    'AI-powered access to justice, child protection, verified statutory legal information, offline phone & USSD helpline, and verified lawyer referrals across Nigeria and Africa.',
  manifest: '/manifest.json',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-slate-50 text-slate-900 antialiased">
        <PwaRegister />
        <Navbar />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
