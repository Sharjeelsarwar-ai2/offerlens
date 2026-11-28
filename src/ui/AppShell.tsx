import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  FileText,
  GitCompareArrows,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  ScanSearch,
  X,
} from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { listAnalyses, type SavedAnalysis } from '../db/analyses';
import { SAMPLE_LETTERS } from '../data/samples';
import { isFirebaseConfigured } from '../ai/engine';
import { isSupabaseConfigured } from '../db/client';
import { probeNanoAvailability, type NanoAvailability } from '../ai/router';
import AgentRail from './AgentRail';
import ThemeToggle from './ThemeToggle';

/**
 * The app shell — OfferLens's own three-column structure, inspired
 * by the research agent's layout (sidebar + workspace + agent rail,
 * everything visible) but built for OfferLens's flow: letter in →
 * agents at work → verified results. NOT a copy of the research
 * agent: no top-bar depth/style controls, no run-demo button, the
 * rail is OfferLens's agent trail, and the sidebar lists analyses,
 * not research reports.
 *
 * Desktop (lg+): fixed-height shell, each column scrolls on its own.
 * Mobile: the sidebar becomes a hamburger drawer, the rail stacks
 * below the workspace, and the top bar keeps the toggle reachable.
 */

const NAV = [
  { to: '/', label: 'Analyse', end: true, Icon: ScanSearch },
  { to: '/compare', label: 'Compare', Icon: GitCompareArrows },
  { to: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/history', label: 'History', Icon: History },
];

const NANO_LABEL: Record<NanoAvailability, string> = {
  available: 'Available',
  downloadable: 'Downloadable',
  downloading: 'Downloading',
  unavailable: 'Not available on this browser',
  unknown: 'Could not be checked',
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function recentTitle(row: SavedAnalysis): string {
  const parts = [row.company, row.role_title].filter(Boolean);
  return parts.length > 0 ? parts.join(' — ') : 'Untitled analysis';
}

function SidebarContent({
  recent,
  onNavigate,
  showClose,
  onClose,
}: {
  recent: SavedAnalysis[] | null;
  onNavigate: () => void;
  showClose?: boolean;
  onClose?: () => void;
}) {
  const { user, signOut } = useAuth();

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex items-center gap-2 px-4 pt-5">
        <Link to="/" onClick={onNavigate} className="flex min-w-0 items-center gap-2 text-lg font-semibold tracking-tight">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-teal text-ink-deep">
            <ScanSearch size={18} aria-hidden="true" />
          </span>
          <span className="font-display truncate">OfferLens</span>
        </Link>
        {showClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-ink-soft hover:text-ink"
          >
            <X size={17} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="px-4 pt-4">
        <Link
          to="/?new=1"
          onClick={onNavigate}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white hover:bg-accent-ink"
        >
          <Plus size={16} aria-hidden="true" />
          New analysis
        </Link>
      </div>

      <nav className="mt-5 px-3" aria-label="Main">
        {NAV.map(({ to, label, end, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `mt-0.5 flex items-center gap-2.5 rounded-md px-3 py-2 text-sm ${
                isActive ? 'bg-teal font-medium text-ink-deep' : 'text-ink-soft hover:bg-line/60 hover:text-ink'
              }`
            }
          >
            <Icon size={16} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-6 px-4">
        <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
          Recent analyses
        </p>
        {user ? (
          recent === null ? (
            <p className="mt-2 text-sm text-muted">Loading…</p>
          ) : recent.length === 0 ? (
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Nothing saved yet — run an analysis and save it to see it here.
            </p>
          ) : (
            <ul className="mt-2 space-y-1">
              {recent.map((row) => (
                <li key={row.id}>
                  <Link
                    to={`/history/${row.id}`}
                    onClick={onNavigate}
                    className="block rounded-md px-2 py-1.5 hover:bg-line/60"
                    title={recentTitle(row)}
                  >
                    <p className="truncate text-sm font-medium">{recentTitle(row)}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {formatDate(row.created_at)} ·{' '}
                      {row.flags.length === 0
                        ? 'No flags'
                        : `${row.flags.length} flag${row.flags.length === 1 ? '' : 's'}`}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )
        ) : (
          <ul className="mt-2 space-y-1">
            {SAMPLE_LETTERS.map((sample) => (
              <li key={sample.id}>
                <Link
                  to={`/?sample=${sample.id}`}
                  onClick={onNavigate}
                  className="flex items-start gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-line/60"
                >
                  <FileText size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{sample.label}</span>
                    <span className="block text-xs text-muted">Try one — loads into the Analyse box</span>
                  </span>
                </Link>
              </li>
            ))}
            <li>
              <p className="px-2 pt-1 text-xs leading-relaxed text-muted">
                Sign in to save analyses — your recent ones list here.
              </p>
            </li>
          </ul>
        )}
      </div>

      <div className="mt-auto border-t border-line px-4 py-4">
        {user ? (
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal text-sm font-semibold text-ink-deep"
              aria-hidden="true"
            >
              {(user.email ?? '?').slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm" title={user.email ?? ''}>
              {user.email}
            </span>
            <button
              type="button"
              onClick={() => void signOut()}
              aria-label="Log out"
              title="Log out"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-ink-soft hover:text-ink"
            >
              <LogOut size={15} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              onClick={onNavigate}
              className="flex-1 rounded-md border border-line bg-surface px-3 py-2 text-center text-sm hover:border-accent-text"
            >
              Log in
            </Link>
            <Link
              to="/signup"
              onClick={onNavigate}
              className="flex-1 rounded-md bg-accent px-3 py-2 text-center text-sm font-medium text-white hover:bg-accent-ink"
            >
              Sign up
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

function breadcrumbFor(pathname: string): string {
  if (pathname === '/') return 'Analyse › New analysis';
  if (pathname === '/compare') return 'Compare › Two offers';
  if (pathname === '/dashboard') return 'Dashboard';
  if (pathname === '/history') return 'History';
  if (pathname.startsWith('/history/')) return 'History › Analysis';
  if (pathname === '/login') return 'Log in';
  if (pathname === '/signup') return 'Sign up';
  if (pathname === '/forgot-password') return 'Forgot password';
  if (pathname === '/reset-password') return 'Reset password';
  return 'OfferLens';
}

export default function AppShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [recent, setRecent] = useState<SavedAnalysis[] | null>(null);
  const [nano, setNano] = useState<NanoAvailability | null>(null);

  // The sidebar's recent list, refreshed whenever the signed-in user
  // changes. (A save on the Analyse page shows here after you
  // navigate — the list is not live-refreshed on save.)
  useEffect(() => {
    if (!user) {
      setRecent(null);
      return;
    }
    let cancelled = false;
    listAnalyses(7)
      .then((rows) => {
        if (!cancelled) setRecent(rows);
      })
      .catch(() => {
        if (!cancelled) setRecent([]);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  // The honest status line: probe on-device AI once. The cloud and
  // data parts are config facts, not claims about a live connection.
  useEffect(() => {
    let cancelled = false;
    probeNanoAvailability()
      .then((a) => {
        if (!cancelled) setNano(a);
      })
      .catch(() => {
        if (!cancelled) setNano('unknown');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const closeDrawer = () => setDrawerOpen(false);

  return (
    <div className="min-h-screen bg-bg text-ink lg:grid lg:h-screen lg:grid-cols-[264px_minmax(0,1fr)_304px] lg:overflow-hidden">
      {/* Left sidebar — desktop. */}
      <aside className="hidden border-r border-line bg-surface lg:flex lg:h-screen lg:flex-col lg:overflow-y-auto">
        <SidebarContent recent={recent} onNavigate={() => {}} />
      </aside>

      {/* Left sidebar — mobile drawer. */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            aria-label="Close menu"
            onClick={closeDrawer}
            className="absolute inset-0 bg-ink-deep/60"
          />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col overflow-y-auto border-r border-line bg-surface">
            <SidebarContent recent={recent} onNavigate={closeDrawer} showClose onClose={closeDrawer} />
          </aside>
        </div>
      )}

      {/* Center workspace. */}
      <div className="flex min-w-0 flex-col lg:h-screen lg:overflow-y-auto">
        <div className="sticky top-0 z-20 border-b border-line bg-bg/95 backdrop-blur">
          <div className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-ink-soft hover:text-ink lg:hidden"
            >
              <Menu size={17} aria-hidden="true" />
            </button>
            <Link to="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight lg:hidden">
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-teal text-ink-deep">
                <ScanSearch size={18} aria-hidden="true" />
              </span>
              <span className="font-display">OfferLens</span>
            </Link>
            <p className="hidden min-w-0 flex-1 truncate text-sm text-muted lg:block">
              {breadcrumbFor(location.pathname)}
            </p>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <ThemeToggle />
            </div>
          </div>
        </div>

        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>

        <footer className="mx-auto w-full max-w-3xl px-4 pb-3 sm:px-6 lg:px-8">
          <p className="text-xs leading-relaxed text-muted">
            OfferLens explains letters; it is not legal advice. Built for #BuildHybridAI 2026 — Web /
            Chrome track.
          </p>
        </footer>

        <div className="z-10 border-t border-line bg-bg/95 backdrop-blur lg:sticky lg:bottom-0">
          <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-x-2 gap-y-0.5 px-4 py-2 font-mono text-[11px] text-muted sm:px-6 lg:px-8">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-teal" aria-hidden="true" />
              On-device AI: {nano === null ? 'Checking…' : NANO_LABEL[nano]}
            </span>
            <span aria-hidden="true">·</span>
            <span>Cloud: {isFirebaseConfigured() ? 'Firebase AI Logic' : 'not connected'}</span>
            <span aria-hidden="true">·</span>
            <span>Data: {isSupabaseConfigured() ? 'Supabase' : 'not connected'}</span>
          </div>
        </div>
      </div>

      {/* Right rail — agents, always visible. Stacks below the
          workspace on mobile. */}
      <aside className="border-t border-line px-4 py-6 lg:h-screen lg:overflow-y-auto lg:border-t-0 lg:border-l lg:px-5">
        <AgentRail />
      </aside>
    </div>
  );
}
