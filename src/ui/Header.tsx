import { Link, NavLink } from 'react-router-dom';
import { LogOut, ScanSearch } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';

const NAV = [
  { to: '/', label: 'Analyse', end: true },
  { to: '/compare', label: 'Compare' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/history', label: 'History' },
];

export default function Header() {
  const { user, signOut } = useAuth();

  return (
    <header className="sticky top-0 z-10 border-b border-line bg-paper/95 backdrop-blur">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link to="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight text-ink">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-teal text-white">
            <ScanSearch size={18} aria-hidden="true" />
          </span>
          OfferLens
        </Link>

        <nav className="flex flex-wrap items-center gap-1 text-sm" aria-label="Main">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `rounded-md px-3 py-2 ${isActive ? 'bg-ink text-paper' : 'text-ink-soft hover:bg-line/60'}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 text-sm">
          {user ? (
            <>
              <span className="hidden max-w-40 truncate text-muted sm:inline" title={user.email ?? ''}>
                {user.email}
              </span>
              <button
                type="button"
                onClick={() => void signOut()}
                className="flex items-center gap-1.5 rounded-md border border-line px-3 py-2 text-ink-soft hover:bg-line/60"
              >
                <LogOut size={15} aria-hidden="true" />
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="rounded-md px-3 py-2 text-ink-soft hover:bg-line/60">
                Log in
              </Link>
              <Link to="/signup" className="rounded-md bg-teal px-3 py-2 font-medium text-white hover:bg-teal-dark">
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
