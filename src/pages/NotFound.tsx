import { Link } from 'react-router-dom';
import { SearchX } from 'lucide-react';

/**
 * Fallback route — a composed 404 in the Dashboard empty state's
 * language: icon circle, serif heading, copy, one primary button.
 */
export default function NotFound() {
  return (
    <div className="py-10 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent/10 text-accent-text ring-1 ring-accent/30">
        <SearchX size={22} aria-hidden="true" />
      </span>
      <h1 className="mt-4 font-display text-3xl font-bold tracking-tight">Page not found</h1>
      <p className="mx-auto mt-2 max-w-md leading-relaxed text-ink-soft">
        That page does not exist in OfferLens. Check the address, or start a new analysis.
      </p>
      <Link
        to="/"
        className="mt-5 inline-block rounded-full bg-action px-4 py-2.5 font-medium text-white hover:bg-action-hover"
      >
        Go to Analyse
      </Link>
    </div>
  );
}
