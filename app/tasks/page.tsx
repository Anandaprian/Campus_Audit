'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, ClipboardList, FileText, Paperclip } from 'lucide-react';
import Link from 'next/link';
import { GuideBanner } from '@/components/GuideBanner';
import { TermTip } from '@/components/TermTip';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { computeTaskMV, fmtInr, getAllRooms, nowIsoTimestamp, TaskRecord } from '@/lib/catalog';

export default function TasksPage() {
  const { workspace, loading, updateWorkspace, showToast } = useWorkspace();
  const [title, setTitle] = useState('');
  const [roomName, setRoomName] = useState('');
  const [resource, setResource] = useState('ELECTRICITY');
  const [unit, setUnit] = useState('kWh/mo');
  const [owner, setOwner] = useState('');
  const [beforeValue, setBeforeValue] = useState<number>(1000);
  const [savings, setSavings] = useState<number>(2500);
  const [assumptions, setAssumptions] = useState('');
  const [waMsg, setWaMsg] = useState('');

  const [verifyingId, setVerifyingId] = useState<number | null>(null);
  const [selectedBaselineMonths, setSelectedBaselineMonths] = useState<string[]>([]);
  const [selectedPostMonths, setSelectedPostMonths] = useState<string[]>([]);
  const [afterInput, setAfterInput] = useState<string>('');
  const [signerInput, setSignerInput] = useState<string>('');
  const [proofFileInput, setProofFileInput] = useState<string>('');
  const [inspDate, setInspDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [inspLocation, setInspLocation] = useState<string>('');
  const [inspResource, setInspResource] = useState<'ELECTRICITY' | 'WATER' | 'WASTE'>('WATER');
  const [inspInspector, setInspInspector] = useState<string>('');
  const [inspFinding, setInspFinding] = useState<string>('');
  const [inspAction, setInspAction] = useState<string>('');
  const [inspFile, setInspFile] = useState<string>('');
  const [proofInput, setProofInput] = useState<string>('');

  const availableMonths = useMemo(() => {
    if (!workspace) return [];
    const set = new Set<string>();
    workspace.monthlyLogs.forEach((l) => set.add(l.month));
    workspace.bills.forEach((b) => set.add(b.month));
    return Array.from(set).sort();
  }, [workspace]);

  if (loading || !workspace) {
    return <div className="p-6 text-sm text-slate-500">Loading repairs &amp; before/after log...</div>;
  }

  const rooms = getAllRooms(workspace);

  function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const now = nowIsoTimestamp();
    updateWorkspace((prev) => {
      prev.tasks.unshift({
        id: Date.now(),
        title: title.trim(),
        roomName: roomName.trim() || 'Campus',
        resource,
        unit,
        owner: owner.trim() || 'Maintenance Staff',
        baselineMonths: [],
        postMonths: [],
        beforeValue: Number(beforeValue) || 0,
        afterValue: null,
        monthlySavingsInr: Number(savings) || 0,
        assumptions:
          assumptions.trim() ||
          `Compared monthly meter/bill reading before vs. after fix at ₹${prev.college.tariffPerKwh}/kWh.`,
        status: 'OPEN',
        proofNote: '',
        signedBy: '',
        createdAt: now,
        updatedAt: now,
        isEdited: false,
      });
      return prev;
    });
    setTitle('');
    setAssumptions('');
    showToast('Created conservation repair job. Pick baseline & post-fix months to compute M&V.');
  }

  function startVerify(t: TaskRecord) {
    setVerifyingId(t.id);
    setSelectedBaselineMonths(t.baselineMonths ? [...t.baselineMonths] : []);
    setSelectedPostMonths(t.postMonths ? [...t.postMonths] : []);
    setAfterInput(t.afterValue != null ? String(t.afterValue) : '');
    setSignerInput(t.signedBy && t.signedBy !== 'Not yet signed' ? t.signedBy : '');
    setProofFileInput(t.evidenceFile || '');
    setProofInput(t.proofNote || 'Post-repair meter logs verified.');
  }

  function toggleMonth(list: string[], month: string, setter: (v: string[]) => void) {
    if (list.includes(month)) setter(list.filter((m) => m !== month));
    else setter([...list, month].sort());
  }

  function submitVerify(e: React.FormEvent, t: TaskRecord) {
    e.preventDefault();
    if (!signerInput.trim()) {
      showToast('Please enter the real name of the person who verified this fix.');
      return;
    }
    const now = nowIsoTimestamp();
    const afterVal = afterInput.trim() !== '' && Number.isFinite(Number(afterInput)) ? Number(afterInput) : null;
    updateWorkspace((prev) => {
      const found = prev.tasks.find((x) => x.id === t.id);
      if (found) {
        found.baselineMonths = [...selectedBaselineMonths].sort();
        found.postMonths = [...selectedPostMonths].sort();
        found.afterValue = afterVal;
        found.signedBy = signerInput.trim();
        found.proofNote = proofInput.trim() || 'Post-repair reading recorded.';
        found.evidenceFile = proofFileInput.trim();
        found.updatedAt = now;
        found.isEdited = true;
        const mv = computeTaskMV(prev, found);
        if (mv.isComputedFromLogs) {
          found.status = 'VERIFIED';
          found.monthlySavingsInr = mv.estimatedMonthlySavingsInr;
        } else if (afterVal !== null) {
          found.status = 'VERIFIED';
        }
      }
      return prev;
    });
    setVerifyingId(null);
    showToast('Updated M&V comparison window and saved audit timestamp.');
  }

  return (
    <div className="space-y-6">
      <div>
        <nav aria-label="Breadcrumb" className="text-xs text-slate-500 mb-1">
          Home Overview / <span className="text-slate-800 font-semibold">Repairs &amp; Before/After</span>
        </nav>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Repairs &amp; <TermTip label="Before-and-After Proof (M&V)" tip="M&V (Measurement & Verification) compares logged months before a repair against logged months after the repair to prove real savings." />
        </h1>
        <p className="text-sm text-slate-600">
          Track repairs from assignment to proven savings.
        </p>
      </div>

      <GuideBanner text='Tasks verified from logged month arrays require a real signer name and show VERIFIED (self-reported) with Raw vs. Normalized M&V math. Manually typed readings are labeled MANUAL RECORD.' />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-4">
          <form onSubmit={addTask} className="card-surface rounded-xl p-4 space-y-3 text-xs">
            <div className="flex items-center gap-2 font-bold uppercase tracking-wider text-slate-700"><span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px]">1</span>Assign a New Repair Task</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder="What needs fixing? (e.g. Install AC auto-off timer)"
                className="sm:col-span-2 border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              />
              <input
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                list="roomList"
                required
                placeholder="Room / Building name"
                className="border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              />
              <datalist id="roomList">
                {rooms.map((x) => (
                  <option key={x.room.id} value={x.room.name} />
                ))}
              </datalist>
              <select
                value={resource}
                onChange={(e) => {
                  const val = e.target.value;
                  setResource(val);
                  setUnit(val === 'WATER' ? 'kL/mo' : val === 'WASTE' ? 'kg/mo' : 'kWh/mo');
                }}
                className="border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              >
                <option value="ELECTRICITY">Electricity</option>
                <option value="WATER">Water</option>
                <option value="WASTE">Waste</option>
              </select>
              <input
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                placeholder="Assigned to (e.g. Electrician / Plumber)"
                className="border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              />
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={beforeValue}
                  onChange={(e) => setBeforeValue(Number(e.target.value))}
                  placeholder="Optional manual before"
                  className="flex-1 border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white tabular-nums"
                />
                <span className="px-2 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-slate-600 font-semibold">
                  {unit}
                </span>
              </div>
              <input
                type="number"
                min={0}
                value={savings}
                onChange={(e) => setSavings(Number(e.target.value))}
                placeholder="Est. savings ₹/mo"
                className="border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white tabular-nums"
              />
              <input
                value={assumptions}
                onChange={(e) => setAssumptions(e.target.value)}
                placeholder="Audit assumptions (e.g. 22 working days, ₹8.5/kWh, same occupancy)"
                className="sm:col-span-2 border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-[#0b1220] hover:bg-slate-800 text-white font-semibold transition"
            >
              Add Conservation Task
            </button>
          </form>

          {workspace.tasks.length === 0 ? (
            <div className="card-surface rounded-xl p-6 text-center space-y-2 border-dashed border-slate-300">
              <div className="text-sm font-bold text-slate-900">No repairs tracked yet.</div>
              <p className="text-xs text-slate-600">Any finding on Overview can be turned into a task in one click.</p>
              <Link href="/" className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold">
                Go to Overview →
              </Link>
            </div>
          ) : (
            workspace.tasks.map((t) => {
              const mv = computeTaskMV(workspace, t);
              const badgeColor =
                mv.verificationLabel === 'VERIFIED (self-reported)'
                  ? 'bg-emerald-100 text-emerald-800'
                  : mv.verificationLabel === 'MANUAL RECORD'
                    ? 'bg-sky-100 text-sky-900'
                    : 'bg-amber-100 text-amber-900';

              return (
                <article key={t.id} className="card-surface rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        title={
                          mv.verificationLabel === 'VERIFIED (self-reported)'
                            ? 'Computed from your logged months. Physical inspection proof is not automatically audited — attach a photo or receipt to your primary-proof file.'
                            : undefined
                        }
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${badgeColor}`}
                      >
                        {mv.verificationLabel}
                      </span>
                      {mv.verificationLabel === 'VERIFIED (self-reported)' && (
                        <span className="text-[10px] font-semibold text-slate-600">
                          Audited by {t.signedBy || 'Not yet signed'}
                        </span>
                      )}
                      <span className="text-xs font-semibold text-slate-500">
                        {t.roomName} · {t.resource}
                      </span>
                      {t.isEdited && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                          ✏ Edited
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-bold text-emerald-700 tabular-nums">
                      {fmtInr(mv.estimatedMonthlySavingsInr)}/mo <span className="text-[10px] font-semibold">[ESTIMATE]</span>
                    </span>
                  </div>

                  <div>
                    <div className="text-sm font-bold text-slate-900">{t.title}</div>
                    <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-2">
                      <span>Assigned: {t.owner}</span>
                      <span>· Audited by: {t.signedBy || 'Not yet signed'}</span>
                      {t.updatedAt && <span className="text-slate-400">· Last edited: {t.updatedAt}</span>}
                    </div>
                  </div>

                  {/* FIX 1.3: Computed Month-Array M&V Breakdown */}
                  {mv.isComputedFromLogs ? (
                    <div className="space-y-2 p-3 rounded-lg bg-slate-50 border border-slate-200/80 text-xs tabular-nums">
                      <div className="flex flex-wrap justify-between gap-1 text-[11px] text-slate-600">
                        <span>
                          <strong>Before ({mv.baselineMonths.join(', ')}):</strong> {mv.avgRawBefore?.toLocaleString('en-IN')} {mv.unit}
                        </span>
                        <span>
                          <strong>After ({mv.postMonths.join(', ')}):</strong> {mv.avgRawAfter?.toLocaleString('en-IN')} {mv.unit}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-200/70">
                        <div>
                          <div className="text-[10px] font-semibold uppercase text-slate-500">Raw change</div>
                          <div className={`font-bold ${(mv.rawPct ?? 0) <= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                            {mv.rawPct != null ? `${mv.rawPct > 0 ? '+' : ''}${mv.rawPct}%` : '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-semibold uppercase text-slate-500">Normalized change</div>
                          <div className={`font-bold ${(mv.normPct ?? 0) <= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                            {mv.normPct != null ? `${mv.normPct > 0 ? '+' : ''}${mv.normPct}%` : '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-semibold uppercase text-slate-500">Occupancy / cal. effect</div>
                          <div className="font-bold text-slate-800">
                            {mv.occupancyEffectPct != null ? `${mv.occupancyEffectPct > 0 ? '+' : ''}${mv.occupancyEffectPct}%` : '0%'}
                          </div>
                        </div>
                      </div>
                      <div className="text-[10px] text-slate-500 pt-1">
                        Estimated at flat ₹{mv.tariffUsed}/{t.resource === 'ELECTRICITY' ? 'kWh' : t.resource === 'WATER' ? 'kL eq.' : 'kg eq.'} — not a utility bill guarantee.
                      </div>
                      {mv.isShortWindow && (
                        <div className="flex items-center gap-1.5 p-2 rounded bg-amber-50 border border-amber-200 text-[11px] text-amber-900 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          Short comparison window (&lt;2 months) — preliminary estimate
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs tabular-nums">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Before Fix</div>
                        <div className="font-bold text-slate-900">
                          {t.beforeValue ? `${Number(t.beforeValue).toLocaleString('en-IN')} ${mv.unit}` : '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">After Fix</div>
                        <div className="font-bold text-slate-900">
                          {typeof t.afterValue === 'number' ? `${Number(t.afterValue).toLocaleString('en-IN')} ${mv.unit}` : 'Pending logs'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Status</div>
                        <div className="font-bold text-slate-700">
                          {mv.verificationLabel === 'MANUAL RECORD' ? 'Manual (not log-computed)' : 'Select months to verify'}
                        </div>
                      </div>
                    </div>
                  )}

                  {t.assumptions && (
                    <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50/60 border border-amber-200/70 text-[11px] text-amber-950">
                      <FileText className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                      <div>
                        <strong>Audit Assumptions:</strong> {t.assumptions}
                      </div>
                    </div>
                  )}

                  {(t.proofNote || t.evidenceFile) && (
                    <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-3">
                      {t.proofNote && (
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>Proof note: {t.proofNote}</span>
                        </span>
                      )}
                      {t.evidenceFile && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-800 font-medium">
                          <Paperclip className="w-3 h-3 text-slate-500" />
                          {t.evidenceFile}
                        </span>
                      )}
                    </div>
                  )}

                  {verifyingId !== t.id && (
                    <button
                      type="button"
                      onClick={() => startVerify(t)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                    >
                      {mv.isComputedFromLogs ? 'Edit M&V Month Window' : 'Select M&V Months & Verify'}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {verifyingId === t.id && (
                    <form
                      onSubmit={(e) => submitVerify(e, t)}
                      className="p-3.5 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-3 text-xs"
                    >
                      <div className="font-bold text-emerald-900">Configure Before / After Months (M&amp;V)</div>

                      {availableMonths.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="p-2.5 rounded bg-white border border-slate-200 space-y-1.5">
                            <div className="text-[11px] font-bold text-slate-700">Baseline (Before) Months</div>
                            <div className="flex flex-wrap gap-1.5">
                              {availableMonths.map((m) => (
                                <label key={m} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-[11px] cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={selectedBaselineMonths.includes(m)}
                                    onChange={() => toggleMonth(selectedBaselineMonths, m, setSelectedBaselineMonths)}
                                  />
                                  {m}
                                </label>
                              ))}
                            </div>
                          </div>
                          <div className="p-2.5 rounded bg-white border border-slate-200 space-y-1.5">
                            <div className="text-[11px] font-bold text-slate-700">Post-Fix (After) Months</div>
                            <div className="flex flex-wrap gap-1.5">
                              {availableMonths.map((m) => (
                                <label key={m} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-[11px] cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={selectedPostMonths.includes(m)}
                                    onChange={() => toggleMonth(selectedPostMonths, m, setSelectedPostMonths)}
                                  />
                                  {m}
                                </label>
                              ))}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 p-2 rounded">
                          No monthly logs uploaded yet — you can save a manual reading below (labeled MANUAL RECORD).
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                            Optional Manual After Reading ({mv.unit})
                          </label>
                          <input
                            type="number"
                            step="any"
                            value={afterInput}
                            onChange={(e) => setAfterInput(e.target.value)}
                            placeholder="Only if no month logs"
                            className="w-full border border-slate-300 rounded-md px-2 py-1 bg-white tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                            Audited / Verified By (Real Name Required)
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Dr. R. Subramanian"
                            value={signerInput}
                            onChange={(e) => setSignerInput(e.target.value)}
                            className="w-full border border-slate-300 rounded-md px-2 py-1 bg-white"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                            Physical Inspection / Proof Note
                          </label>
                          <input
                            type="text"
                            value={proofInput}
                            onChange={(e) => setProofInput(e.target.value)}
                            placeholder="What physical inspection or receipt confirmed this?"
                            className="w-full border border-slate-300 rounded-md px-2 py-1 bg-white"
                          />
                        </div>
                        <div className="sm:col-span-2 flex flex-wrap items-end gap-2">
                          <div className="flex-1 min-w-[180px]">
                            <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                              Primary Proof Attachment (Photo / Receipt / Weighment Slip)
                            </label>
                            <input
                              type="text"
                              value={proofFileInput}
                              onChange={(e) => setProofFileInput(e.target.value)}
                              placeholder="Filename or receipt reference (optional)"
                              className="w-full border border-slate-300 rounded-md px-2 py-1 bg-white"
                            />
                          </div>
                          <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-semibold text-slate-800">
                            <Paperclip className="w-3 h-3" />
                            Attach File
                            <input
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png,.webp"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) setProofFileInput(f.name);
                              }}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button type="submit" className="px-3 py-1.5 rounded-md bg-emerald-600 text-white font-semibold">
                          Save M&amp;V Proof
                        </button>
                        <button
                          type="button"
                          onClick={() => setVerifyingId(null)}
                          className="px-3 py-1.5 rounded-md bg-white border border-slate-300 text-slate-700 font-semibold"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </article>
              );
            })
          )}
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="card-surface rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700"><span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-800 text-white text-[10px]">2</span>Preventive Maintenance Checklist</div>
            <div className="space-y-2">
              {workspace.maintenance.map((m) => (
                <label
                  key={m.id}
                  className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-white text-xs cursor-pointer hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={m.done}
                    onChange={(e) =>
                      updateWorkspace((prev) => {
                        const item = prev.maintenance.find((x) => x.id === m.id);
                        if (item) item.done = e.target.checked;
                        return prev;
                      })
                    }
                    className="mt-0.5"
                  />
                  <div className={m.done ? 'line-through text-slate-400' : 'text-slate-800'}>
                    <div className="font-semibold">{m.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {m.role} · {m.due}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="card-surface rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-sky-700 text-white text-[10px]">3</span>
              <ClipboardList className="w-3.5 h-3.5 text-sky-700" />
              Physical Inspection &amp; Leak Incident Log
            </div>
            <p className="text-[11px] text-slate-500">
              Log real on-site inspections separately from inferred anomalies (&ldquo;plumber inspected on date X, found Y&rdquo;).
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!inspLocation.trim() || !inspInspector.trim() || !inspFinding.trim()) return;
                updateWorkspace((prev) => {
                  if (!prev.inspectionLogs) prev.inspectionLogs = [];
                  prev.inspectionLogs.unshift({
                    id: Date.now(),
                    date: inspDate || new Date().toISOString().slice(0, 10),
                    location: inspLocation.trim(),
                    resource: inspResource,
                    inspector: inspInspector.trim(),
                    finding: inspFinding.trim(),
                    actionTaken: inspAction.trim() || 'Inspection logged for follow-up.',
                    evidenceFile: inspFile.trim() || undefined,
                    createdAt: nowIsoTimestamp(),
                  });
                  return prev;
                });
                setInspLocation('');
                setInspFinding('');
                setInspAction('');
                setInspFile('');
                showToast('Logged physical inspection record.');
              }}
              className="space-y-2 text-xs"
            >
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={inspDate}
                  onChange={(e) => setInspDate(e.target.value)}
                  className="border border-slate-300 rounded-lg px-2 py-1 bg-white"
                />
                <select
                  value={inspResource}
                  onChange={(e) => setInspResource(e.target.value as 'ELECTRICITY' | 'WATER' | 'WASTE')}
                  className="border border-slate-300 rounded-lg px-2 py-1 bg-white"
                >
                  <option value="WATER">Water / Leak</option>
                  <option value="ELECTRICITY">Electricity</option>
                  <option value="WASTE">Waste</option>
                </select>
              </div>
              <input
                value={inspLocation}
                onChange={(e) => setInspLocation(e.target.value)}
                required
                placeholder="Location (e.g. Hostel Overhead Tank)"
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              />
              <input
                value={inspInspector}
                onChange={(e) => setInspInspector(e.target.value)}
                required
                placeholder="Inspector name & role (e.g. M. Karthik, Plumber)"
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              />
              <input
                value={inspFinding}
                onChange={(e) => setInspFinding(e.target.value)}
                required
                placeholder="Physical finding (e.g. Cracked float valve overflowing)"
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              />
              <input
                value={inspAction}
                onChange={(e) => setInspAction(e.target.value)}
                placeholder="Action taken (optional)"
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              />
              <div className="flex items-center gap-2">
                <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-300 text-[11px] font-semibold text-slate-700 hover:bg-slate-100">
                  <Paperclip className="w-3 h-3" />
                  {inspFile ? inspFile : 'Attach Photo / Slip'}
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setInspFile(f.name);
                    }}
                    className="hidden"
                  />
                </label>
                <button type="submit" className="ml-auto px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white font-semibold">
                  Log Inspection
                </button>
              </div>
            </form>
            <div className="space-y-2">
              {(workspace.inspectionLogs || []).length === 0 ? (
                <div className="text-[11px] text-slate-500 italic">No physical inspections logged yet.</div>
              ) : (
                (workspace.inspectionLogs || []).map((ins) => (
                  <div key={ins.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-slate-900">{ins.location}</span>
                      <span className="text-[10px] text-slate-500">{ins.date} · {ins.resource}</span>
                    </div>
                    <div className="text-slate-700">
                      <strong>{ins.inspector}:</strong> {ins.finding}
                    </div>
                    <div className="text-[11px] text-slate-500">Action: {ins.actionTaken}</div>
                    {ins.evidenceFile && (
                      <div className="text-[10px] text-slate-700 font-medium">📎 {ins.evidenceFile}</div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card-surface rounded-xl p-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600">Ground-Staff WhatsApp Log</div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!waMsg.trim()) return;
                updateWorkspace((prev) => {
                  prev.waLogs.unshift({
                    id: Date.now(),
                    time: nowIsoTimestamp(),
                    sender: 'Campus Staff',
                    message: waMsg.trim(),
                  });
                  return prev;
                });
                setWaMsg('');
              }}
              className="flex gap-2"
            >
              <input
                value={waMsg}
                onChange={(e) => setWaMsg(e.target.value)}
                placeholder="Log staff message / photo note..."
                className="flex-1 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
              />
              <button type="submit" className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold">
                Log
              </button>
            </form>
            <div className="space-y-2">
              {workspace.waLogs.map((w) => (
                <div key={w.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                  <div className="font-semibold text-slate-800">
                    {w.sender} <span className="text-[10px] text-slate-400 font-normal">{w.time}</span>
                  </div>
                  <div className="text-slate-600 mt-0.5">{w.message}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
