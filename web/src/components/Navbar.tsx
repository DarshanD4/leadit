import { LayoutGrid, LogOut, Sparkles, Target, User } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { OfferProfile } from '../lib/types';

interface NavbarProps {
  userEmail: string | null;
  displayName: string | null;
  offerProfile: OfferProfile | null;
  dailyCount: number;
  dailyLimit: number;
  onOpenOfferModal?: () => void;
  onLogout: () => void;
}

export function Navbar({
  userEmail,
  displayName,
  offerProfile,
  dailyCount,
  dailyLimit,
  onOpenOfferModal,
  onLogout,
}: NavbarProps) {
  const { pathname } = useLocation();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 px-3 py-2.5 sm:px-6 sm:py-3">
        {/* Brand */}
        <div className="flex items-center gap-3 sm:gap-4">
          <Link to="/" className="flex shrink-0 items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm sm:h-9 sm:w-9">
              <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                Leadit
              </span>
              <span className="hidden rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 lg:inline-block">
                Opportunity Intelligence
              </span>
            </div>
          </Link>

          {/* Desktop nav tabs */}
          <nav className="hidden items-center gap-1 rounded-xl bg-slate-100 p-1 md:flex">
            <Link
              to="/"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                pathname === '/'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Workspace
            </Link>
            <Link
              to="/profile"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                pathname === '/profile'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              Profile
            </Link>
          </nav>
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {onOpenOfferModal ? (
            <button
              type="button"
              onClick={onOpenOfferModal}
              className={`inline-flex max-w-[165px] items-center gap-1.5 truncate rounded-full border px-2.5 py-1.5 text-xs font-semibold transition sm:max-w-none sm:px-3.5 ${
                offerProfile
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                  : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
              }`}
            >
              <Target className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {offerProfile ? offerProfile.productName : 'Setup ICP'}
              </span>
            </button>
          ) : (
            <Link
              to="/profile"
              className={`inline-flex max-w-[155px] items-center gap-1.5 truncate rounded-full border px-2.5 py-1.5 text-xs font-semibold transition sm:max-w-none sm:px-3.5 ${
                offerProfile
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                  : 'border-amber-300 bg-amber-50 text-amber-800'
              }`}
            >
              <Target className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {offerProfile ? offerProfile.productName : 'Setup ICP'}
              </span>
            </Link>
          )}

          <span
            title="Daily free-tier lookups used today"
            className="hidden rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 lg:inline-block"
          >
            {dailyCount}/{dailyLimit} today
          </span>

          <Link
            to="/profile"
            className="hidden items-center gap-2 rounded-lg px-2 py-1 text-right transition hover:bg-slate-100 sm:flex"
          >
            <div className="max-w-[160px] truncate">
              <p className="truncate text-xs font-medium text-slate-800">
                {displayName || userEmail || 'Profile'}
              </p>
              {displayName && userEmail && (
                <p className="truncate text-[11px] text-slate-500">{userEmail}</p>
              )}
            </div>
          </Link>

          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            title="Sign out"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>

        {/* Mobile nav row (prevents horizontal overflow at 390px) */}
        <nav className="flex w-full items-center justify-between gap-2 border-t border-slate-100 pt-2 md:hidden">
          <div className="flex flex-1 items-center gap-1 rounded-xl bg-slate-100 p-1">
            <Link
              to="/"
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                pathname === '/'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Workspace
            </Link>
            <Link
              to="/profile"
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                pathname === '/profile'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              Profile
            </Link>
          </div>
          <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600">
            {dailyCount}/{dailyLimit}
          </span>
        </nav>
      </div>
    </header>
  );
}
