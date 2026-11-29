import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  FileText,
  GitCompareArrows,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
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
 * The app shell — OfferLens's own layout. It is RELATED to the
 * research agent's app-shell idea (sidebar + workspace + agent
 * rail, everything visible) but it is NOT the same layout:
 *
 * - Proportions differ: a narrower sidebar (240px, not 264px) and
 *   a wider agent rail (320px, not 304px), with a wider workspace.
 * - The sidebar FOLDS: one click collapses it to a compact,
 *   rounded, dark-ink icon strip (64px) that floats in its column
 *   — the fold mechanism the research agent has, in OfferLens's
 *   own dark styling, not the research agent's white strip.
 * - Deep teal is the primary action colour (buttons, active nav,
 *   brand mark); amber is secondary only (risk flags, highlights).
 *   The research agent is bright green.
 * - Auth lives in the TOP BAR (right side, next to the theme
 *   toggle), not at the sidebar bottom. The sidebar bottom holds
 *   the collapse control and, when signed in, the user card.
 * - The right rail is OfferLens's agent trail (dark console), and
 *   the workspace is a letter workspace, not a research feed.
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

const FOLD_KEY = 'offerlens-sidebar-folded';
const RAIL_FOLD_KEY = 'offerlens-rail-folded';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function recentTitle(row: SavedAnalysis): string {
  const parts = [row.company, row.role_title].filter(Boolean);
  return parts.length > 0 ? parts.join(' — ') : 'Untitled analysis';
}

function UserCard() {
  const { user, signOut } = useAuth();
  if (!user) return null;
  return (
    <div className="flex items-center gap-2.5">
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-action text-sm font-semibold text-white"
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
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink-soft hover:text-ink"
      >
        <LogOut size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

function SidebarContent({
  recent,
  onNavigate,
  showClose,
  onClose,
  showAuth,
  onCollapse,
}: {
  recent: SavedAnalysis[] | null;
  onNavigate: () => void;
  showClose?: boolean;
  onClose?: () => void;
  /** Log in / Sign up at the bottom — only in the mobile drawer. On
      desktop they live in the top bar instead. */
  showAuth?: boolean;
  /** Collapse to the icon strip — desktop sidebar only. */
  onCollapse?: () => void;
}) {
  const { user } = useAuth();

  return (
    <div className="flex min-h-full flex-col">
      <div className="px-4 pt-5">
        <div className="flex items-center gap-2">
          <Link to="/" onClick={onNavigate} className="flex min-w-0 items-center gap-2 text-lg font-semibold tracking-tight">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-action text-white">
              <ScanSearch size={18} aria-hidden="true" />
            </span>
            <span className="font-display truncate">OfferLens</span>
          </Link>
          {showClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close menu"
              className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink-soft hover:text-ink"
            >
              <X size={17} aria-hidden="true" />
            </button>
          )}
        </div>
        <p className="mt-1 pl-10 text-xs text-muted">AI-Powered HR Intelligence</p>
      </div>

      <div className="px-4 pt-4">
        <Link
          to="/?new=1"
          onClick={onNavigate}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-action px-4 py-2.5 text-sm font-medium text-white hover:bg-action-hover"
        >
          <Plus size={16} aria-hidden="true" />
          New Analysis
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
              `mt-0.5 flex items-center gap-2.5 rounded-full px-3 py-2 text-sm ${
                isActive ? 'bg-teal/15 font-medium text-accent-text' : 'text-ink-soft hover:bg-line/60 hover:text-ink'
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
                    className="block rounded-full px-2 py-1.5 hover:bg-line/60"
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
                  className="flex items-start gap-2 rounded-full px-2 py-1.5 text-sm hover:bg-line/60"
                >
                  <FileText size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{sample.label}</span>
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
        {onCollapse ? (
          <div className="space-y-2">
            <UserCard />
            <button
              type="button"
              onClick={onCollapse}
              className="flex w-full items-center gap-2 rounded-full px-3 py-2 text-sm text-ink-soft hover:bg-line/60 hover:text-ink"
            >
              <PanelLeftClose size={16} aria-hidden="true" />
              Collapse sidebar
            </button>
          </div>
        ) : showAuth && !user ? (
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              onClick={onNavigate}
              className="flex-1 rounded-full border border-line bg-surface px-3 py-2 text-center text-sm hover:border-accent-text"
            >
              Log in
            </Link>
            <Link
              to="/signup"
              onClick={onNavigate}
              className="flex-1 rounded-full bg-action px-3 py-2 text-center text-sm font-medium text-white hover:bg-action-hover"
            >
              Sign up
            </Link>
          </div>
        ) : (
          <UserCard />
        )}
      </div>
    </div>
  );
}

/** The folded sidebar: a compact, rounded, dark-ink vertical strip — icons only. */
function FoldedStrip({ onExpand }: { onExpand: () => void }) {
  const { user } = useAuth();
  const location = useLocation();
  return (
    <div className="m-2 flex h-[calc(100vh-1rem)] flex-col items-center rounded-2xl bg-ink-deep py-3 ring-1 ring-white/10">
      <Link
        to="/"
        aria-label="OfferLens — home"
        title="OfferLens"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-action text-white"
      >
        <ScanSearch size={18} aria-hidden="true" />
      </Link>
      <Link
        to="/?new=1"
        aria-label="New analysis"
        title="New analysis"
        className="mt-3 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-action text-white hover:bg-action-hover"
      >
        <Plus size={17} aria-hidden="true" />
      </Link>
      <nav className="mt-4 flex flex-col items-center gap-1" aria-label="Main">
        {NAV.map(({ to, label, end, Icon }) => {
          const active = end ? location.pathname === to : location.pathname.startsWith(to);
          return (
            <Link
              key={to}
              to={to}
              aria-label={label}
              title={label}
              aria-current={active ? 'page' : undefined}
              className={`flex h-9 w-9 items-center justify-center rounded-full ${
                active ? 'bg-action text-white' : 'text-fog hover:bg-white/10 hover:text-on-dark'
              }`}
            >
              <Icon size={17} aria-hidden="true" />
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto flex flex-col items-center gap-2">
        {user && (
          <span
            className="flex h-9 w-9 items-center justify-center rounded-full bg-action text-sm font-semibold text-white"
            title={user.email ?? ''}
            aria-label={user.email ?? 'Signed in'}
          >
            {(user.email ?? '?').slice(0, 1).toUpperCase()}
          </span>
        )}
        <button
          type="button"
          onClick={onExpand}
          aria-label="Expand sidebar"
          title="Expand sidebar"
          className="flex h-9 w-9 items-center justify-center rounded-full text-fog hover:bg-white/10 hover:text-on-dark"
        >
          <PanelLeftOpen size={17} aria-hidden="true" />
        </button>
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
  // Auth pages are their own moment: no agent rail, no top-bar
  // auth buttons, no breadcrumb — the page H1 carries it.
  const isAuthRoute = ['/login', '/signup', '/forgot-password', '/reset-password'].includes(location.pathname);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [recent, setRecent] = useState<SavedAnalysis[] | null>(null);
  const [nano, setNano] = useState<NanoAvailability | null>(null);
  const [folded, setFolded] = useState<boolean>(() => {
    try {
      return localStorage.getItem(FOLD_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [railFolded, setRailFolded] = useState<boolean>(() => {
    try {
      return localStorage.getItem(RAIL_FOLD_KEY) === '1';
    } catch {
      return false;
    }
  });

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

  const setFoldedPersist = (next: boolean) => {
    setFolded(next);
    try {
      localStorage.setItem(FOLD_KEY, next ? '1' : '0');
    } catch {
      // Persistence is a nicety, not a requirement.
    }
  };

  const setRailFoldedPersist = (next: boolean) => {
    setRailFolded(next);
    try {
      localStorage.setItem(RAIL_FOLD_KEY, next ? '1' : '0');
    } catch {
      // Persistence is a nicety, not a requirement.
    }
  };

  const closeDrawer = () => setDrawerOpen(false);

  return (
    <div
      className={`min-h-screen bg-bg text-ink transition-[grid-template-columns] duration-300 ease-in-out motion-reduce:transition-none lg:grid lg:h-screen ${
        isAuthRoute
          ? 'lg:grid-cols-[auto_minmax(0,1fr)]'
          : railFolded
            ? 'lg:grid-cols-[auto_minmax(0,1fr)_80px]'
            : 'lg:grid-cols-[auto_minmax(0,1fr)_320px]'
      } lg:overflow-hidden`}
    >
      {/* Left sidebar — desktop. ONE aside: its width animates
          240px ↔ 64px (300ms, ease-in-out) and the two contents
          cross-fade inside it, so the fold glides instead of
          snapping. The `auto` grid track follows the aside's
          width, so the workspace and the agent rail glide with
          it. Background and border fade with the width. Reduced
          motion: no animation at all (motion-reduce). */}
      <aside
        aria-label={folded ? 'Sidebar, collapsed' : 'Sidebar'}
        className="no-print relative hidden border-r border-line bg-surface transition-[width,background-color,border-color] duration-300 ease-in-out motion-reduce:transition-none lg:block lg:h-screen lg:overflow-hidden"
        style={{
          width: folded ? 64 : 240,
          backgroundColor: folded ? 'transparent' : undefined,
          borderColor: folded ? 'transparent' : undefined,
        }}
      >
        <div
          aria-hidden={folded || undefined}
          inert={folded}
          className={`absolute inset-0 h-full overflow-y-auto transition-opacity duration-200 ease-in-out motion-reduce:transition-none ${
            folded ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
        >
          <SidebarContent recent={recent} onNavigate={() => {}} onCollapse={() => setFoldedPersist(true)} />
        </div>
        <div
          aria-hidden={!folded || undefined}
          inert={!folded}
          className={`absolute inset-0 transition-opacity delay-100 duration-200 ease-in-out motion-reduce:transition-none motion-reduce:delay-0 ${
            folded ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <FoldedStrip onExpand={() => setFoldedPersist(false)} />
        </div>
      </aside>

      {/* Left sidebar — mobile drawer. */}
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            aria-label="Close menu"
            onClick={closeDrawer}
            className="absolute inset-0 bg-ink-deep/60"
          />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col overflow-y-auto border-r border-line bg-surface">
            <SidebarContent recent={recent} onNavigate={closeDrawer} showClose onClose={closeDrawer} showAuth />
          </aside>
        </div>
      )}

      {/* Center workspace — dotted paper background (see .app-workspace-bg). */}
      <div className="app-workspace-bg flex min-w-0 flex-col lg:h-screen lg:overflow-y-auto">
        <div className="no-print sticky top-0 z-20 border-b border-line bg-bg/95 backdrop-blur">
          <div className="mx-auto flex w-full max-w-4xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink-soft hover:text-ink lg:hidden"
            >
              <Menu size={17} aria-hidden="true" />
            </button>
            <Link to="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight lg:hidden">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-action text-white">
                <ScanSearch size={18} aria-hidden="true" />
              </span>
              <span className="font-display">OfferLens</span>
            </Link>
            {!isAuthRoute && (
              <p className="hidden min-w-0 flex-1 truncate text-sm text-muted lg:block">
                {breadcrumbFor(location.pathname)}
              </p>
            )}
            <div className="ml-auto flex shrink-0 items-center gap-2">
              {!user && !isAuthRoute && (
                <span className="hidden items-center gap-2 lg:flex">
                  <Link
                    to="/login"
                    className="rounded-full border border-line bg-surface px-3 py-2 text-sm hover:border-accent-text"
                  >
                    Log in
                  </Link>
                  <Link
                    to="/signup"
                    className="rounded-full bg-action px-3 py-2 text-sm font-medium text-white hover:bg-action-hover"
                  >
                    Sign up
                  </Link>
                </span>
              )}
              <ThemeToggle />
            </div>
          </div>
        </div>

        <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-4 sm:px-6 lg:px-8">{children}</main>

        <footer className="no-print mx-auto w-full max-w-4xl px-4 pb-3 sm:px-6 lg:px-8">
          <p className="text-xs leading-relaxed text-muted">
            Built for #BuildHybridAI 2026 — Web / Chrome track.
            <span aria-hidden="true"> · </span>
            <Link to="/privacy" className="underline hover:text-ink-soft">
              Privacy
            </Link>
          </p>
        </footer>

        <div className="no-print border-t border-line bg-surface">
          <div className="mx-auto flex w-full max-w-4xl flex-nowrap items-center gap-x-2 overflow-hidden px-4 py-2 font-mono text-[11px] whitespace-nowrap text-muted sm:px-6 lg:px-8">
            <span className="flex shrink-0 items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-teal" aria-hidden="true" />
              On-device AI: {nano === null ? 'Checking…' : NANO_LABEL[nano]}
            </span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden sm:inline">Cloud: {isFirebaseConfigured() ? 'Firebase AI Logic' : 'not connected'}</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden sm:inline">Data: {isSupabaseConfigured() ? 'Supabase' : 'not connected'}</span>
          </div>
        </div>
      </div>

      {/* Right rail — agents, always visible on working pages.
          Auth pages hide it (step B): the sign-in form is the
          whole page. Stacks below the workspace on mobile.
          Plain solid ink-deep, no grain. Folded, it is a
          floating pill: inset from the edges, fully rounded,
          with a faint ring — not a full-height slab. */}
      {!isAuthRoute && (
        <aside
          className={`no-print border-t border-line bg-ink-deep px-4 py-6 lg:border-t-0 ${
            railFolded
              ? 'lg:mx-2 lg:my-2 lg:h-[calc(100vh-1rem)] lg:rounded-full lg:border-l-0 lg:px-2 lg:py-3 lg:overflow-y-hidden lg:shadow-xl lg:ring-1 lg:ring-white/10'
              : 'lg:h-screen lg:border-l lg:px-4 lg:overflow-y-auto'
          }`}
        >
          <AgentRail
            railFolded={railFolded}
            onFold={() => setRailFoldedPersist(true)}
            onExpand={() => setRailFoldedPersist(false)}
          />
        </aside>
      )}
    </div>
  );
}
