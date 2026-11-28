import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Header from './Header';

const FOOTER_NAV = [
  { to: '/', label: 'Analyse' },
  { to: '/compare', label: 'Compare' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/history', label: 'History' },
];

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-10">{children}</main>
      <footer className="bg-ink text-paper">
        <div className="mx-auto max-w-3xl px-4 py-6">
          <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-teal uppercase">
            OfferLens
          </p>
          <p className="mt-2 text-sm text-fog">OfferLens explains letters; it is not legal advice.</p>
          <p className="mt-1 text-sm text-fog">Built for #BuildHybridAI 2026 — Web / Chrome track.</p>
          <nav className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-white/10 pt-4 text-sm" aria-label="Footer">
            {FOOTER_NAV.map((item) => (
              <Link key={item.to} to={item.to} className="text-fog hover:text-paper">
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
