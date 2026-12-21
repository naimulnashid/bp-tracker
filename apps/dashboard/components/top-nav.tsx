'use client';

import {
  Activity,
  ChevronDown,
  Download,
  FileText,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Table,
  User,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ThemeToggle } from '@/components/onyx/ThemeToggle';
import { useAuth } from '@/lib/auth-context';
import { useData } from '@/lib/data-context';
import { parseDashboardPathname, patientPath, type DashboardSection } from '@/lib/routes';

const NAV: { section: DashboardSection | null; label: string; Icon: typeof LayoutDashboard }[] = [
  { section: null, label: 'Overview', Icon: LayoutDashboard },
  { section: 'analysis', label: 'Analysis', Icon: Activity },
  { section: 'measurements', label: 'Measurements', Icon: Table },
  { section: 'reports', label: 'Reports', Icon: FileText },
];

export function TopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const parsed = parseDashboardPathname(pathname);
  const { email, signOut } = useAuth();
  const {
    patients,
    selectedPatientId,
    selectedPatientSlug,
    selectPatient,
    measurements,
    exportJson,
    exportCsv,
    refresh,
  } = useData();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleSignOut = async () => {
    setMenuOpen(false);
    await signOut();
    router.push('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur print:hidden">
      <div className="mx-auto flex w-full max-w-(--content-max) flex-wrap items-center justify-between gap-x-4 gap-y-2 px-(--gutter-page) py-2.5">
        {/* Left: Brand + Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Link
            href="/"
            className="flex items-center gap-2 text-text hover:opacity-90"
            title="Back to BP Tracker home"
          >
            <span className="text-accent">
              <HeartPulse size={22} aria-hidden />
            </span>
            <span className="text-base font-semibold tracking-[-0.02em]">BP Tracker</span>
          </Link>

          <span className="hidden h-5 w-px bg-border sm:inline-block" aria-hidden />

          <nav className="flex items-center gap-1 overflow-x-auto" aria-label="Main navigation">
            {NAV.map(({ section, label, Icon }) => {
              const href = selectedPatientSlug
                ? patientPath(selectedPatientSlug, section)
                : '/dashboard';
              const active = parsed.isDashboard && parsed.section === section;
              return (
                <Link
                  key={section ?? 'overview'}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-2 whitespace-nowrap rounded-control px-3 py-1.5 text-sm font-medium transition-colors duration-(--dur) ease-(--ease) ${
                    active
                      ? 'bg-accent-dim text-accent-bright font-semibold'
                      : 'text-text-dim hover:bg-surface-hover hover:text-text'
                  }`}
                >
                  <Icon size={16} aria-hidden />
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right: Patient Switcher + Theme Toggle + Account Menu */}
        <div className="flex items-center gap-2">
          {patients.length > 0 ? (
            <div className="relative flex items-center">
              <label htmlFor="patient-switcher" className="sr-only">
                Active patient
              </label>
              <select
                id="patient-switcher"
                value={selectedPatientId ?? ''}
                onChange={(e) => selectPatient(e.target.value)}
                className="appearance-none rounded-control border border-border-strong bg-surface-inset py-1.5 pl-3 pr-8 text-sm font-semibold text-text transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-focus-ring"
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                aria-hidden
                className="pointer-events-none absolute right-2.5 text-text-dim"
              />
            </div>
          ) : null}

          <ThemeToggle />

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Account menu"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="icon-btn icon-btn--bordered"
              title={email ?? 'Account'}
            >
              <User size={18} aria-hidden />
            </button>

            {menuOpen ? (
              <div
                role="menu"
                aria-label="Account actions"
                className="absolute right-0 mt-2 flex min-w-56 flex-col rounded-control border border-border-strong bg-popover p-1.5 shadow-(--shadow-pop)"
              >
                <div className="border-b border-border px-2.5 py-2">
                  <div className="truncate text-xs font-semibold text-text" title={email ?? ''}>
                    {email ?? 'Caregiver account'}
                  </div>
                  <div className="mt-0.5 text-xs text-text-dim tabular-nums">
                    {measurements.length.toLocaleString()} synced readings
                  </div>
                </div>

                <div className="py-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      refresh();
                    }}
                    className="menu-item w-full"
                  >
                    <span className="menu-item-icon">
                      <RefreshCw size={15} aria-hidden />
                    </span>
                    Sync readings
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      exportCsv();
                    }}
                    className="menu-item w-full"
                  >
                    <span className="menu-item-icon">
                      <Download size={15} aria-hidden />
                    </span>
                    Export CSV
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      exportJson();
                    }}
                    className="menu-item w-full"
                  >
                    <span className="menu-item-icon">
                      <Download size={15} aria-hidden />
                    </span>
                    Export JSON backup
                  </button>
                </div>

                <div className="border-t border-border pt-1">
                  <button
                    type="button"
                    role="menuitem"
                    data-danger="true"
                    onClick={() => void handleSignOut()}
                    className="menu-item w-full"
                  >
                    <span className="menu-item-icon">
                      <LogOut size={15} aria-hidden />
                    </span>
                    Sign out
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}
