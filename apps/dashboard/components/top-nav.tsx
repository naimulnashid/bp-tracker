'use client';

import {
  Activity,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Download,
  FileText,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Pin,
  RefreshCw,
  RotateCcw,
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
    hasCustomOrder,
    movePatient,
    pinPatientToTop,
    resetPatientOrder,
    measurements,
    exportJson,
    exportCsv,
    refresh,
  } = useData();

  const [menuOpen, setMenuOpen] = useState(false);
  const [patientMenuOpen, setPatientMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const patientMenuRef = useRef<HTMLDivElement>(null);

  const selectedPatient = patients.find((p) => p.id === selectedPatientId) ?? patients[0] ?? null;

  useEffect(() => {
    if (!menuOpen && !patientMenuOpen) return;
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (menuOpen && menuRef.current && !menuRef.current.contains(target)) {
        setMenuOpen(false);
      }
      if (patientMenuOpen && patientMenuRef.current && !patientMenuRef.current.contains(target)) {
        setPatientMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setPatientMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen, patientMenuOpen]);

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
            <div className="relative" ref={patientMenuRef}>
              <button
                type="button"
                id="patient-switcher"
                onClick={() => {
                  setPatientMenuOpen((o) => !o);
                  setMenuOpen(false);
                }}
                aria-label="Active patient"
                aria-haspopup="dialog"
                aria-expanded={patientMenuOpen}
                className="inline-flex items-center gap-2 rounded-control border border-border-strong bg-surface-inset py-1.5 pl-3 pr-2.5 text-sm font-semibold text-text transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-focus-ring"
              >
                <span className="max-w-44 truncate">{selectedPatient?.name ?? 'Patient'}</span>
                <ChevronDown
                  size={14}
                  aria-hidden
                  className={`shrink-0 text-text-dim transition-transform duration-(--dur) ease-(--ease) ${
                    patientMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {patientMenuOpen ? (
                <div
                  role="dialog"
                  aria-label="Patients"
                  className="absolute right-0 mt-2 flex min-w-72 flex-col rounded-control border border-border-strong bg-popover p-1.5 shadow-(--shadow-pop)"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-border px-2.5 py-2">
                    <div>
                      <div className="text-xs font-semibold text-text">Patients</div>
                      {patients.length > 1 ? (
                        <div className="mt-0.5 text-[11px] text-text-dim">
                          First patient opens by default
                        </div>
                      ) : null}
                    </div>
                    {hasCustomOrder ? (
                      <button
                        type="button"
                        onClick={resetPatientOrder}
                        className="inline-flex items-center gap-1 rounded-sm px-2 py-1 text-[11px] font-medium text-text-dim transition-colors hover:bg-surface-hover hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring"
                        title="Reset patient order to A–Z"
                      >
                        <RotateCcw size={12} aria-hidden />
                        Reset A–Z
                      </button>
                    ) : null}
                  </div>

                  <ul className="max-h-72 overflow-y-auto py-1" role="list">
                    {patients.map((p, index) => {
                      const isSelected = p.id === selectedPatientId;
                      const isFirst = index === 0;
                      const isLast = index === patients.length - 1;
                      return (
                        <li
                          key={p.id}
                          className={`flex items-center gap-1 rounded-sm pr-1 transition-colors ${
                            isSelected ? 'bg-accent-dim/60' : 'hover:bg-surface-hover'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              selectPatient(p.id);
                              setPatientMenuOpen(false);
                            }}
                            aria-current={isSelected ? 'true' : undefined}
                            className="flex min-w-0 flex-1 items-center gap-2 rounded-sm px-2.5 py-1.5 text-left text-sm focus-visible:outline-2 focus-visible:outline-focus-ring"
                          >
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center text-accent-bright">
                              {isSelected ? <Check size={14} aria-hidden /> : null}
                            </span>
                            <span
                              className={`min-w-0 flex-1 truncate ${
                                isSelected ? 'font-semibold text-text' : 'text-text'
                              }`}
                              title={p.name}
                            >
                              {p.name}
                            </span>
                            {patients.length > 1 && isFirst ? (
                              <span className="shrink-0 rounded-pill border border-border-strong bg-surface-inset px-1.5 py-0.5 text-[10px] font-medium text-text-dim">
                                Default
                              </span>
                            ) : null}
                          </button>

                          {patients.length > 1 ? (
                            <div className="flex shrink-0 items-center gap-0.5">
                              <button
                                type="button"
                                disabled={isFirst}
                                onClick={() => pinPatientToTop(p.id)}
                                aria-label={`Pin ${p.name} first`}
                                title={isFirst ? 'Opens first by default' : `Pin ${p.name} first`}
                                className={`flex h-7 w-7 items-center justify-center rounded-sm transition-colors focus-visible:outline-2 focus-visible:outline-focus-ring ${
                                  isFirst
                                    ? 'cursor-default text-accent-bright opacity-80'
                                    : 'text-text-dim hover:bg-surface-inset hover:text-text'
                                }`}
                              >
                                <Pin size={13} aria-hidden />
                              </button>
                              <button
                                type="button"
                                disabled={isFirst}
                                onClick={() => movePatient(p.id, 'up')}
                                aria-label={`Move ${p.name} up`}
                                title={`Move ${p.name} up`}
                                className="flex h-7 w-7 items-center justify-center rounded-sm text-text-dim transition-colors hover:bg-surface-inset hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring disabled:cursor-not-allowed disabled:opacity-30"
                              >
                                <ArrowUp size={13} aria-hidden />
                              </button>
                              <button
                                type="button"
                                disabled={isLast}
                                onClick={() => movePatient(p.id, 'down')}
                                aria-label={`Move ${p.name} down`}
                                title={`Move ${p.name} down`}
                                className="flex h-7 w-7 items-center justify-center rounded-sm text-text-dim transition-colors hover:bg-surface-inset hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring disabled:cursor-not-allowed disabled:opacity-30"
                              >
                                <ArrowDown size={13} aria-hidden />
                              </button>
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}

          <ThemeToggle />

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => {
                setMenuOpen((o) => !o);
                setPatientMenuOpen(false);
              }}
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
