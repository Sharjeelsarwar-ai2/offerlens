import type { ReactNode } from 'react';
import Header from './Header';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-10">{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto max-w-3xl px-4 py-5 text-sm text-muted">
          <p>OfferLens explains letters; it is not legal advice.</p>
          <p className="mt-1">Built for #BuildHybridAI 2026 — Web / Chrome track.</p>
        </div>
      </footer>
    </div>
  );
}
