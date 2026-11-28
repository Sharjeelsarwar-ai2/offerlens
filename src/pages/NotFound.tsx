import { Link } from 'react-router-dom';

/** Fallback route — a quiet 404 that points back to the product. */
export default function NotFound() {
  return (
    <div className="py-10 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-3 text-ink-soft">That page does not exist in OfferLens.</p>
      <Link
        to="/"
        className="mt-5 inline-block rounded-full bg-action px-4 py-2.5 font-medium text-white hover:bg-action-hover"
      >
        Go to Analyse
      </Link>
    </div>
  );
}
