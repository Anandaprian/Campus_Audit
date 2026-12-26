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
  const { mode, workspace, toast, clearToast, switchMode, resetDemo } = useWorkspace();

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
    <div className="flex min-h-screen bg-[#f6f7f5] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col w-64 bg-[#0b1220] text-slate-100 shrink-0 border-r border-slate-800/80">
        <div className="p-5 border-b border-slate-800/80">
          <Link href="/" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <div className="font-bold text-base tracking-tight text-white leading-tight">CampusAudit OS</div>
              <div className="text-[11px] text-slate-400">Campus Resource Audit</div>
            </div>
          </Link>
        </div>

        <nav aria-label="Main Navigation" className="flex-1 p-3.5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 text-[11px] text-slate-400 space-y-1">
          <div className="font-semibold text-slate-200">Zero-Hardware Audit Engine</div>
          <p className="leading-relaxed">
            Powered by monthly utility bills, Excel/CSV sub-meter logs, room appliance inventories, and frozen monthly baselines.
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div onClick={() => setMobileOpen(false)} className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]" />
          <aside className="relative z-10 w-72 max-w-[82vw] h-full bg-[#0b1220] text-slate-100 flex flex-col shadow-xl">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <span className="font-bold text-sm text-white">CampusAudit OS</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="p-1.5 rounded text-slate-300 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav aria-label="Mobile Navigation" className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold ${
                      active ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'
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

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {isDemo && (
          <div className="no-print bg-amber-50 border-b border-amber-200 px-4 lg:px-6 py-2">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
              <div className="flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-amber-700 shrink-0" />
                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 font-extrabold text-[10px] tracking-wide">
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
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-amber-300 text-amber-950 font-semibold hover:bg-amber-100/60"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Demo
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('REAL')}
                  className="px-2.5 py-1 rounded-md bg-[#0b1220] text-white font-semibold hover:bg-slate-800"
                >
                  Switch to Real Campus
                </button>
              </div>
            </div>
          </div>
        )}

        <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80 px-4 lg:px-6 py-3">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
                className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
              >
                <Menu className="w-4 h-4" />
              </button>
              {!isHome && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>
              )}
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {isDemo ? 'Demo Practice Campus' : 'Real Campus Workspace'}
                </div>
                <div className="text-sm font-bold text-slate-900 truncate">
                  {workspace?.college.name
                    ? `${workspace.college.name}${workspace.college.city ? ' · ' + workspace.college.city : ''}`
                    : 'My College (Start at 0 — Set Up Below)'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {isDemo && (
                <span className="inline-flex items-center px-2 py-1 rounded-md text-[10px] font-extrabold tracking-wide bg-amber-100 text-amber-950 border border-amber-300">
                  [DEMO DATA]
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border ${
                  isDemo
                    ? 'bg-amber-50 text-amber-900 border-amber-300'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${isDemo ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                {isDemo ? 'Demo Mode' : 'Real Mode'}
              </span>
              <button
                type="button"
                onClick={() => switchMode(isDemo ? 'REAL' : 'DEMO')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 transition"
              >
                {isDemo ? <Building2 className="w-3.5 h-3.5" /> : <PlayCircle className="w-3.5 h-3.5" />}
                {isDemo ? 'Back to Real Campus' : 'Try Demo Mode'}
              </button>
            </div>
          </div>
        </header>

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="no-print fixed bottom-5 right-5 z-50 max-w-md bg-[#0b1220] text-white px-4 py-3 rounded-xl shadow-lg border border-slate-700 text-xs flex items-center justify-between gap-3"
          >
            <span>{toast}</span>
            <button type="button" onClick={clearToast} className="text-slate-300 hover:text-white font-semibold">
              Close
            </button>
          </div>
        )}

        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
