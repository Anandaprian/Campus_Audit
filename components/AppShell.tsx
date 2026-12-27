'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Building2,
  ClipboardCheck,
  FileBarChart2,
  FileSpreadsheet,
  FlaskConical,
  Layers,
  LayoutDashboard,
  Menu,
  PlayCircle,
  RotateCcw,
  X,
} from 'lucide-react';
import { useWorkspace } from './WorkspaceProvider';

const NAV_ITEMS = [
  { href: '/', label: 'Home Overview', icon: LayoutDashboard },
  { href: '/rooms', label: 'Buildings, Floors & Rooms', icon: Layers },
  { href: '/bills', label: 'Bills & Excel Upload', icon: FileSpreadsheet },
  { href: '/tasks', label: 'Repairs & Before/After', icon: ClipboardCheck },
  { href: '/reports', label: 'Audit & NAAC Reports', icon: FileBarChart2 },
  { href: '/methodology', label: 'How It Works & Math', icon: BookOpen },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { mode, workspace, toast, clearToast, switchMode, resetDemo, resetReal } = useWorkspace();

  const isHome = pathname === '/';
  const isDemo = mode === 'DEMO';

  function handleBack() {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push('/');
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--page)] text-[var(--text)]">
      {/* Full-width Institution Portal Navy Header (Two Rows on Desktop) */}
      <header className="no-print sticky top-0 z-30 bg-[var(--navy)] text-white border-b border-[var(--navy-dark)]">
        {/* Row 1: Logo on left; Workspace, College Name, Demo Badge, Mode Status & Toggle on right */}
        <div className="border-b border-[var(--navy-divider)]">
          <div className="max-w-[1344px] mx-auto px-4 lg:px-12 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
                className="lg:hidden p-2 rounded-[2px] border border-[var(--navy-divider)] text-white hover:bg-[var(--navy-dark)] focus:outline-none focus:ring-2 focus:ring-[var(--gold)]"
              >
                <Menu className="w-4 h-4" />
              </button>
              <Link
                href="/"
                className="flex items-center gap-2.5 focus:outline-none focus:ring-2 focus:ring-[var(--gold)] rounded-[2px]"
              >
                <div className="w-8 h-8 rounded-[2px] bg-[var(--navy-dark)] border border-[var(--navy-divider)] flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4 text-[var(--gold)]" />
                </div>
                <div>
                  <div className="font-bold text-[16px] tracking-tight text-white leading-tight">CampusAudit OS</div>
                  <div className="text-[12px] text-slate-300 leading-tight">Campus Resource Audit</div>
                </div>
              </Link>
            </div>

            <div className="flex items-center gap-3 flex-wrap justify-end">
              <div className="text-right min-w-0 hidden sm:block">
                <div className="text-[11px] font-semibold tracking-wide text-slate-300">
                  {isDemo ? 'Demo Practice Campus' : 'Real Campus Workspace'}
                </div>
                <div className="text-[14px] font-semibold text-white truncate max-w-[320px]">
                  {workspace?.college.name
                    ? `${workspace.college.name}${workspace.college.city ? ' · ' + workspace.college.city : ''}`
                    : 'My College (Start at 0 — Set Up Below)'}
                </div>
              </div>

              {isDemo && (
                <span className="inline-flex items-center px-2 py-1 rounded-[2px] text-[12px] font-bold bg-[#3a2c12] text-[#f5d08a] border border-[var(--gold)]">
                  [DEMO DATA]
                </span>
              )}

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] text-[13px] font-semibold border ${
                  isDemo
                    ? 'bg-[var(--navy-dark)] text-amber-200 border-[var(--navy-divider)]'
                    : 'bg-[#0e3a2b] text-emerald-100 border-[#24664f]'
                }`}
              >
                <span className={`w-2 h-2 rounded-[2px] ${isDemo ? 'bg-[var(--gold)]' : 'bg-emerald-400'}`} />
                {isDemo ? 'Demo Mode' : 'Real Mode'}
              </span>

              <button
                type="button"
                onClick={() => switchMode(isDemo ? 'REAL' : 'DEMO')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] text-[13px] font-semibold border border-[var(--navy-divider)] bg-[var(--navy-dark)] text-white hover:bg-[#091827] focus:outline-none focus:ring-2 focus:ring-[var(--gold)]"
              >
                {isDemo ? <Building2 className="w-3.5 h-3.5" /> : <PlayCircle className="w-3.5 h-3.5" />}
                {isDemo ? 'Back to Real Campus' : 'Try Demo Mode'}
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Six Navigation Links with 3px Gold Underline on Active Page (Desktop) */}
        <nav aria-label="Main Navigation" className="hidden lg:block bg-[var(--navy)]">
          <div className="max-w-[1344px] mx-auto px-4 lg:px-12 flex items-center gap-6 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`py-3 text-[14px] whitespace-nowrap border-b-[3px] focus:outline-none focus:ring-2 focus:ring-[var(--gold)] ${
                    active
                      ? 'border-[var(--gold)] text-white font-bold'
                      : 'border-transparent text-slate-200 font-medium hover:text-white hover:border-[var(--navy-divider)]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Mobile Slide-Over Drawer (below lg) */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div onClick={() => setMobileOpen(false)} className="fixed inset-0 bg-[#0d2236]/60" />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-[var(--navy)] text-white flex flex-col border-r border-[var(--navy-divider)]">
            <div className="p-4 border-b border-[var(--navy-divider)] flex items-center justify-between">
              <span className="font-bold text-[15px] text-white">CampusAudit OS</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="p-1.5 rounded-[2px] text-slate-200 hover:bg-[var(--navy-dark)] focus:outline-none focus:ring-2 focus:ring-[var(--gold)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-4 py-3 border-b border-[var(--navy-divider)] sm:hidden">
              <div className="text-[11px] font-semibold text-slate-300">
                {isDemo ? 'Demo Practice Campus' : 'Real Campus Workspace'}
              </div>
              <div className="text-[14px] font-semibold text-white truncate">
                {workspace?.college.name
                  ? `${workspace.college.name}${workspace.college.city ? ' · ' + workspace.college.city : ''}`
                  : 'My College (Start at 0 — Set Up Below)'}
              </div>
            </div>
            <nav aria-label="Mobile Navigation" className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[2px] text-[14px] border-l-[3px] ${
                      active
                        ? 'bg-[var(--navy-dark)] border-[var(--gold)] text-white font-bold'
                        : 'border-transparent text-slate-200 font-medium hover:bg-[var(--navy-dark)] hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Demo Mode Strip */}
      {isDemo && (
        <div className="no-print bg-[#fdf7eb] border-b border-[#e2c78a]">
          <div className="max-w-[1344px] mx-auto px-4 lg:px-12 py-2.5 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#5c3c06]">
            <div className="flex items-center gap-2.5 flex-wrap">
              <FlaskConical className="w-4 h-4 text-[var(--waste)] shrink-0" />
              <span className="inline-flex items-center px-2 py-0.5 rounded-[2px] bg-[#f3e1ba] text-[#5c3c06] border border-[#d6b368] font-bold text-[12px]">
                [DEMO DATA]
              </span>
              <span>
                <strong>Demo Mode Active:</strong> You are exploring synthetic sample college data. Your Real Campus records stay untouched.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={resetDemo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-white border border-[#9fb0c0] text-[var(--text)] font-semibold hover:bg-[var(--table-header)] text-[13px]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Demo
              </button>
              <button
                type="button"
                onClick={() => switchMode('REAL')}
                className="px-3 py-1.5 rounded-[2px] bg-[var(--navy)] text-white font-semibold hover:bg-[var(--navy-dark)] text-[13px]"
              >
                Switch to Real Campus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Real Mode Strip with Reset Option */}
      {!isDemo && (
        <div className="no-print bg-[#eef2f5] border-b border-[var(--border)]">
          <div className="max-w-[1344px] mx-auto px-4 lg:px-12 py-2 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[var(--muted)]">
            <span>
              <strong className="text-[var(--navy)]">Real Campus Mode:</strong> Data is saved locally in SQLite. Use reset to clear all buildings, bills, logs, and tasks back to 0.
            </span>
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    'Reset ALL Real Campus data back to empty (0)? This permanently deletes your buildings, rooms, bills, logs, calendar adjustments, tasks, and inspection logs. Demo Mode is not affected.'
                  )
                ) {
                  resetReal();
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[2px] bg-white border border-[#e3b8b4] text-[#a3342a] font-semibold hover:bg-[#fdf2f2] text-[13px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Real Data
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-[1344px] mx-auto px-4 lg:px-12 pt-8 pb-12">
        {!isHome && (
          <div className="no-print mb-4">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] text-[13px] font-semibold border border-[#9fb0c0] bg-white text-[var(--text)] hover:bg-[var(--table-header)]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
          </div>
        )}
        {children}
      </main>

      {/* Institution Footer Note */}
      <footer className="no-print border-t border-[var(--border)] bg-white mt-auto">
        <div className="max-w-[1344px] mx-auto px-4 lg:px-12 py-4 flex flex-wrap items-center justify-between gap-2 text-[13px] text-[var(--muted)]">
          <div className="font-semibold text-[var(--navy)]">Zero-Hardware Audit Engine</div>
          <p>
            Powered by monthly utility bills, Excel/CSV sub-meter logs, room appliance inventories, and frozen monthly baselines.
          </p>
        </div>
      </footer>

      {/* Flat Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50 max-w-md bg-[var(--navy-dark)] text-white px-4 py-3 rounded-[2px] border border-[var(--navy-divider)] text-[14px] flex items-center justify-between gap-4"
        >
          <span>{toast}</span>
          <button type="button" onClick={clearToast} className="text-[var(--gold)] hover:text-white font-semibold shrink-0">
            Close
          </button>
        </div>
      )}
    </div>
  );
}
