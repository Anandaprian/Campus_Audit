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
    return <div className="p-6 text-[14px] text-[#47596b]">Loading repairs &amp; before/after log...</div>;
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
        <nav aria-label="Breadcrumb" className="text-[13px] text-[#47596b] mb-1">
          Home Overview / <span className="text-[#17324d] font-semibold">Repairs &amp; Before/After</span>
        </nav>
        <h1 className="portal-page-title">
          Repairs &amp; <TermTip label="Before-and-After Proof (M&V)" tip="M&V (Measurement & Verification) compares logged months before a repair against logged months after the repair to prove real savings." />
        </h1>
        <p className="text-[14px] text-[#47596b] mt-1">
          Track repairs from assignment to proven savings.
        </p>
      </div>

      <GuideBanner text='Tasks verified from logged month arrays require a real signer name and show VERIFIED (self-reported) with Raw vs. Normalized M&V math. Manually typed readings are labeled MANUAL RECORD.' />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <form onSubmit={addTask} className="card-surface p-5 space-y-4">
            <div className="flex items-center gap-2.5 portal-section-title">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-[2px] bg-[#17324d] text-white text-[12px] font-bold">1</span>
              Assign a New Repair Task
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder="What needs fixing? (e.g. Install AC auto-off timer)"
                className="sm:col-span-2 portal-input w-full"
              />
              <input
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                list="roomList"
                required
                placeholder="Room / Building name"
                className="portal-input w-full"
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
                className="portal-input w-full"
              >
                <option value="ELECTRICITY">Electricity</option>
                <option value="WATER">Water</option>
                <option value="WASTE">Waste</option>
              </select>
              <input
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                placeholder="Assigned to (e.g. Electrician / Plumber)"
                className="portal-input w-full"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={beforeValue}
                  onChange={(e) => setBeforeValue(Number(e.target.value))}
                  placeholder="Optional manual before"
                  className="flex-1 portal-input min-w-0 tabular-nums"
                />
                <span className="inline-flex items-center px-3 rounded-[2px] bg-[#eef2f5] border border-[#d5dce3] text-[#17324d] text-[13px] font-semibold">
                  {unit}
                </span>
              </div>
              <input
                type="number"
                min={0}
                value={savings}
                onChange={(e) => setSavings(Number(e.target.value))}
                placeholder="Est. savings ₹/mo"
                className="portal-input w-full tabular-nums"
              />
              <input
                value={assumptions}
                onChange={(e) => setAssumptions(e.target.value)}
                placeholder="Audit assumptions (e.g. 22 working days, ₹8.5/kWh, same occupancy)"
                className="sm:col-span-2 portal-input w-full"
              />
            </div>
            <button
              type="submit"
              className="portal-btn-primary"
            >
              Add Conservation Task
            </button>
          </form>

          {workspace.tasks.length === 0 ? (
            <div className="card-surface p-6 text-center space-y-2.5 border-dashed border-[#b8c5d1]">
              <div className="text-[15px] font-bold text-[#17324d]">No repairs tracked yet.</div>
              <p className="text-[14px] text-[#47596b]">Any finding on Overview can be turned into a task in one click.</p>
              <Link href="/" className="portal-btn-primary inline-flex items-center gap-1.5">
                Go to Overview →
              </Link>
            </div>
          ) : (
            workspace.tasks.map((t) => {
              const mv = computeTaskMV(workspace, t);
              const badgeColor =
                mv.verificationLabel === 'VERIFIED (self-reported)'
                  ? 'bg-[#eaf5f0] text-[#0c5c42] border border-[#b9dccb]'
                  : mv.verificationLabel === 'MANUAL RECORD'
                    ? 'bg-[#edf5fa] text-[#1c6391] border border-[#bdd7e8]'
                    : 'bg-[#fdf6e7] text-[#8a5a0a] border border-[#e5c98a]';

              return (
                <article key={t.id} className="card-surface p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        title={
                          mv.verificationLabel === 'VERIFIED (self-reported)'
                            ? 'Computed from your logged months. Physical inspection proof is not automatically audited — attach a photo or receipt to your primary-proof file.'
                            : undefined
                        }
                        className={`px-2 py-0.5 rounded-[2px] text-[12px] font-semibold ${badgeColor}`}
                      >
                        {mv.verificationLabel}
                      </span>
                      {mv.verificationLabel === 'VERIFIED (self-reported)' && (
                        <span className="text-[13px] font-semibold text-[#47596b]">
                          Audited by {t.signedBy || 'Not yet signed'}
                        </span>
                      )}
                      <span className="text-[13px] font-semibold text-[#47596b]">
                        {t.roomName} · {t.resource}
                      </span>
                      {t.isEdited && (
                        <span className="px-2 py-0.5 rounded-[2px] bg-[#fdf6e7] text-[#8a5a0a] border border-[#e5c98a] text-[12px] font-semibold">
                          ✏ Edited
                        </span>
                      )}
                    </div>
                    <span className="text-[14px] font-bold text-[#0c5c42] tabular-nums">
                      {fmtInr(mv.estimatedMonthlySavingsInr)}/mo <span className="text-[12px] font-semibold">[ESTIMATE]</span>
                    </span>
                  </div>

                  {t.resource === 'WATER' && (() => {
                    const postCount = t.postMonths?.length ?? 0;
                    const normDrop = mv.normalizedChangePct;
                    const waterConclusion =
                      t.status === 'VERIFIED' && postCount >= 2 && normDrop !== null && normDrop <= -10
                        ? {
                            label: 'Leak likely fixed',
                            style: 'bg-[#eaf5f0] text-[#0c5c42] border-[#b9dccb]',
                            note: 'Documented repair plus ≥2 post-repair months improved from baseline.',
                          }
                        : t.status === 'OPEN'
                          ? {
                              label: 'Probable loss',
                              style: 'bg-[#fdf6e7] text-[#8a5a0a] border-[#e5c98a]',
                              note: 'Normalized Supply LPCD spike pending physical check and repair record.',
                            }
                          : {
                              label: 'Cause unresolved',
                              style: 'bg-[#edf5fa] text-[#1c6391] border-[#bdd7e8]',
                              note: 'Needs documented repair plus 2 consecutive normal post-repair months to confirm.',
                            };
                    return (
                      <div className={`px-3 py-2 rounded-[2px] border text-[12px] flex flex-wrap items-center gap-2 ${waterConclusion.style}`}>
                        <span className="font-bold uppercase tracking-wide">{waterConclusion.label}:</span>
                        <span>{waterConclusion.note}</span>
                      </div>
                    );
                  })()}

                  <div>
                    <div className="text-[16px] font-bold text-[#17324d]">{t.title}</div>
                    <div className="text-[13px] text-[#47596b] mt-1 flex flex-wrap items-center gap-x-2">
                      <span>Assigned: {t.owner}</span>
                      <span>· Audited by: {t.signedBy || 'Not yet signed'}</span>
                      {t.updatedAt && <span>· Last edited: {t.updatedAt}</span>}
                    </div>
                  </div>

                  {/* FIX 1.3: Computed Month-Array M&V Breakdown */}
                  {mv.isComputedFromLogs ? (
                    <div className="space-y-3 p-4 rounded-[2px] bg-[#f8fafb] border border-[#d5dce3] text-[14px] tabular-nums">
                      <div className="flex flex-wrap justify-between gap-2 text-[13px] text-[#47596b]">
                        <span>
                          <strong className="text-[#14222f]">Before ({mv.baselineMonths.join(', ')}):</strong> {mv.avgRawBefore?.toLocaleString('en-IN')} {mv.unit}
                        </span>
                        <span>
                          <strong className="text-[#14222f]">After ({mv.postMonths.join(', ')}):</strong> {mv.avgRawAfter?.toLocaleString('en-IN')} {mv.unit}
                        </span>
                      </div>
                      <div className="overflow-x-auto border border-[#d5dce3] rounded-[2px] bg-white">
                        <table className="portal-table">
                          <thead>
                            <tr>
                              <th>Raw change</th>
                              <th>Normalized change</th>
                              <th>Occupancy / cal. effect</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td className={`font-bold ${(mv.rawPct ?? 0) <= 0 ? 'text-[#0c5c42]' : 'text-[#a3342a]'}`}>
                                {mv.rawPct != null ? `${mv.rawPct > 0 ? '+' : ''}${mv.rawPct}%` : '—'}
                              </td>
                              <td className={`font-bold ${(mv.normPct ?? 0) <= 0 ? 'text-[#0c5c42]' : 'text-[#a3342a]'}`}>
                                {mv.normPct != null ? `${mv.normPct > 0 ? '+' : ''}${mv.normPct}%` : '—'}
                              </td>
                              <td className="font-bold text-[#14222f]">
                                {mv.occupancyEffectPct != null ? `${mv.occupancyEffectPct > 0 ? '+' : ''}${mv.occupancyEffectPct}%` : '0%'}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                      <div className="text-[12px] text-[#47596b]">
                        Estimated at flat ₹{mv.tariffUsed}/{t.resource === 'ELECTRICITY' ? 'kWh' : t.resource === 'WATER' ? 'kL eq.' : 'kg eq.'} — not a utility bill guarantee.
                      </div>
                      {mv.isShortWindow && (
                        <div className="flex items-center gap-2 p-2.5 rounded-[2px] bg-[#fdf6e7] border border-[#e5c98a] text-[13px] text-[#8a5a0a] font-medium">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          Short comparison window (&lt;2 months) — preliminary estimate
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-[2px] bg-[#f8fafb] border border-[#d5dce3] text-[14px] tabular-nums">
                      <div>
                        <div className="text-[12px] font-semibold text-[#47596b]">Before Fix</div>
                        <div className="font-bold text-[#14222f] mt-0.5">
                          {t.beforeValue ? `${Number(t.beforeValue).toLocaleString('en-IN')} ${mv.unit}` : '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[12px] font-semibold text-[#47596b]">After Fix</div>
                        <div className="font-bold text-[#14222f] mt-0.5">
                          {typeof t.afterValue === 'number' ? `${Number(t.afterValue).toLocaleString('en-IN')} ${mv.unit}` : 'Pending logs'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[12px] font-semibold text-[#47596b]">Status</div>
                        <div className="font-bold text-[#17324d] mt-0.5">
                          {mv.verificationLabel === 'MANUAL RECORD' ? 'Manual (not log-computed)' : 'Select months to verify'}
                        </div>
                      </div>
                    </div>
                  )}

                  {t.assumptions && (
                    <div className="flex items-start gap-2.5 p-3 rounded-[2px] bg-[#fdf6e7] border border-[#e5c98a] text-[13px] text-[#14222f]">
                      <FileText className="w-4 h-4 text-[#8a5a0a] shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-[#8a5a0a]">Audit Assumptions:</strong> {t.assumptions}
                      </div>
                    </div>
                  )}

                  {(t.proofNote || t.evidenceFile) && (
                    <div className="text-[13px] text-[#47596b] flex flex-wrap items-center gap-3">
                      {t.proofNote && (
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-[#0c5c42] shrink-0" />
                          <span>Proof note: {t.proofNote}</span>
                        </span>
                      )}
                      {t.evidenceFile && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[2px] bg-[#eef2f5] border border-[#d5dce3] text-[#14222f] font-medium">
                          <Paperclip className="w-3.5 h-3.5 text-[#47596b]" />
                          {t.evidenceFile}
                        </span>
                      )}
                    </div>
                  )}

                  {verifyingId !== t.id && (
                    <button
                      type="button"
                      onClick={() => startVerify(t)}
                      className="portal-btn-primary inline-flex items-center gap-1.5"
                    >
                      {mv.isComputedFromLogs ? 'Edit M&V Month Window' : 'Select M&V Months & Verify'}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}

                  {verifyingId === t.id && (
                    <form
                      onSubmit={(e) => submitVerify(e, t)}
                      className="p-4 rounded-[2px] bg-[#f8fafb] border border-[#17324d] space-y-4 text-[14px]"
                    >
                      <div className="portal-section-title">Configure Before / After Months (M&amp;V)</div>

                      {availableMonths.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="p-3 rounded-[2px] bg-white border border-[#d5dce3] space-y-2">
                            <div className="text-[13px] font-bold text-[#17324d]">Baseline (Before) Months</div>
                            <div className="flex flex-wrap gap-2">
                              {availableMonths.map((m) => (
                                <label key={m} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] bg-[#eef2f5] border border-[#d5dce3] text-[13px] cursor-pointer">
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
                          <div className="p-3 rounded-[2px] bg-white border border-[#d5dce3] space-y-2">
                            <div className="text-[13px] font-bold text-[#17324d]">Post-Fix (After) Months</div>
                            <div className="flex flex-wrap gap-2">
                              {availableMonths.map((m) => (
                                <label key={m} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] bg-[#eef2f5] border border-[#d5dce3] text-[13px] cursor-pointer">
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
                        <div className="text-[13px] text-[#8a5a0a] bg-[#fdf6e7] border border-[#e5c98a] p-3 rounded-[2px]">
                          No monthly logs uploaded yet — you can save a manual reading below (labeled MANUAL RECORD).
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[13px] font-semibold text-[#17324d] mb-1">
                            Optional Manual After Reading ({mv.unit})
                          </label>
                          <input
                            type="number"
                            step="any"
                            value={afterInput}
                            onChange={(e) => setAfterInput(e.target.value)}
                            placeholder="Only if no month logs"
                            className="w-full portal-input tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[13px] font-semibold text-[#17324d] mb-1">
                            Audited / Verified By (Real Name Required)
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Dr. R. Subramanian"
                            value={signerInput}
                            onChange={(e) => setSignerInput(e.target.value)}
                            className="w-full portal-input"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[13px] font-semibold text-[#17324d] mb-1">
                            Physical Inspection / Proof Note
                          </label>
                          <input
                            type="text"
                            value={proofInput}
                            onChange={(e) => setProofInput(e.target.value)}
                            placeholder="What physical inspection or receipt confirmed this?"
                            className="w-full portal-input"
                          />
                        </div>
                        <div className="sm:col-span-2 flex flex-wrap items-end gap-2.5">
                          <div className="flex-1 min-w-[200px]">
                            <label className="block text-[13px] font-semibold text-[#17324d] mb-1">
                              Primary Proof Attachment (Photo / Receipt / Weighment Slip)
                            </label>
                            <input
                              type="text"
                              value={proofFileInput}
                              onChange={(e) => setProofFileInput(e.target.value)}
                              placeholder="Filename or receipt reference (optional)"
                              className="w-full portal-input"
                            />
                          </div>
                          <label className="portal-btn-secondary cursor-pointer inline-flex items-center gap-1.5">
                            <Paperclip className="w-4 h-4" />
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
                      <div className="flex flex-wrap gap-2.5">
                        <button type="submit" className="portal-btn-primary">
                          Save M&amp;V Proof
                        </button>
                        <button
                          type="button"
                          onClick={() => setVerifyingId(null)}
                          className="portal-btn-secondary"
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

        <div className="lg:col-span-5 space-y-6">
          <div className="card-surface p-5 space-y-3.5">
            <div className="flex items-center gap-2.5 portal-section-title">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-[2px] bg-[#17324d] text-white text-[12px] font-bold">2</span>
              Preventive Maintenance Checklist
            </div>
            <div className="space-y-2.5">
              {workspace.maintenance.map((m) => (
                <label
                  key={m.id}
                  className="flex items-start gap-3 p-3 rounded-[2px] border border-[#d5dce3] bg-white text-[14px] cursor-pointer hover:bg-[#f3f5f7]"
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
                    className="mt-1"
                  />
                  <div className={m.done ? 'line-through text-[#47596b]' : 'text-[#14222f]'}>
                    <div className="font-semibold">{m.title}</div>
                    <div className="text-[13px] text-[#47596b] mt-0.5">
                      {m.role} · {m.due}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="card-surface p-5 space-y-3.5">
            <div className="flex items-center gap-2.5 portal-section-title">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-[2px] bg-[#17324d] text-white text-[12px] font-bold">3</span>
              <ClipboardList className="w-4 h-4 text-[#17324d]" />
              Physical Inspection &amp; Leak Incident Log
            </div>
            <p className="text-[13px] text-[#47596b]">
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
              className="space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="date"
                  value={inspDate}
                  onChange={(e) => setInspDate(e.target.value)}
                  className="portal-input w-full"
                />
                <select
                  value={inspResource}
                  onChange={(e) => setInspResource(e.target.value as 'ELECTRICITY' | 'WATER' | 'WASTE')}
                  className="portal-input w-full"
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
                className="w-full portal-input"
              />
              <input
                value={inspInspector}
                onChange={(e) => setInspInspector(e.target.value)}
                required
                placeholder="Inspector name & role (e.g. M. Karthik, Plumber)"
                className="w-full portal-input"
              />
              <input
                value={inspFinding}
                onChange={(e) => setInspFinding(e.target.value)}
                required
                placeholder="Physical finding (e.g. Cracked float valve overflowing)"
                className="w-full portal-input"
              />
              <input
                value={inspAction}
                onChange={(e) => setInspAction(e.target.value)}
                placeholder="Action taken (optional)"
                className="w-full portal-input"
              />
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <label className="portal-btn-secondary cursor-pointer inline-flex items-center gap-1.5">
                  <Paperclip className="w-4 h-4" />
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
                <button type="submit" className="ml-auto portal-btn-primary">
                  Log Inspection
                </button>
              </div>
            </form>
            <div className="space-y-2.5 pt-1">
              {(workspace.inspectionLogs || []).length === 0 ? (
                <div className="text-[13px] text-[#47596b] italic">No physical inspections logged yet.</div>
              ) : (
                (workspace.inspectionLogs || []).map((ins) => (
                  <div key={ins.id} className="p-3 rounded-[2px] bg-[#f8fafb] border border-[#d5dce3] text-[13px] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#17324d]">{ins.location}</span>
                      <span className="text-[12px] text-[#47596b] tabular-nums">{ins.date} · {ins.resource}</span>
                    </div>
                    <div className="text-[#14222f]">
                      <strong>{ins.inspector}:</strong> {ins.finding}
                    </div>
                    <div className="text-[#47596b]">Action: {ins.actionTaken}</div>
                    {ins.evidenceFile && (
                      <div className="text-[12px] text-[#17324d] font-medium">📎 {ins.evidenceFile}</div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card-surface p-5 space-y-3.5">
            <div className="portal-section-title">Ground-Staff WhatsApp Log</div>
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
                className="flex-1 portal-input min-w-0"
              />
              <button type="submit" className="portal-btn-primary">
                Log
              </button>
            </form>
            <div className="space-y-2.5">
              {workspace.waLogs.map((w) => (
                <div key={w.id} className="p-3 rounded-[2px] bg-[#f8fafb] border border-[#d5dce3] text-[13px]">
                  <div className="font-semibold text-[#17324d]">
                    {w.sender} <span className="text-[12px] text-[#47596b] font-normal tabular-nums">{w.time}</span>
                  </div>
                  <div className="text-[#14222f] mt-1">{w.message}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
