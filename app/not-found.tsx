import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-6 space-y-4">
      <div className="px-3 py-1 rounded-md bg-slate-100 border border-slate-200 text-xs font-bold text-slate-600">
        404 · Page Not Found
      </div>
      <h1 className="text-2xl font-bold text-slate-900">We could not find that page</h1>
      <p className="text-sm text-slate-600 max-w-md">
        The link may have moved when we simplified CampusAudit OS into 6 clean pages. Head back to Home Overview to continue your audit.
      </p>
      <Link
        href="/"
        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
      >
        Return to Home Overview
      </Link>
    </div>
  );
}
