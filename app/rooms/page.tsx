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
    return <div className="p-6 text-[14px] text-[#47596b]">Loading rooms &amp; appliances...</div>;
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <nav aria-label="Breadcrumb" className="text-[13px] text-[#47596b] mb-1">
            Home Overview / <span className="text-[#17324d] font-semibold">Buildings, Floors &amp; Rooms</span>
          </nav>
          <h1 className="portal-page-title">Buildings, Floors &amp; Rooms</h1>
          <p className="text-[14px] text-[#47596b] mt-1">
            Tell us what's on each floor, and we'll calculate what it should cost.
          </p>
        </div>
        <div className="text-right bg-white border border-[#d5dce3] rounded-[2px] px-4 py-2.5 tabular-nums">
          <div className="text-[13px] text-[#47596b]">Total Campus Expected Power</div>
          <div className="text-[18px] font-bold text-[#0c5c42]">
            {summary.expectedElecKwh.toLocaleString('en-IN')} kWh/mo · {fmtInr(summary.expectedElecCost)}
          </div>
        </div>
      </div>

      <GuideBanner text='Create your real Buildings, Floors, and Rooms on the left. Then add appliances on the right and pick a Usage Frequency Template (like "Regular Classroom", "Full-Day Lab", or "Always On 24/7") — or type custom hours and days.' />

      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Left Tree: 300px column on desktop */}
        <div className="w-full lg:w-[300px] shrink-0 space-y-5">
          <form onSubmit={addBuilding} className="card-surface p-5 space-y-3">
            <div className="flex items-center gap-2 portal-section-title">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-[2px] bg-[#17324d] text-white text-[12px] font-bold">1</span>
              Add Building / Block
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={newBuildingName}
                onChange={(e) => setNewBuildingName(e.target.value)}
                placeholder="e.g. Science Block, Hostel B"
                className="flex-1 portal-input min-w-0"
              />
              <button type="submit" className="portal-btn-primary shrink-0">
                Add
              </button>
            </div>
          </form>

          <div className="card-surface p-5 space-y-3.5">
            <div className="flex items-center gap-2 portal-section-title">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-[2px] bg-[#17324d] text-white text-[12px] font-bold">2</span>
              Add Floors &amp; Pick a Room
            </div>
            {workspace.buildings.length === 0 ? (
              <div className="p-4 rounded-[2px] border border-dashed border-[#b8c5d1] bg-[#f3f5f7] text-center space-y-2.5">
                <div className="text-[14px] font-bold text-[#17324d]">No rooms yet.</div>
                <p className="text-[13px] text-[#47596b]">Add a building, then add floors and rooms inside it.</p>
                <button
                  type="button"
                  onClick={() => document.querySelector<HTMLInputElement>('input[placeholder*="Science Block"]')?.focus()}
                  className="portal-btn-primary"
                >
                  Add first building →
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {workspace.buildings.map((b) => (
                  <div
                    key={b.id}
                    className={`rounded-[2px] border p-3 space-y-2.5 ${
                      b.id === activeBuilding?.id ? 'border-[#17324d] bg-[#f8fafb]' : 'border-[#d5dce3] bg-white'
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
                        className="text-left text-[14px] font-bold text-[#17324d] hover:underline"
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
                        className="text-[12px] text-[#47596b] hover:text-[#a3342a] font-medium"
                      >
                        Remove
                      </button>
                    </div>
                    <div className="pl-2.5 border-l-2 border-[#d5dce3] space-y-2">
                      {b.floors.map((f) => (
                        <div key={f.id} className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedBuildingId(b.id);
                                setSelectedFloorId(f.id);
                                setSelectedRoomId(null);
                              }}
                              className={`text-[13px] font-semibold ${f.id === activeFloor?.id ? 'text-[#17324d] underline' : 'text-[#47596b]'}`}
                            >
                              {f.name} ({f.rooms.length})
                            </button>
                          </div>
                          <div className="pl-1.5 space-y-1.5">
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
                                  className={`w-full text-left px-2.5 py-2 rounded-[2px] text-[13px] flex items-center justify-between gap-2 border ${
                                    active
                                      ? 'bg-[#17324d] border-[#17324d] text-white font-semibold'
                                      : 'bg-white border-[#d5dce3] text-[#14222f] hover:bg-[#eef2f5]'
                                  }`}
                                >
                                  <span className="truncate">{r.name}</span>
                                  <span className={`text-[12px] tabular-nums shrink-0 ${active ? 'text-[#d5dce3]' : 'text-[#47596b]'}`}>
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
                          className="flex-1 min-w-0 portal-input text-[13px]"
                        />
                        <button
                          type="button"
                          onClick={() => addFloor(b.id)}
                          className="portal-btn-secondary shrink-0 px-2.5 text-[13px]"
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
        <div className="flex-1 min-w-0 w-full space-y-6">
          {activeBuilding && activeFloor ? (
            <form onSubmit={addRoom} className="card-surface p-5 space-y-4">
              <div className="portal-section-title">
                <span className="inline-flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-[2px] bg-[#17324d] text-white text-[12px] font-bold">3</span>
                  <span>
                    Add Room on <span className="text-[#0c5c42]">{activeBuilding.name} → {activeFloor.name}</span>
                  </span>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="Room name (e.g. Lab 201)"
                  className="portal-input w-full"
                />
                <select
                  value={newRoomType}
                  onChange={(e) => setNewRoomType(e.target.value)}
                  className="portal-input w-full"
                >
                  {ROOM_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
                <div className="relative">
                  <input
                    type="number"
                    min={5}
                    value={newRoomArea}
                    onChange={(e) => setNewRoomArea(Number(e.target.value))}
                    placeholder="Area"
                    aria-label="Room area in square meters"
                    className="portal-input w-full tabular-nums pr-11"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12px] font-medium text-[#47596b]">
                    m²
                  </span>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    value={newRoomPeople}
                    onChange={(e) => setNewRoomPeople(Number(e.target.value))}
                    placeholder="Occupancy"
                    aria-label="Number of people"
                    className="portal-input w-full tabular-nums pr-16"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12px] font-medium text-[#47596b]">
                    people
                  </span>
                </div>
              </div>
              <button type="submit" className="portal-btn-primary">
                Add Room
              </button>
            </form>
          ) : (
            <div className="card-surface p-6 text-center text-[14px] text-[#47596b]">
              Add a building on the left to start creating rooms.
            </div>
          )}

          {activeBuilding && activeFloor && activeRoom && activeRoomStats && (
            <div className="card-surface p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#d5dce3] pb-4">
                <div>
                  <div className="text-[13px] font-semibold text-[#47596b]">
                    {activeBuilding.name} · {activeFloor.name}
                  </div>
                  <h2 className="text-[22px] font-bold text-[#17324d] mt-0.5">{activeRoom.name}</h2>
                  <div className="text-[14px] text-[#47596b] mt-1 tabular-nums">
                    Area: {activeRoom.areaSqm} m² · People: {activeRoom.people} · Connected Load: <strong className="text-[#14222f]">{activeRoomStats.kw} kW</strong> · Expected:{' '}
                    <strong className="text-[#14222f]">{activeRoomStats.kwh.toLocaleString('en-IN')} kWh/mo</strong> (
                    <strong className="text-[#0c5c42]">{fmtInr(activeRoomStats.kwh * Number(workspace.college.tariffPerKwh || 8.5))}/mo</strong>)
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={duplicateRoom}
                    className="portal-btn-secondary inline-flex items-center gap-1.5"
                  >
                    <Copy className="w-4 h-4" />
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
                    className="min-h-[40px] px-4 py-2 rounded-[2px] bg-[#fdf2f2] hover:bg-[#fbe5e5] text-[#a3342a] text-[14px] font-semibold border border-[#e6b8b4]"
                  >
                    Delete Room
                  </button>
                </div>
              </div>

              {/* Two appliance forms side by side on desktop */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
                {/* Add Appliance with Auto Usage Frequency Template Dropdown */}
                <form onSubmit={addCatalogAppliance} className="p-4 rounded-[2px] bg-[#f8fafb] border border-[#d5dce3] space-y-3.5">
                  <div className="portal-section-title">3. Add Appliance &amp; Choose Usage Frequency</div>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-[13px] font-semibold text-[#17324d] mb-1">Appliance (with real Wattage)</label>
                      <select
                        value={catalogId}
                        onChange={(e) => onCatalogChange(e.target.value)}
                        className="w-full portal-input"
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
                      <label className="block text-[13px] font-semibold text-[#17324d] mb-1">How Frequently Is It Used? (Auto Template)</label>
                      <select
                        value={freqId}
                        onChange={(e) => onFreqTemplateChange(e.target.value)}
                        className="w-full portal-input font-medium"
                      >
                        {USAGE_FREQUENCY_TEMPLATES.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[13px] font-semibold text-[#17324d] mb-1">Quantity</label>
                      <input
                        type="number"
                        min={1}
                        value={apQty}
                        onChange={(e) => setApQty(Number(e.target.value))}
                        className="w-full portal-input tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[13px] font-semibold text-[#17324d] mb-1">Hours / Day</label>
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
                        className="w-full portal-input tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[13px] font-semibold text-[#17324d] mb-1">Days / Month</label>
                      <input
                        type="number"
                        min={1}
                        max={31}
                        value={apDays}
                        onChange={(e) => {
                          setApDays(Number(e.target.value));
                          setFreqId('custom');
                        }}
                        className="w-full portal-input tabular-nums"
                      />
                    </div>
                  </div>
                  <button type="submit" className="w-full portal-btn-primary">
                    Add to Room
                  </button>
                </form>

                {/* Custom Appliance */}
                <details className="rounded-[2px] border border-[#d5dce3] p-4 bg-[#f8fafb]">
                  <summary className="cursor-pointer portal-section-title">+ Add a Custom Lab Machine or Appliance</summary>
                  <form onSubmit={addCustomAppliance} className="space-y-3 mt-3.5">
                    <input
                      type="text"
                      required
                      value={custName}
                      onChange={(e) => setCustName(e.target.value)}
                      placeholder="Machine name"
                      className="w-full portal-input"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="number"
                        required
                        min={1}
                        value={custWatts}
                        onChange={(e) => setCustWatts(Number(e.target.value))}
                        placeholder="Watts"
                        className="w-full portal-input tabular-nums"
                      />
                      <input
                        type="number"
                        required
                        min={1}
                        value={custQty}
                        onChange={(e) => setCustQty(Number(e.target.value))}
                        placeholder="Qty"
                        className="w-full portal-input tabular-nums"
                      />
                    </div>
                    <select
                      value={custFreqId}
                      onChange={(e) => onCustFreqChange(e.target.value)}
                      className="w-full portal-input"
                    >
                      {USAGE_FREQUENCY_TEMPLATES.filter((t) => t.id !== 'custom').map((t) => (
                        <option key={t.id} value={t.id}>{t.label}</option>
                      ))}
                    </select>
                    <button type="submit" className="w-full portal-btn-primary">
                      Add Custom Machine
                    </button>
                  </form>
                </details>
              </div>

              {/* Appliances Table */}
              {activeRoom.appliances.length === 0 ? (
                <div className="p-5 rounded-[2px] bg-[#f3f5f7] border border-dashed border-[#b8c5d1] text-[14px] text-[#47596b] text-center">
                  No appliances in <strong className="text-[#14222f]">{activeRoom.name}</strong> yet. Pick an appliance and usage template above.
                </div>
              ) : (
                <div className="overflow-x-auto border border-[#d5dce3] rounded-[2px]">
                  <table className="portal-table">
                    <thead>
                      <tr>
                        <th>Appliance</th>
                        <th>Qty × Watts</th>
                        <th>Usage Frequency (Change Anytime)</th>
                        <th>Monthly kWh</th>
                        <th>Est. ₹ / Mo</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {activeRoom.appliances.map((ap) => {
                        const kwh = calcApplianceMonthlyKwh(ap);
                        return (
                          <tr key={ap.id}>
                            <td className="font-semibold text-[#14222f]">{ap.name}</td>
                            <td>{ap.qty} × {ap.watts} W</td>
                            <td>
                              <div className="text-[13px] font-semibold text-[#14222f]">{ap.frequencyLabel || 'Custom'} ({ap.hoursPerDay}h × {ap.daysPerMonth}d)</div>
                              <select
                                aria-label={`Change frequency for ${ap.name}`}
                                defaultValue=""
                                onChange={(e) => {
                                  if (e.target.value) updateApplianceFrequencyInline(ap.id, e.target.value);
                                  e.target.value = '';
                                }}
                                className="mt-1.5 border border-[#b8c5d1] rounded-[2px] px-2 py-1 text-[13px] bg-white text-[#14222f]"
                              >
                                <option value="">Switch template...</option>
                                {USAGE_FREQUENCY_TEMPLATES.filter((t) => t.id !== 'custom').map((t) => (
                                  <option key={t.id} value={t.id}>{t.label}</option>
                                ))}
                              </select>
                            </td>
                            <td className="font-semibold text-[#14222f]">{kwh.toLocaleString('en-IN')} kWh</td>
                            <td className="font-semibold text-[#0c5c42]">
                              {fmtInr(kwh * Number(workspace.college.tariffPerKwh || 8.5))}
                            </td>
                            <td className="text-right">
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
                                className="text-[#a3342a] hover:underline font-semibold text-[13px]"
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
