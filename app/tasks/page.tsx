'use client';

import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, FileText } from 'lucide-react';
import { GuideBanner } from '@/components/GuideBanner';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { fmtInr, getAllRooms, TaskRecord } from '@/lib/catalog';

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
  const [afterInput, setAfterInput] = useState<string>('');
  const [signerInput, setSignerInput] = useState<string>('Campus Audit Officer');
  const [proofInput, setProofInput] = useState<string>('');

  if (loading || !workspace) {
    return <div className="p-6 text-sm text-slate-500">Loading repairs &amp; before/after log...</div>;
  }

  const rooms = getAllRooms(workspace);

  function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    updateWorkspace((prev) => {
      prev.tasks.unshift({
        id: Date.now(),
        title: title.trim(),
        roomName: roomName.trim() || 'Campus',
        resource,
        unit,
        owner: owner.trim() || 'Maintenance Staff',
        beforeValue: Number(beforeValue) || 0,
        afterValue: null,
        monthlySavingsInr: Number(savings) || 0,
        assumptions:
          assumptions.trim() ||
          `Compared monthly meter/bill reading before vs. after fix at ₹${prev.college.tariffPerKwh}/kWh.`,
        status: 'OPEN',
        proofNote: '',
        signedBy: '',
      });
      return prev;
    });
    setTitle('');
    setAssumptions('');
    showToast('Created conservation repair job with Before reading & assumptions.');
  }

  function startVerify(t: TaskRecord) {
    setVerifyingId(t.id);
    const suggestedAfter = t.beforeValue ? Math.round(t.beforeValue * 0.8) : 0;
    setAfterInput(String(t.afterValue ?? suggestedAfter));
    setSignerInput(t.signedBy || 'Campus Audit Officer');
    setProofInput(t.proofNote || 'Post-repair meter reading verified.');
  }

  function submitVerify(e: React.FormEvent, t: TaskRecord) {
    e.preventDefault();
    const afterVal = Number(afterInput);
    updateWorkspace((prev) => {
      const found = prev.tasks.find((x) => x.id === t.id);
      if (found) {
        found.afterValue = Number.isFinite(afterVal) ? afterVal : found.afterValue;
        found.status = 'VERIFIED';
        found.signedBy = signerInput.trim() || 'Campus Audit Officer';
        found.proofNote = proofInput.trim() || 'Post-repair reading verified.';
      }
      return prev;
    });
    setVerifyingId(null);
    showToast(`Verified before-and-after drop & savings of ${fmtInr(t.monthlySavingsInr)}/mo!`);
  }

  return (
    <div className="space-y-6">
      <div>
        <nav aria-label="Breadcrumb" className="text-xs text-slate-500 mb-1">
          Home Overview / <span className="text-slate-800 font-semibold">Repairs &amp; Before/After</span>
        </nav>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Conservation Tasks &amp; Before/After Proof
        </h1>
        <p className="text-sm text-slate-600">
          Assign fixes to electricians or plumbers, record Before vs. After readings with explicit audit assumptions, and verify rupee savings.
        </p>
      </div>

      <GuideBanner text='Every conservation task tracks a Before reading, an After reading, and the exact Audit Assumptions behind the savings calculation. Click "Record After Reading & Verify" once a repair is done.' />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-4">
          <form onSubmit={addTask} className="card-surface rounded-xl p-4 space-y-3 text-xs">
            <div className="font-bold uppercase tracking-wider text-slate-600">Assign New Conservation Task</div>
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
                  placeholder="Before reading"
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
            <div className="card-surface rounded-xl p-6 text-center text-xs text-slate-500">
              No repair jobs logged yet. Assign one above or click &ldquo;Assign Fix&rdquo; on Home Overview.
            </div>
          ) : (
            workspace.tasks.map((t) => {
              const hasBefore = typeof t.beforeValue === 'number' && t.beforeValue > 0;
              const hasAfter = typeof t.afterValue === 'number';
              const dropPct =
                hasBefore && hasAfter
                  ? Math.round((((t.beforeValue as number) - (t.afterValue as number)) / (t.beforeValue as number)) * 100)
                  : null;
              const u = t.unit || (t.resource === 'WATER' ? 'kL/mo' : t.resource === 'WASTE' ? 'kg/mo' : 'kWh/mo');

              return (
                <article key={t.id} className="card-surface rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          t.status === 'VERIFIED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {t.status}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">
                        {t.roomName} · {t.resource}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-emerald-700 tabular-nums">
                      {fmtInr(t.monthlySavingsInr)}/mo
                    </span>
                  </div>

                  <div>
                    <div className="text-sm font-bold text-slate-900">{t.title}</div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      Assigned: {t.owner} {t.signedBy ? `· Signed by ${t.signedBy}` : ''}
                    </div>
                  </div>

                  {/* Before -> After Proof Strip */}
                  <div className="grid grid-cols-3 gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs tabular-nums">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Before Fix</div>
                      <div className="font-bold text-slate-900">
                        {hasBefore ? `${Number(t.beforeValue).toLocaleString('en-IN')} ${u}` : '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">After Fix</div>
                      <div className="font-bold text-slate-900">
                        {hasAfter ? `${Number(t.afterValue).toLocaleString('en-IN')} ${u}` : 'Pending reading'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Verified Change</div>
                      <div className={`font-bold ${dropPct !== null && dropPct > 0 ? 'text-emerald-700' : 'text-slate-600'}`}>
                        {dropPct !== null ? `${dropPct > 0 ? '-' : '+'}${Math.abs(dropPct)}%` : 'Awaiting verification'}
                      </div>
                    </div>
                  </div>

                  {/* Audit Assumptions Box */}
                  {t.assumptions && (
                    <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50/60 border border-amber-200/70 text-[11px] text-amber-950">
                      <FileText className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                      <div>
                        <strong>Audit Assumptions:</strong> {t.assumptions}
                      </div>
                    </div>
                  )}

                  {t.proofNote && (
                    <div className="text-[11px] text-slate-600 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Proof note: {t.proofNote}</span>
                    </div>
                  )}

                  {t.status !== 'VERIFIED' && verifyingId !== t.id && (
                    <button
                      type="button"
                      onClick={() => startVerify(t)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                    >
                      Record After Reading &amp; Verify
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {verifyingId === t.id && (
                    <form
                      onSubmit={(e) => submitVerify(e, t)}
                      className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-2.5 text-xs"
                    >
                      <div className="font-bold text-emerald-900">Verify Post-Fix Reading</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                            After-Fix Reading ({u})
                          </label>
                          <input
                            type="number"
                            step="any"
                            required
                            value={afterInput}
                            onChange={(e) => setAfterInput(e.target.value)}
                            className="w-full border border-slate-300 rounded-md px-2 py-1 bg-white tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">Verified By</label>
                          <input
                            type="text"
                            required
                            value={signerInput}
                            onChange={(e) => setSignerInput(e.target.value)}
                            className="w-full border border-slate-300 rounded-md px-2 py-1 bg-white"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                            Proof / Meter Photo Note
                          </label>
                          <input
                            type="text"
                            value={proofInput}
                            onChange={(e) => setProofInput(e.target.value)}
                            className="w-full border border-slate-300 rounded-md px-2 py-1 bg-white"
                          />
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          className="px-3 py-1.5 rounded-md bg-emerald-600 text-white font-semibold"
                        >
                          Save &amp; Mark Verified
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
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Preventive Maintenance Checklist
            </div>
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
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600">Ground-Staff WhatsApp Log</div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!waMsg.trim()) return;
                updateWorkspace((prev) => {
                  prev.waLogs.unshift({
                    id: Date.now(),
                    time: new Date().toISOString().slice(0, 16).replace('T', ' '),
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
