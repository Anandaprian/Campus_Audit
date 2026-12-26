'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowLeft,
  Building2,
  Calculator,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Leaf,
  RotateCcw,
  Wrench,
} from 'lucide-react';
import { useWorkspace } from './WorkspaceProvider';

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/rooms', label: 'Buildings & Rooms', icon: Building2 },
  { href: '/bills', label: 'Bills & Excel', icon: FileSpreadsheet },
  { href: '/tasks', label: 'Repairs', icon: Wrench },
  { href: '/reports', label: 'NAAC Reports', icon: FileText },
  { href: '/methodology', label: 'How It Works', icon: Calculator },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { activeMode, data, switchMode, resetDemo, toasts } = useWorkspace();
  const isHome = pathname === '/';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="print-hide fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/80 bg-white md:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-100 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <Leaf className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold leading-tight text-slate-900">CampusAudit OS</p>
            <p className="text-xs text-slate-500">Resource Audit Suite</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex min-h-[42px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-4">
          <p className="truncate text-xs font-medium text-slate-700">
            {data?.profile.campusName ?? 'Campus Workspace'}
          </p>
          <p className="text-[11px] text-slate-400">
            {activeMode === 'demo' ? 'Isolated sample data' : 'Live local SQLite storage'}
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="md:pl-64">
        <header className="print-hide sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur md:px-6">
          <div className="flex items-center gap-3">
            {!isHome && (
              <Link
                href="/"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                aria-label="Back to Overview"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
            )}
            <span className="text-sm font-semibold text-slate-900 md:hidden">CampusAudit OS</span>
            <span className="hidden text-sm text-slate-500 md:inline">
              {activeMode === 'demo' ? 'Exploring sample college data' : 'Real campus workspace'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-full border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => void switchMode('real')}
                className={`rounded-full px-3 py-1.5 transition ${
                  activeMode === 'real'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Real Campus
              </button>
              <button
                type="button"
                onClick={() => void switchMode('demo')}
                className={`rounded-full px-3 py-1.5 transition ${
                  activeMode === 'demo'
                    ? 'bg-amber-100 text-amber-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Demo Mode
              </button>
            </div>

            {activeMode === 'demo' && (
              <button
                type="button"
                onClick={() => void resetDemo()}
                title="Reset demo data"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 md:px-6 md:pb-10">{children}</main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="print-hide fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-slate-200 bg-white py-1.5 md:hidden">
        {NAV_ITEMS.slice(0, 5).map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex min-w-[56px] flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[10px] font-medium ${
                active ? 'text-emerald-700' : 'text-slate-500'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label.split(' ')[0]}</span>
            </Link>
          );
        })}
      </nav>

      {/* Toast Stack */}
      <div className="print-hide fixed bottom-20 right-4 z-50 flex flex-col gap-2 md:bottom-5">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium text-white shadow-lg ${
              toast.tone === 'error'
                ? 'bg-rose-600'
                : toast.tone === 'info'
                ? 'bg-slate-800'
                : 'bg-emerald-600'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toast.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
