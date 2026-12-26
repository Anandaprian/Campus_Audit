'use client';

import React, { useMemo, useState } from 'react';
import { Copy } from 'lucide-react';
import { GuideBanner } from '@/components/GuideBanner';
import { TermTip } from '@/components/TermTip';
import { useWorkspace } from '@/components/WorkspaceProvider';
import {
  APPLIANCE_CATALOG,
  ROOM_TYPES,
  USAGE_FREQUENCY_TEMPLATES,
  calcApplianceMonthlyKwh,
  calcRoomStats,
  fmtInr,
  getCampusSummary,
} from '@/lib/catalog';

export default function RoomsPage() {
  const { workspace, loading, updateWorkspace, showToast } = useWorkspace();
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(null);
  const [selectedFloorId, setSelectedFloorId] = useState<string | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);

  const [newBuildingName, setNewBuildingName] = useState('');
  const [floorInputs, setFloorInputs] = useState<Record<string, string>>({});
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomType, setNewRoomType] = useState('CLASSROOM');
  const [newRoomArea, setNewRoomArea] = useState(80);
  const [newRoomPeople, setNewRoomPeople] = useState(40);

  // Catalog Appliance Form State with Usage Frequency Template Dropdown
  const [catalogId, setCatalogId] = useState(APPLIANCE_CATALOG[0].id);
  const [freqId, setFreqId] = useState(APPLIANCE_CATALOG[0].defaultFreqId);
  const [apQty, setApQty] = useState(4);
  const [apHours, setApHours] = useState(6);
  const [apDays, setApDays] = useState(22);

  // Custom Appliance Form State
  const [custName, setCustName] = useState('');
  const [custWatts, setCustWatts] = useState(1000);
  const [custQty, setCustQty] = useState(1);
  const [custFreqId, setCustFreqId] = useState('half_day_lab');
  const [custHours, setCustHours] = useState(4);
  const [custDays, setCustDays] = useState(15);

  const summary = useMemo(() => (workspace ? getCampusSummary(workspace) : null), [workspace]);
  const categories = useMemo(() => Array.from(new Set(APPLIANCE_CATALOG.map((a) => a.category))), []);

  if (loading || !workspace || !summary) {
    return <div className="p-6 text-sm text-slate-500">Loading rooms &amp; appliances...</div>;
  }

  const activeBuilding = workspace.buildings.find((b) => b.id === selectedBuildingId) || workspace.buildings[0] || null;
  const activeFloor = activeBuilding
    ? activeBuilding.floors.find((f) => f.id === selectedFloorId) || activeBuilding.floors[0] || null
    : null;
  const activeRoom = activeFloor
    ? activeFloor.rooms.find((r) => r.id === selectedRoomId) || activeFloor.rooms[0] || null
    : null;

  function onCatalogChange(id: string) {
    setCatalogId(id);
    const item = APPLIANCE_CATALOG.find((a) => a.id === id);
    if (item) {
      setFreqId(item.defaultFreqId);
      const tpl = USAGE_FREQUENCY_TEMPLATES.find((t) => t.id === item.defaultFreqId);
      if (tpl) {
        setApHours(tpl.hoursPerDay);
        setApDays(tpl.daysPerMonth);
      }
    }
  }

  function onFreqTemplateChange(id: string) {
    setFreqId(id);
    const tpl = USAGE_FREQUENCY_TEMPLATES.find((t) => t.id === id);
    if (tpl && id !== 'custom') {
      setApHours(tpl.hoursPerDay);
      setApDays(tpl.daysPerMonth);
    }
  }

  function onCustFreqChange(id: string) {
    setCustFreqId(id);
    const tpl = USAGE_FREQUENCY_TEMPLATES.find((t) => t.id === id);
    if (tpl && id !== 'custom') {
      setCustHours(tpl.hoursPerDay);
      setCustDays(tpl.daysPerMonth);
    }
  }

  function addBuilding(e: React.FormEvent) {
    e.preventDefault();
    if (!newBuildingName.trim()) return;
    const bId = 'b_' + Date.now();
    const fId = 'f_' + (Date.now() + 1);
    updateWorkspace((prev) => {
      prev.buildings.push({ id: bId, name: newBuildingName.trim(), floors: [{ id: fId, name: 'Ground Floor', rooms: [] }] });
      return prev;
    });
    setSelectedBuildingId(bId);
    setSelectedFloorId(fId);
    setSelectedRoomId(null);
    setNewBuildingName('');
    showToast(`Added "${newBuildingName.trim()}" with Ground Floor ready.`);
  }

  function addFloor(bId: string) {
    const fname = (floorInputs[bId] || '').trim();
    if (!fname) return;
    const fId = 'f_' + Date.now();
    updateWorkspace((prev) => {
      const b = prev.buildings.find((x) => x.id === bId);
      if (b) b.floors.push({ id: fId, name: fname, rooms: [] });
      return prev;
    });
    setSelectedBuildingId(bId);
    setSelectedFloorId(fId);
    setSelectedRoomId(null);
    setFloorInputs((prev) => ({ ...prev, [bId]: '' }));
    showToast(`Added "${fname}".`);
  }

  function addRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBuilding || !activeFloor || !newRoomName.trim()) return;
    const rId = 'r_' + Date.now();
    updateWorkspace((prev) => {
      const b = prev.buildings.find((x) => x.id === activeBuilding.id);
      const f = b?.floors.find((x) => x.id === activeFloor.id);
      f?.rooms.push({
        id: rId,
        name: newRoomName.trim(),
        type: newRoomType,
        areaSqm: Number(newRoomArea) || 60,
        people: Number(newRoomPeople) || 30,
        appliances: [],
      });
      return prev;
    });
    setSelectedRoomId(rId);
    setNewRoomName('');
    showToast(`Added room "${newRoomName.trim()}".`);
  }

  function duplicateRoom() {
    if (!activeBuilding || !activeFloor || !activeRoom) return;
    const copyId = 'r_' + Date.now();
    updateWorkspace((prev) => {
      const b = prev.buildings.find((x) => x.id === activeBuilding.id);
      const f = b?.floors.find((x) => x.id === activeFloor.id);
      const r = f?.rooms.find((x) => x.id === activeRoom.id);
      if (f && r) {
        f.rooms.push({
          ...r,
          id: copyId,
          name: `${r.name} (Copy)`,
          appliances: r.appliances.map((a, idx) => ({ ...a, id: `ap_${Date.now()}_${idx}` })),
        });
      }
      return prev;
    });
    setSelectedRoomId(copyId);
    showToast(`Duplicated "${activeRoom.name}" with all appliances.`);
  }

  function addCatalogAppliance(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBuilding || !activeFloor || !activeRoom) return;
    const item = APPLIANCE_CATALOG.find((a) => a.id === catalogId);
    const tpl = USAGE_FREQUENCY_TEMPLATES.find((t) => t.id === freqId);
    if (!item) return;
    updateWorkspace((prev) => {
      const r = prev.buildings
        .find((b) => b.id === activeBuilding.id)
        ?.floors.find((f) => f.id === activeFloor.id)
        ?.rooms.find((x) => x.id === activeRoom.id);
      r?.appliances.push({
        id: 'ap_' + Date.now(),
        catalogId: item.id,
        name: item.name,
        watts: item.watts,
        qty: Number(apQty) || 1,
        frequencyLabel: tpl ? tpl.label.split('(')[0].trim() : 'Custom Schedule',
        hoursPerDay: Number(apHours) || 6,
        daysPerMonth: Number(apDays) || 22,
        duty: item.duty,
      });
      return prev;
    });
    showToast(`Added ${item.name} to ${activeRoom.name}.`);
  }

  function addCustomAppliance(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBuilding || !activeFloor || !activeRoom || !custName.trim()) return;
    const tpl = USAGE_FREQUENCY_TEMPLATES.find((t) => t.id === custFreqId);
    updateWorkspace((prev) => {
      const r = prev.buildings
        .find((b) => b.id === activeBuilding.id)
        ?.floors.find((f) => f.id === activeFloor.id)
        ?.rooms.find((x) => x.id === activeRoom.id);
      r?.appliances.push({
        id: 'ap_' + Date.now(),
        catalogId: 'custom',
        name: custName.trim(),
        watts: Number(custWatts) || 100,
        qty: Number(custQty) || 1,
        frequencyLabel: tpl ? tpl.label.split('(')[0].trim() : 'Custom Schedule',
        hoursPerDay: Number(custHours) || 4,
        daysPerMonth: Number(custDays) || 15,
        duty: 1.0,
      });
      return prev;
    });
    setCustName('');
    showToast(`Added custom appliance "${custName.trim()}".`);
  }

  function updateApplianceFrequencyInline(apId: string, templateId: string) {
    if (!activeBuilding || !activeFloor || !activeRoom) return;
    const tpl = USAGE_FREQUENCY_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    updateWorkspace((prev) => {
      const ap = prev.buildings
        .find((b) => b.id === activeBuilding.id)
        ?.floors.find((f) => f.id === activeFloor.id)
        ?.rooms.find((x) => x.id === activeRoom.id)
        ?.appliances.find((a) => a.id === apId);
      if (ap) {
        ap.frequencyLabel = tpl.label.split('(')[0].trim();
        ap.hoursPerDay = tpl.hoursPerDay;
        ap.daysPerMonth = tpl.daysPerMonth;
      }
      return prev;
    });
    showToast(`Updated usage schedule to ${tpl.label.split('(')[0].trim()}.`);
  }

  const activeRoomStats = activeRoom ? calcRoomStats(activeRoom) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <nav aria-label="Breadcrumb" className="text-xs text-slate-500 mb-1">
            Home Overview / <span className="text-slate-800 font-semibold">Buildings, Floors &amp; Rooms</span>
          </nav>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Buildings, Floors &amp; Rooms</h1>
          <p className="text-sm text-slate-600">
            Tell us what's on each floor, and we'll calculate what it should cost.
          </p>
        </div>
        <div className="text-right text-xs bg-white border border-slate-200 rounded-lg px-3.5 py-2 tabular-nums">
          <div className="text-slate-500">Total Campus Expected Power</div>
          <div className="text-base font-bold text-emerald-700">
            {summary.expectedElecKwh.toLocaleString('en-IN')} kWh/mo · {fmtInr(summary.expectedElecCost)}
          </div>
        </div>
      </div>

      <GuideBanner text='Create your real Buildings, Floors, and Rooms on the left. Then add appliances on the right and pick a Usage Frequency Template (like "Regular Classroom", "Full-Day Lab", or "Always On 24/7") — or type custom hours and days.' />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Tree */}
        <div className="lg:col-span-4 space-y-4">
          <form onSubmit={addBuilding} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700"><span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px]">1</span>Add Building / Block</div>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={newBuildingName}
                onChange={(e) => setNewBuildingName(e.target.value)}
                placeholder="e.g. Science Block, Hostel B"
                className="flex-1 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
              />
              <button type="submit" className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">
                Add
              </button>
            </div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700"><span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-800 text-white text-[10px]">2</span>Add Floors &amp; Pick a Room</div>
            {workspace.buildings.length === 0 ? (
              <div className="p-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 text-center space-y-2">
                <div className="text-xs font-bold text-slate-900">No rooms yet.</div>
                <p className="text-[11px] text-slate-600">Add a building, then add floors and rooms inside it.</p>
                <button
                  type="button"
                  onClick={() => document.querySelector<HTMLInputElement>('input[placeholder*="Science Block"]')?.focus()}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold"
                >
                  Add first building →
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {workspace.buildings.map((b) => (
                  <div
                    key={b.id}
                    className={`rounded-lg border p-3 space-y-2 ${
                      b.id === activeBuilding?.id ? 'border-emerald-400 bg-emerald-50/30' : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBuildingId(b.id);
                          setSelectedFloorId(null);
                          setSelectedRoomId(null);
                        }}
                        className="text-left text-xs font-bold text-slate-900 hover:text-emerald-700"
                      >
                        {b.name}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateWorkspace((prev) => {
                            prev.buildings = prev.buildings.filter((x) => x.id !== b.id);
                            return prev;
                          })
                        }
                        className="text-[11px] text-slate-400 hover:text-red-600"
                      >
                        Remove
                      </button>
                    </div>
                    <div className="pl-2 border-l-2 border-slate-200 space-y-1.5">
                      {b.floors.map((f) => (
                        <div key={f.id} className="space-y-1">
                          <div className="flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedBuildingId(b.id);
                                setSelectedFloorId(f.id);
                                setSelectedRoomId(null);
                              }}
                              className={`text-xs font-semibold ${f.id === activeFloor?.id ? 'text-emerald-700' : 'text-slate-700'}`}
                            >
                              {f.name} ({f.rooms.length})
                            </button>
                          </div>
                          <div className="pl-2 space-y-1">
                            {f.rooms.map((r) => {
                              const st = calcRoomStats(r);
                              const active = r.id === activeRoom?.id;
                              return (
                                <button
                                  key={r.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedBuildingId(b.id);
                                    setSelectedFloorId(f.id);
                                    setSelectedRoomId(r.id);
                                  }}
                                  className={`w-full text-left px-2 py-1.5 rounded text-xs flex items-center justify-between gap-1 ${
                                    active ? 'bg-emerald-600 text-white font-semibold' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                                  }`}
                                >
                                  <span className="truncate">{r.name}</span>
                                  <span className={`text-[10px] tabular-nums shrink-0 ${active ? 'text-emerald-100' : 'text-slate-500'}`}>
                                    {st.kwh} kWh
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                      <div className="flex gap-1.5 pt-1">
                        <input
                          type="text"
                          value={floorInputs[b.id] || ''}
                          onChange={(e) => setFloorInputs((prev) => ({ ...prev, [b.id]: e.target.value }))}
                          placeholder="Add floor (e.g. Floor 1)"
                          className="flex-1 border border-slate-300 rounded px-2 py-1 text-[11px] bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => addFloor(b.id)}
                          className="px-2 py-1 rounded bg-slate-800 text-white text-[11px] font-semibold"
                        >
                          + Floor
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Editor */}
        <div className="lg:col-span-8 space-y-4">
          {activeBuilding && activeFloor ? (
            <form onSubmit={addRoom} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
                <span className="inline-flex items-center gap-2"><span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px]">3</span><span>Add Room on <span className="text-emerald-700">{activeBuilding.name} → {activeFloor.name}</span></span></span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
                <input
                  type="text"
                  required
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="Room name (e.g. Lab 201)"
                  className="border border-slate-300 rounded-lg px-2.5 py-1.5"
                />
                <select
                  value={newRoomType}
                  onChange={(e) => setNewRoomType(e.target.value)}
                  className="border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                >
                  {ROOM_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min={5}
                  value={newRoomArea}
                  onChange={(e) => setNewRoomArea(Number(e.target.value))}
                  placeholder="Area (m²)"
                  className="border border-slate-300 rounded-lg px-2.5 py-1.5 tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  value={newRoomPeople}
                  onChange={(e) => setNewRoomPeople(Number(e.target.value))}
                  placeholder="People"
                  className="border border-slate-300 rounded-lg px-2.5 py-1.5 tabular-nums"
                />
              </div>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">
                Add Room
              </button>
            </form>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-600">
              Add a building on the left to start creating rooms.
            </div>
          )}

          {activeBuilding && activeFloor && activeRoom && activeRoomStats && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    {activeBuilding.name} · {activeFloor.name}
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">{activeRoom.name}</h2>
                  <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                    Area: {activeRoom.areaSqm} m² · People: {activeRoom.people} · Connected Load: <strong>{activeRoomStats.kw} kW</strong> · Expected:{' '}
                    <strong>{activeRoomStats.kwh.toLocaleString('en-IN')} kWh/mo</strong> (
                    <strong className="text-emerald-700">{fmtInr(activeRoomStats.kwh * Number(workspace.college.tariffPerKwh || 8.5))}/mo</strong>)
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={duplicateRoom}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold border border-slate-300"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Duplicate Room
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateWorkspace((prev) => {
                        const f = prev.buildings.find((b) => b.id === activeBuilding.id)?.floors.find((x) => x.id === activeFloor.id);
                        if (f) f.rooms = f.rooms.filter((r) => r.id !== activeRoom.id);
                        return prev;
                      });
                      setSelectedRoomId(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold border border-red-200"
                  >
                    Delete Room
                  </button>
                </div>
              </div>

              {/* Add Appliance with Auto Usage Frequency Template Dropdown */}
              <form onSubmit={addCatalogAppliance} className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3 text-xs">
                <div className="font-bold text-slate-800">3. Add Appliance &amp; Choose Usage Frequency</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Appliance (with real Wattage)</label>
                    <select
                      value={catalogId}
                      onChange={(e) => onCatalogChange(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                    >
                      {categories.map((cat) => (
                        <optgroup key={cat} label={cat}>
                          {APPLIANCE_CATALOG.filter((a) => a.category === cat).map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name} ({a.watts} W)
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">How Frequently Is It Used? (Auto Template)</label>
                    <select
                      value={freqId}
                      onChange={(e) => onFreqTemplateChange(e.target.value)}
                      className="w-full border border-emerald-300 rounded-lg px-2.5 py-1.5 bg-white font-medium text-slate-900"
                    >
                      {USAGE_FREQUENCY_TEMPLATES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 items-end">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Quantity</label>
                    <input
                      type="number"
                      min={1}
                      value={apQty}
                      onChange={(e) => setApQty(Number(e.target.value))}
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Hours / Day</label>
                    <input
                      type="number"
                      step={0.5}
                      min={0.5}
                      max={24}
                      value={apHours}
                      onChange={(e) => {
                        setApHours(Number(e.target.value));
                        setFreqId('custom');
                      }}
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Days / Month</label>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={apDays}
                      onChange={(e) => {
                        setApDays(Number(e.target.value));
                        setFreqId('custom');
                      }}
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white tabular-nums"
                    />
                  </div>
                  <button type="submit" className="col-span-3 sm:col-span-1 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                    Add to Room
                  </button>
                </div>
              </form>

              {/* Custom Appliance */}
              <details className="rounded-lg border border-slate-200 p-3 bg-white text-xs">
                <summary className="cursor-pointer font-semibold text-slate-700">+ Add a Custom Lab Machine or Appliance</summary>
                <form onSubmit={addCustomAppliance} className="grid grid-cols-2 sm:grid-cols-6 gap-2 mt-3">
                  <input
                    type="text"
                    required
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    placeholder="Machine name"
                    className="col-span-2 border border-slate-300 rounded px-2 py-1.5"
                  />
                  <input
                    type="number"
                    required
                    min={1}
                    value={custWatts}
                    onChange={(e) => setCustWatts(Number(e.target.value))}
                    placeholder="Watts"
                    className="border border-slate-300 rounded px-2 py-1.5 tabular-nums"
                  />
                  <input
                    type="number"
                    required
                    min={1}
                    value={custQty}
                    onChange={(e) => setCustQty(Number(e.target.value))}
                    placeholder="Qty"
                    className="border border-slate-300 rounded px-2 py-1.5 tabular-nums"
                  />
                  <select
                    value={custFreqId}
                    onChange={(e) => onCustFreqChange(e.target.value)}
                    className="col-span-2 border border-slate-300 rounded px-2 py-1.5 bg-white"
                  >
                    {USAGE_FREQUENCY_TEMPLATES.filter((t) => t.id !== 'custom').map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                  <button type="submit" className="col-span-2 sm:col-span-6 px-3 py-1.5 rounded bg-slate-900 text-white font-semibold">
                    Add Custom Machine
                  </button>
                </form>
              </details>

              {/* Appliances Table */}
              {activeRoom.appliances.length === 0 ? (
                <div className="p-4 rounded-lg bg-slate-50 border border-dashed border-slate-300 text-xs text-slate-600 text-center">
                  No appliances in <strong>{activeRoom.name}</strong> yet. Pick an appliance and usage template above.
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="p-2.5">Appliance</th>
                        <th className="p-2.5">Qty × Watts</th>
                        <th className="p-2.5">Usage Frequency (Change Anytime)</th>
                        <th className="p-2.5">Monthly kWh</th>
                        <th className="p-2.5">Est. ₹ / Mo</th>
                        <th className="p-2.5"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {activeRoom.appliances.map((ap) => {
                        const kwh = calcApplianceMonthlyKwh(ap);
                        return (
                          <tr key={ap.id}>
                            <td className="p-2.5 font-semibold text-slate-900">{ap.name}</td>
                            <td className="p-2.5">{ap.qty} × {ap.watts} W</td>
                            <td className="p-2.5">
                              <div className="text-[11px] font-semibold text-slate-700">{ap.frequencyLabel || 'Custom'} ({ap.hoursPerDay}h × {ap.daysPerMonth}d)</div>
                              <select
                                aria-label={`Change frequency for ${ap.name}`}
                                defaultValue=""
                                onChange={(e) => {
                                  if (e.target.value) updateApplianceFrequencyInline(ap.id, e.target.value);
                                  e.target.value = '';
                                }}
                                className="mt-1 border border-slate-200 rounded px-1.5 py-0.5 text-[11px] bg-slate-50 text-slate-700"
                              >
                                <option value="">Switch template...</option>
                                {USAGE_FREQUENCY_TEMPLATES.filter((t) => t.id !== 'custom').map((t) => (
                                  <option key={t.id} value={t.id}>{t.label}</option>
                                ))}
                              </select>
                            </td>
                            <td className="p-2.5 font-semibold">{kwh.toLocaleString('en-IN')} kWh</td>
                            <td className="p-2.5 font-semibold text-emerald-700">
                              {fmtInr(kwh * Number(workspace.college.tariffPerKwh || 8.5))}
                            </td>
                            <td className="p-2.5 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  updateWorkspace((prev) => {
                                    const r = prev.buildings
                                      .find((b) => b.id === activeBuilding.id)
                                      ?.floors.find((f) => f.id === activeFloor.id)
                                      ?.rooms.find((x) => x.id === activeRoom.id);
                                    if (r) r.appliances = r.appliances.filter((a) => a.id !== ap.id);
                                    return prev;
                                  })
                                }
                                className="text-red-600 hover:underline font-semibold"
                              >
                                Remove
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
