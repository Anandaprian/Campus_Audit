export interface ApplianceCatalogItem {
  id: string;
  category: string;
  name: string;
  watts: number;
  defaultFreqId: string;
  duty: number;
  note: string;
}

export interface UsageFrequencyTemplate {
  id: string;
  label: string;
  hoursPerDay: number;
  daysPerMonth: number;
  description: string;
}

export interface RoomAppliance {
  id: string;
  catalogId: string;
  name: string;
  watts: number;
  qty: number;
  frequencyLabel: string;
  hoursPerDay: number;
  daysPerMonth: number;
  duty: number;
}

export interface RoomItem {
  id: string;
  name: string;
  type: string;
  areaSqm: number;
  people: number;
  benchmarkRef?: string;
  appliances: RoomAppliance[];
}

export interface FloorItem {
  id: string;
  name: string;
  rooms: RoomItem[];
}

export interface BuildingItem {
  id: string;
  name: string;
  floors: FloorItem[];
}

export interface MonthlyBaselineRecord {
  roomId: string;
  roomName: string;
  periodMonth: string;
  expectedElecKwh: number;
  expectedWaterKl: number;
  expectedWasteKg: number;
  tariffSnapshot: number;
  occupancySnapshot: number;
  operatingDaysSnapshot: number;
  frozenAt: string;
}

export interface BillRecord {
  id: string;
  month: string;
  type: string;
  kwh: number;
  maxDemandKva: number;
  powerFactor: number;
  penaltyInr: number;
  amountInr: number;
  manualEnergyInr?: number | null;
  manualFixedInr?: number | null;
  dieselLiters: number;
  dgHours?: number | null;
  tankerLoads: number;
  totalWaterKl?: number | null;
  rainwaterStpKl?: number | null;
  totalWasteKg?: number | null;
  wasteDisposalRoute?: string;
  solarKwh: number;
  source: string;
  fileName: string;
  evidenceRef?: string;
  createdAt?: string;
  updatedAt?: string;
  isEdited?: boolean;
}

export interface MonthlyLogRecord {
  month: string;
  roomName: string;
  elecKwh: number;
  waterKl: number;
  wasteWetKg: number;
  wasteDryKg: number;
  source: string;
  createdAt?: string;
  updatedAt?: string;
  isEdited?: boolean;
}

export interface CalendarEventRecord {
  id: string;
  month: string;
  type: 'HOLIDAY' | 'EXAM' | 'EVENT';
  title: string;
  days: number;
  scope: string; // 'ALL_CAMPUS' | buildingName | 'Building · Floor' | roomName
  createdAt?: string;
  updatedAt?: string;
  isEdited?: boolean;
}

export interface TaskRecord {
  id: number;
  roomName: string;
  resource: string;
  unit?: string;
  title: string;
  owner: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'VERIFIED';
  baselineMonths?: string[];
  postMonths?: string[];
  beforeValue?: number;
  afterValue?: number | null;
  monthlySavingsInr: number;
  assumptions?: string;
  proofNote: string;
  evidenceFile?: string;
  signedBy: string;
  createdAt?: string;
  updatedAt?: string;
  isEdited?: boolean;
}

export interface TaskMVResult {
  isComputedFromLogs: boolean;
  isShortWindow: boolean;
  baselineMonths: string[];
  postMonths: string[];
  avgRawBefore: number | null;
  avgRawAfter: number | null;
  avgNormBefore: number | null;
  avgNormAfter: number | null;
  rawPct: number | null;
  normPct: number | null;
  occupancyEffectPct: number | null;
  estimatedMonthlySavingsInr: number;
  tariffUsed: number;
  verificationLabel: 'VERIFIED (self-reported)' | 'MANUAL RECORD' | 'PENDING SIGN-OFF' | 'OPEN';
  unit: string;
}

export interface WasteFinding {
  id: string;
  severity: 'HIGH' | 'MEDIUM';
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  confidenceReason: string;
  checksFired: string[];
  historyMonths: number;
  isFrozenBaseline: boolean;
  triggerMonth: string;
  resource: 'ELECTRICITY' | 'WATER' | 'WASTE';
  where: string;
  extraLabel: string;
  shortHeadline?: string;
  shortWhy?: string;
  checkDetails?: Array<{ label: string; detail: string; fired: boolean }>;
  reason: string;
  suggestedTask: string;
  beforeValue: number;
  unit: string;
  estSavingsInr: number;
  assumptions: string;
}

export interface MaintenanceRecord {
  id: number;
  title: string;
  role: string;
  due: string;
  done: boolean;
}

export interface WaLogRecord {
  id: number;
  time: string;
  sender: string;
  message: string;
}

export interface InspectionLogRecord {
  id: number;
  date: string;
  location: string;
  resource: 'ELECTRICITY' | 'WATER' | 'WASTE';
  inspector: string;
  finding: string;
  actionTaken: string;
  evidenceFile?: string;
  createdAt?: string;
}

export interface CampusWorkspace {
  isSynthetic?: boolean;
  college: {
    name: string;
    city: string;
    tariffPerKwh: number;
    sanctionedLoadKva: number;
    dieselRatePerLiter: number;
    waterTankerCost: number;
    setupCompleted: boolean;
  };
  buildings: BuildingItem[];
  bills: BillRecord[];
  monthlyLogs: MonthlyLogRecord[];
  monthlyBaselines?: MonthlyBaselineRecord[];
  calendarEvents?: CalendarEventRecord[];
  tasks: TaskRecord[];
  maintenance: MaintenanceRecord[];
  waLogs: WaLogRecord[];
  inspectionLogs?: InspectionLogRecord[];
}

export const BENCHMARKS_BY_ROOM_TYPE: Record<
  string,
  { waterLpcd: number; wasteKgPerPersonDay: number; euiKwhSqm: number; ref: string }
> = {
  HOSTEL: {
    waterLpcd: 135,
    wasteKgPerPersonDay: 0.35,
    euiKwhSqm: 15,
    ref: 'IS 1172 (135 LPCD) · CPCB 2016 (0.35 kg/p/d) · BEE EUI (15 kWh/m²)',
  },
  CLASSROOM: {
    waterLpcd: 45,
    wasteKgPerPersonDay: 0.12,
    euiKwhSqm: 25,
    ref: 'IS 1172 (45 LPCD) · CPCB 2016 (0.12 kg/p/d) · BEE EUI (25 kWh/m²)',
  },
  LAB: {
    waterLpcd: 45,
    wasteKgPerPersonDay: 0.12,
    euiKwhSqm: 25,
    ref: 'IS 1172 (45 LPCD) · CPCB 2016 (0.12 kg/p/d) · BEE EUI (25 kWh/m²)',
  },
  CANTEEN: {
    waterLpcd: 70,
    wasteKgPerPersonDay: 0.2,
    euiKwhSqm: 25,
    ref: 'CPHEEO (70 LPCD) · CPCB 2016 (0.20 kg/p/d) · BEE EUI (25 kWh/m²)',
  },
  OFFICE: {
    waterLpcd: 45,
    wasteKgPerPersonDay: 0.1,
    euiKwhSqm: 20,
    ref: 'CPHEEO (45 LPCD) · CPCB 2016 (0.10 kg/p/d) · BEE EUI (20 kWh/m²)',
  },
  LIBRARY: {
    waterLpcd: 35,
    wasteKgPerPersonDay: 0.1,
    euiKwhSqm: 20,
    ref: 'CPHEEO (35 LPCD) · CPCB 2016 (0.10 kg/p/d) · BEE EUI (20 kWh/m²)',
  },
  COMMON: {
    waterLpcd: 30,
    wasteKgPerPersonDay: 0.1,
    euiKwhSqm: 15,
    ref: 'IS 1172 / BEE Academic Standard (15 kWh/m²)',
  },
};

export function getRoomBenchmark(roomType: string) {
  return BENCHMARKS_BY_ROOM_TYPE[roomType] || BENCHMARKS_BY_ROOM_TYPE.CLASSROOM;
}

export const USAGE_FREQUENCY_TEMPLATES: UsageFrequencyTemplate[] = [
  { id: 'regular_class', label: 'Regular Classroom (6 hrs/day · 22 days/mo)', hoursPerDay: 6, daysPerMonth: 22, description: 'Normal Monday-Friday lecture hours' },
  { id: 'full_day_lab', label: 'Full-Day Lab / Office (8 hrs/day · 22 days/mo)', hoursPerDay: 8, daysPerMonth: 22, description: 'Computer labs, library, admin offices' },
  { id: 'half_day_lab', label: 'Half-Day / Alternate Lab (4 hrs/day · 15 days/mo)', hoursPerDay: 4, daysPerMonth: 15, description: 'Practical labs used on alternate days' },
  { id: 'occasional_hall', label: 'Occasional / Seminar Hall (3 hrs/day · 8 days/mo)', hoursPerDay: 3, daysPerMonth: 8, description: 'Auditoriums, seminar halls, guest rooms' },
  { id: 'hostel_daily', label: 'Hostel Daily Use (10 hrs/day · 30 days/mo)', hoursPerDay: 10, daysPerMonth: 30, description: 'Hostel rooms, fans, lights, water coolers' },
  { id: 'night_outdoor', label: 'Night-Only / Street Light (11 hrs/day · 30 days/mo)', hoursPerDay: 11, daysPerMonth: 30, description: '6 PM to 5 AM campus outdoor lighting' },
  { id: 'always_24x7', label: 'Always On — 24/7 (24 hrs/day · 30 days/mo)', hoursPerDay: 24, daysPerMonth: 30, description: 'Servers, Wi-Fi switches, canteen freezers' },
  { id: 'custom', label: 'Custom Schedule (type your own hours & days)', hoursPerDay: 6, daysPerMonth: 22, description: 'Enter exact hours per day and days per month' },
];

export const APPLIANCE_CATALOG: ApplianceCatalogItem[] = [
  { id: 'ac_split_15', category: 'Cooling & Air', name: '1.5 Ton Split AC', watts: 1500, defaultFreqId: 'regular_class', duty: 0.72, note: 'Compressor cycles ~72% of runtime' },
  { id: 'ac_split_20', category: 'Cooling & Air', name: '2.0 Ton Split AC', watts: 2000, defaultFreqId: 'full_day_lab', duty: 0.72, note: 'Large seminar hall or lab AC' },
  { id: 'ac_window_15', category: 'Cooling & Air', name: 'Window AC (1.5 Ton)', watts: 1800, defaultFreqId: 'full_day_lab', duty: 0.75, note: 'Older staff room / lab window unit' },
  { id: 'fan_ceiling', category: 'Cooling & Air', name: 'Standard Ceiling Fan', watts: 75, defaultFreqId: 'regular_class', duty: 1.0, note: 'Regular induction motor fan' },
  { id: 'fan_bldc', category: 'Cooling & Air', name: 'BLDC Energy-Saver Fan', watts: 32, defaultFreqId: 'regular_class', duty: 1.0, note: 'Saves ~55% vs standard ceiling fan' },
  { id: 'fan_exhaust', category: 'Cooling & Air', name: 'Exhaust Fan (Washroom / Lab)', watts: 50, defaultFreqId: 'full_day_lab', duty: 1.0, note: 'Continuous ventilation' },
  { id: 'water_cooler', category: 'Cooling & Air', name: 'Drinking Water Cooler (RO + Chiller)', watts: 500, defaultFreqId: 'hostel_daily', duty: 0.45, note: 'Compressor runs ~45% of day' },
  { id: 'led_tube', category: 'Lighting', name: 'LED Tube Light (4 ft)', watts: 20, defaultFreqId: 'regular_class', duty: 1.0, note: 'Modern energy-efficient tube' },
  { id: 'fluor_tube', category: 'Lighting', name: 'Old Fluorescent Tube + Choke', watts: 40, defaultFreqId: 'regular_class', duty: 1.0, note: 'Uses 2x power of LED tube' },
  { id: 'led_bulb', category: 'Lighting', name: 'LED Bulb (9W)', watts: 9, defaultFreqId: 'hostel_daily', duty: 1.0, note: 'Hostel rooms & corridors' },
  { id: 'street_light', category: 'Lighting', name: 'Campus LED Street Light', watts: 100, defaultFreqId: 'night_outdoor', duty: 1.0, note: '6 PM to 5 AM outdoor lighting' },
  { id: 'desktop_pc', category: 'Classrooms & Labs', name: 'Desktop Computer + Monitor', watts: 200, defaultFreqId: 'full_day_lab', duty: 0.85, note: 'Standard college lab PC' },
  { id: 'laptop_chg', category: 'Classrooms & Labs', name: 'Laptop Charger', watts: 65, defaultFreqId: 'regular_class', duty: 0.7, note: 'Average charging draw' },
  { id: 'projector', category: 'Classrooms & Labs', name: 'Classroom Projector / Smart Board', watts: 250, defaultFreqId: 'half_day_lab', duty: 1.0, note: 'Teaching hours only' },
  { id: 'server_rack', category: 'Classrooms & Labs', name: 'Lab / Campus Server Rack', watts: 800, defaultFreqId: 'always_24x7', duty: 0.9, note: 'Runs 24/7 continuously' },
  { id: 'printer_copier', category: 'Classrooms & Labs', name: 'Heavy Printer / Photocopier', watts: 600, defaultFreqId: 'half_day_lab', duty: 0.4, note: 'Active + standby average' },
  { id: 'lab_equip', category: 'Classrooms & Labs', name: 'Heavy Lab Equipment / Motor / Oven', watts: 1200, defaultFreqId: 'half_day_lab', duty: 0.75, note: 'Mech / EEE / Chem lab bench' },
  { id: 'borewell_pump', category: 'Campus Utilities', name: 'Borewell / Overhead Sump Pump (3 HP)', watts: 2200, defaultFreqId: 'half_day_lab', duty: 1.0, note: 'Daily water pumping' },
  { id: 'elevator', category: 'Campus Utilities', name: 'Building Lift / Elevator', watts: 5500, defaultFreqId: 'full_day_lab', duty: 0.35, note: 'Intermittent trip load' },
  { id: 'canteen_freezer', category: 'Campus Utilities', name: 'Canteen Deep Freezer / Fridge', watts: 350, defaultFreqId: 'always_24x7', duty: 0.5, note: '24/7 with thermostat cycling' },
  { id: 'wifi_switch', category: 'Campus Utilities', name: 'Wi-Fi Router / Network Switch', watts: 25, defaultFreqId: 'always_24x7', duty: 1.0, note: 'Always-on campus network' },
];

export const ROOM_TYPES = [
  { value: 'CLASSROOM', label: 'Classroom', waterLitersPerPersonDay: 45 },
  { value: 'LAB', label: 'Computer / Science Lab', waterLitersPerPersonDay: 45 },
  { value: 'HOSTEL', label: 'Hostel Room / Wing', waterLitersPerPersonDay: 135 },
  { value: 'OFFICE', label: 'Staff / Admin Office', waterLitersPerPersonDay: 45 },
  { value: 'LIBRARY', label: 'Library / Reading Hall', waterLitersPerPersonDay: 35 },
  { value: 'CANTEEN', label: 'Canteen / Mess', waterLitersPerPersonDay: 70 },
  { value: 'COMMON', label: 'Corridor / Washroom / Utility', waterLitersPerPersonDay: 30 },
];

export function nowIsoTimestamp(): string {
  return new Date().toISOString().slice(0, 16).replace('T', ' ');
}

export function calcApplianceMonthlyKwh(ap: RoomAppliance): number {
  const duty = ap.duty != null ? Number(ap.duty) : 1.0;
  return Math.round(((Number(ap.watts) * Number(ap.qty) * Number(ap.hoursPerDay) * Number(ap.daysPerMonth) * duty) / 1000) * 10) / 10;
}

export function calcRoomStats(room: RoomItem) {
  const kwh = room.appliances.reduce((s, a) => s + calcApplianceMonthlyKwh(a), 0);
  const kw = room.appliances.reduce((s, a) => s + (Number(a.watts) * Number(a.qty)) / 1000, 0);
  const bm = getRoomBenchmark(room.type);
  const days = room.type === 'HOSTEL' ? 30 : 22;
  const expectedWaterKl = Math.round(((Number(room.people || 0) * bm.waterLpcd * days) / 1000) * 10) / 10;
  const expectedWasteKg = Math.round(Number(room.people || 0) * bm.wasteKgPerPersonDay * days);
  const people = Math.max(Number(room.people || 0), 0);
  const area = Math.max(Number(room.areaSqm || 0), 0);
  return {
    kwh: Math.round(kwh * 10) / 10,
    kw: Math.round(kw * 100) / 100,
    kwhPerPerson: people > 0 ? Math.round((kwh / people) * 10) / 10 : 0,
    kwhPerSqm: area > 0 ? Math.round((kwh / area) * 10) / 10 : 0,
    waterLitersPerPersonDay: bm.waterLpcd,
    expectedWaterKl,
    expectedWasteKg,
    wasteKgPerPersonMo: people > 0 ? Math.round((expectedWasteKg / people) * 10) / 10 : 0,
    operatingDays: days,
    benchmarkRef: room.benchmarkRef || bm.ref,
  };
}

// FIX 2.1: Floor-level calendar scope matching (ALL_CAMPUS, Building, Building · Floor, Floor, Room)
export function getCalendarAdjustment(
  workspace: CampusWorkspace,
  month: string,
  target?: { buildingName?: string; floorName?: string; roomName?: string; roomType?: string }
): { multiplier: number; note: string } {
  const events = (workspace.calendarEvents || []).filter((e) => e.month === month);
  if (events.length === 0) return { multiplier: 1.0, note: '' };

  let mult = 1.0;
  const notes: string[] = [];
  const bName = (target?.buildingName || '').toLowerCase();
  const fName = (target?.floorName || '').toLowerCase();
  const rName = (target?.roomName || '').toLowerCase();
  const bfName = bName && fName ? `${bName} · ${fName}` : '';
  const combined = `${bName} ${fName} ${rName}`.trim();

  events.forEach((ev) => {
    const scopeLower = (ev.scope || 'ALL_CAMPUS').toLowerCase().trim();
    const applies =
      scopeLower === 'all_campus' ||
      !combined ||
      scopeLower === bName ||
      scopeLower === bfName ||
      scopeLower === fName ||
      scopeLower === rName ||
      (bfName && bfName === scopeLower) ||
      (rName && rName === scopeLower);

    if (!applies) return;

    const days = Math.max(Number(ev.days || 1), 1);
    if (ev.type === 'HOLIDAY') {
      const factor = target?.roomType === 'HOSTEL' ? 0.4 : 1.0;
      const drop = Math.min(0.45, (days / 22) * factor);
      mult -= drop;
      notes.push(`-${Math.round(drop * 100)}% (${ev.title}, ${days}d holiday)`);
    } else if (ev.type === 'EVENT') {
      const bump = Math.min(0.35, (days / 22) * 1.4);
      mult += bump;
      notes.push(`+${Math.round(bump * 100)}% (${ev.title}, ${days}d event)`);
    } else if (ev.type === 'EXAM') {
      const bump = Math.min(0.2, (days / 22) * 0.7);
      mult += bump;
      notes.push(`+${Math.round(bump * 100)}% (${ev.title}, ${days}d exam)`);
    }
  });

  return {
    multiplier: Math.max(0.5, Math.round(mult * 100) / 100),
    note: notes.join('; '),
  };
}

// FIX 1.2: Freeze baselines per month (never overwrites existing frozen baseline for room+month)
export function freezeMonthBaselines(workspace: CampusWorkspace, periodMonth: string): CampusWorkspace {
  if (!periodMonth) return workspace;
  if (!workspace.monthlyBaselines) workspace.monthlyBaselines = [];
  const existing = new Set(workspace.monthlyBaselines.map((b) => `${b.roomId}::${b.periodMonth}`));
  const rooms = getAllRooms(workspace);
  const now = nowIsoTimestamp();
  rooms.forEach(({ room, stats }) => {
    const key = `${room.id}::${periodMonth}`;
    if (!existing.has(key)) {
      workspace.monthlyBaselines!.push({
        roomId: room.id,
        roomName: room.name,
        periodMonth,
        expectedElecKwh: stats.kwh,
        expectedWaterKl: stats.expectedWaterKl,
        expectedWasteKg: stats.expectedWasteKg,
        tariffSnapshot: Number(workspace.college.tariffPerKwh || 8.5),
        occupancySnapshot: Number(room.people || 0),
        operatingDaysSnapshot: stats.operatingDays,
        frozenAt: now,
      });
      existing.add(key);
    }
  });
  return workspace;
}

export function getRoomBaselineForMonth(
  workspace: CampusWorkspace,
  room: RoomItem,
  periodMonth: string
): {
  expectedElecKwh: number;
  expectedWaterKl: number;
  expectedWasteKg: number;
  occupancySnapshot: number;
  operatingDaysSnapshot: number;
  tariffSnapshot: number;
  isFrozen: boolean;
} {
  const frozen = (workspace.monthlyBaselines || []).find(
    (b) => (b.roomId === room.id || b.roomName.toLowerCase() === room.name.toLowerCase()) && b.periodMonth === periodMonth
  );
  if (frozen) {
    return {
      expectedElecKwh: frozen.expectedElecKwh,
      expectedWaterKl: frozen.expectedWaterKl,
      expectedWasteKg: frozen.expectedWasteKg,
      occupancySnapshot: frozen.occupancySnapshot || room.people,
      operatingDaysSnapshot: frozen.operatingDaysSnapshot || (room.type === 'HOSTEL' ? 30 : 22),
      tariffSnapshot: frozen.tariffSnapshot || workspace.college.tariffPerKwh || 8.5,
      isFrozen: true,
    };
  }
  const live = calcRoomStats(room);
  return {
    expectedElecKwh: live.kwh,
    expectedWaterKl: live.expectedWaterKl,
    expectedWasteKg: live.expectedWasteKg,
    occupancySnapshot: room.people,
    operatingDaysSnapshot: live.operatingDays,
    tariffSnapshot: workspace.college.tariffPerKwh || 8.5,
    isFrozen: false,
  };
}

export function getCampusBaselineForMonth(workspace: CampusWorkspace, periodMonth: string) {
  const rooms = getAllRooms(workspace);
  let elec = 0;
  let water = 0;
  let waste = 0;
  let frozenCount = 0;
  rooms.forEach(({ room }) => {
    const b = getRoomBaselineForMonth(workspace, room, periodMonth);
    elec += b.expectedElecKwh;
    water += b.expectedWaterKl;
    waste += b.expectedWasteKg;
    if (b.isFrozen) frozenCount++;
  });
  return {
    expectedElecKwh: Math.round(elec),
    expectedWaterKl: Math.round(water * 10) / 10,
    expectedWasteKg: Math.round(waste),
    allFrozen: rooms.length > 0 && frozenCount === rooms.length,
    anyFrozen: frozenCount > 0,
  };
}

// FIX 2.4: Bill split uses manual components if entered, else marks as estimated
export function splitBillCharges(bill: BillRecord, tariffPerKwh: number) {
  const hasManual =
    typeof bill.manualEnergyInr === 'number' &&
    bill.manualEnergyInr >= 0 &&
    typeof bill.manualFixedInr === 'number' &&
    bill.manualFixedInr >= 0;
  const penaltyInr = Math.round(Number(bill.penaltyInr || 0));
  const totalAmount = Math.round(Number(bill.amountInr || 0));
  if (hasManual) {
    return {
      energyChargeInr: Math.round(bill.manualEnergyInr!),
      demandFixedInr: Math.round(bill.manualFixedInr!),
      penaltyInr,
      totalAmount,
      isEstimated: false,
    };
  }
  const energyChargeInr = Math.round(Number(bill.kwh || 0) * Number(tariffPerKwh || 8.5));
  const demandFixedInr = Math.max(0, totalAmount - energyChargeInr - penaltyInr);
  return { energyChargeInr, demandFixedInr, penaltyInr, totalAmount, isEstimated: true };
}

export function getAllRooms(workspace: CampusWorkspace) {
  const list: Array<{ building: BuildingItem; floor: FloorItem; room: RoomItem; stats: ReturnType<typeof calcRoomStats> }> = [];
  workspace.buildings.forEach((b) => {
    b.floors.forEach((f) => {
      f.rooms.forEach((r) => {
        list.push({ building: b, floor: f, room: r, stats: calcRoomStats(r) });
      });
    });
  });
  return list;
}

export function getCampusSummary(workspace: CampusWorkspace) {
  const rooms = getAllRooms(workspace);
  const expectedElecKwh = Math.round(rooms.reduce((s, x) => s + x.stats.kwh, 0));
  const connectedKw = Math.round(rooms.reduce((s, x) => s + x.stats.kw, 0) * 100) / 100;
  const expectedWaterKl = Math.round(rooms.reduce((s, x) => s + x.stats.expectedWaterKl, 0) * 10) / 10;
  const expectedWasteKg = Math.round(rooms.reduce((s, x) => s + x.stats.expectedWasteKg, 0));
  const totalPeople = rooms.reduce((s, x) => s + Number(x.room.people || 0), 0);
  const totalArea = rooms.reduce((s, x) => s + Number(x.room.areaSqm || 0), 0);
  const totalFloors = workspace.buildings.reduce((s, b) => s + b.floors.length, 0);
  const totalAppliances = rooms.reduce((s, x) => x.room.appliances.reduce((a, b) => a + Number(b.qty || 0), 0) + s, 0);

  const sortedBills = [...workspace.bills].sort((a, b) => a.month.localeCompare(b.month));
  const latestBill = sortedBills[sortedBills.length - 1] || null;
  const totalPenalties = sortedBills.reduce((s, b) => s + Number(b.penaltyInr || 0), 0);
  const latestSpend = latestBill
    ? Math.round(
        Number(latestBill.amountInr || 0) +
          Number(latestBill.dieselLiters || 0) * Number(workspace.college.dieselRatePerLiter || 94) +
          Number(latestBill.tankerLoads || 0) * Number(workspace.college.waterTankerCost || 1200)
      )
    : 0;
  const verifiedSavings = workspace.tasks
    .filter((t) => t.status === 'VERIFIED')
    .reduce((s, t) => s + Number(t.monthlySavingsInr || 0), 0);
  const openTasksCount = workspace.tasks.filter((t) => t.status !== 'VERIFIED').length;

  const latestLogMonth = workspace.monthlyLogs.reduce((m, l) => (l.month > m ? l.month : m), '');
  const latestLogs = latestLogMonth ? workspace.monthlyLogs.filter((l) => l.month === latestLogMonth) : [];
  const latestWetKg = latestLogs.reduce((s, l) => s + Number(l.wasteWetKg || 0), 0);
  const latestDryKg = latestLogs.reduce((s, l) => s + Number(l.wasteDryKg || 0), 0);
  const latestWaterKl = latestLogs.reduce((s, l) => s + Number(l.waterKl || 0), 0);

  return {
    rooms,
    buildingCount: workspace.buildings.length,
    floorCount: totalFloors,
    roomCount: rooms.length,
    totalAppliances,
    totalPeople,
    totalArea,
    connectedKw,
    expectedElecKwh,
    expectedElecCost: Math.round(expectedElecKwh * Number(workspace.college.tariffPerKwh || 8.5)),
    expectedWaterKl,
    expectedWasteKg,
    sortedBills,
    latestBill,
    latestSpend,
    totalPenalties,
    verifiedSavings,
    openTasksCount,
    latestLogMonth,
    latestWetKg,
    latestDryKg,
    latestWaterKl,
  };
}

export function fmtInr(n: number): string {
  return '₹' + Math.round(Number(n || 0)).toLocaleString('en-IN');
}

export function extractBillFieldsFromText(text: string, fileName: string, tariffPerKwh = 8.5) {
  const clean = String(text || '');
  const findNum = (patterns: RegExp[]) => {
    for (const p of patterns) {
      const m = clean.match(p);
      if (m && m[1]) {
        const val = Number(String(m[1]).replace(/,/g, ''));
        if (Number.isFinite(val)) return val;
      }
    }
    return null;
  };

  const kwh = findNum([
    /(?:total\s*units|units\s*consumed|kwh\s*consumed|consumption|billed\s*units)[^\d]{0,20}([\d,]+(?:\.\d+)?)/i,
    /([\d,]+(?:\.\d+)?)\s*kwh/i,
  ]);
  const maxDemand = findNum([
    /(?:max(?:imum)?\s*demand|recorded\s*md|md\s*kva|peak\s*demand)[^\d]{0,20}([\d,]+(?:\.\d+)?)/i,
    /([\d,]+(?:\.\d+)?)\s*kva/i,
  ]);
  const pf = findNum([/(?:power\s*factor|avg\.?\s*pf|\bpf\b)[^\d]{0,15}(0\.\d{2,3}|1\.00?)/i]);
  const penalty = findNum([/(?:pf\s*penalty|low\s*pf\s*charges?|penalty|excess\s*demand\s*charge)[^\d]{0,20}(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d+)?)/i]);
  const amount = findNum([/(?:net\s*amount\s*payable|total\s*bill\s*amount|amount\s*payable|grand\s*total|net\s*payable)[^\d]{0,20}(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d+)?)/i]);
  const monthMatch = clean.match(/(20\d{2}[-/]\d{2})/) || fileName.match(/(20\d{2}[-_]\d{2})/);
  const foundCount = [kwh, maxDemand, pf, amount].filter((v) => v !== null).length;
  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  return {
    month: monthMatch ? monthMatch[1].replace(/[_/]/g, '-') : defaultMonth,
    kwh: kwh ?? 0,
    maxDemandKva: maxDemand ?? 0,
    powerFactor: pf ?? 0.95,
    penaltyInr: penalty ?? 0,
    amountInr: amount ?? (kwh ? Math.round(kwh * tariffPerKwh) : 0),
    dieselLiters: 0,
    tankerLoads: 0,
    solarKwh: 0,
    foundCount,
  };
}

function median(vals: number[]): number {
  if (vals.length === 0) return 0;
  const s = [...vals].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

// FIX 1.3: Compute M&V from month arrays (raw vs normalized vs occupancy/calendar effect)
export function computeTaskMV(workspace: CampusWorkspace, task: TaskRecord): TaskMVResult {
  const unit = task.unit || (task.resource === 'WATER' ? 'kL/mo' : task.resource === 'WASTE' ? 'kg/mo' : 'kWh/mo');
  const tariff = Number(workspace.college.tariffPerKwh || 8.5);
  const tankerCost = Number(workspace.college.waterTankerCost || 1200);
  const baseMonths = task.baselineMonths || [];
  const postMonths = task.postMonths || [];

  const roomMatch = getAllRooms(workspace).find(
    (x) =>
      x.room.name.toLowerCase() === task.roomName.toLowerCase() ||
      task.roomName.toLowerCase().includes(x.room.name.toLowerCase())
  );

  const metricForLog = (l: MonthlyLogRecord) =>
    task.resource === 'WATER'
      ? Number(l.waterKl || 0)
      : task.resource === 'WASTE'
        ? Number(l.wasteWetKg || 0) + Number(l.wasteDryKg || 0)
        : Number(l.elecKwh || 0);

  const calcAvg = (months: string[]) => {
    const rawVals: number[] = [];
    const normVals: number[] = [];
    months.forEach((m) => {
      const log = workspace.monthlyLogs.find(
        (l) =>
          l.month === m &&
          (l.roomName.toLowerCase() === task.roomName.toLowerCase() ||
            (roomMatch && l.roomName.toLowerCase() === roomMatch.room.name.toLowerCase()))
      );
      if (log) {
        const val = metricForLog(log);
        rawVals.push(val);
        const bl = roomMatch ? getRoomBaselineForMonth(workspace, roomMatch.room, m) : null;
        const occ = Math.max(bl?.occupancySnapshot || roomMatch?.room.people || 1, 1);
        normVals.push(val / occ);
      }
    });
    if (rawVals.length === 0) return null;
    const rawAvg = rawVals.reduce((s, v) => s + v, 0) / rawVals.length;
    const normAvg = normVals.reduce((s, v) => s + v, 0) / normVals.length;
    return { rawAvg: Math.round(rawAvg * 10) / 10, normAvg: Math.round(normAvg * 100) / 100 };
  };

  const before = baseMonths.length > 0 ? calcAvg(baseMonths) : null;
  const after = postMonths.length > 0 ? calcAvg(postMonths) : null;

  if (before && after && before.rawAvg > 0 && before.normAvg > 0) {
    const rawPct = Math.round(((after.rawAvg - before.rawAvg) / before.rawAvg) * 100);
    const normPct = Math.round(((after.normAvg - before.normAvg) / before.normAvg) * 100);
    const occupancyEffectPct = rawPct - normPct;
    const delta = Math.max(0, before.rawAvg - after.rawAvg);
    const estInr =
      task.resource === 'ELECTRICITY'
        ? Math.round(delta * tariff)
        : task.resource === 'WATER'
          ? Math.round((delta / 12) * tankerCost)
          : Math.round(delta * 12);

    return {
      isComputedFromLogs: true,
      isShortWindow: baseMonths.length < 2 || postMonths.length < 2,
      baselineMonths: baseMonths,
      postMonths,
      avgRawBefore: before.rawAvg,
      avgRawAfter: after.rawAvg,
      avgNormBefore: before.normAvg,
      avgNormAfter: after.normAvg,
      rawPct,
      normPct,
      occupancyEffectPct,
      estimatedMonthlySavingsInr: estInr,
      tariffUsed: tariff,
      verificationLabel:
        task.status === 'VERIFIED'
          ? task.signedBy && task.signedBy.trim() && task.signedBy.trim().toLowerCase() !== 'not yet signed'
            ? 'VERIFIED (self-reported)'
            : 'PENDING SIGN-OFF'
          : 'OPEN',
      unit,
    };
  }

  // Fallback for manually recorded tasks — NEVER show "VERIFIED"
  const rawPct =
    task.beforeValue && typeof task.afterValue === 'number' && task.beforeValue > 0
      ? Math.round(((task.afterValue - task.beforeValue) / task.beforeValue) * 100)
      : null;

  return {
    isComputedFromLogs: false,
    isShortWindow: true,
    baselineMonths: baseMonths,
    postMonths,
    avgRawBefore: task.beforeValue ?? null,
    avgRawAfter: typeof task.afterValue === 'number' ? task.afterValue : null,
    avgNormBefore: null,
    avgNormAfter: null,
    rawPct,
    normPct: null,
    occupancyEffectPct: null,
    estimatedMonthlySavingsInr: Number(task.monthlySavingsInr || 0),
    tariffUsed: tariff,
    verificationLabel: typeof task.afterValue === 'number' || task.status === 'VERIFIED' ? 'MANUAL RECORD' : 'OPEN',
    unit,
  };
}

// FIX 1.1, 1.2, 2.2, 2.3: Real 3-Way Check (Expected + Trend + Benchmark) + Frozen Baselines + Honest Fallbacks
export function detectWasteFindings(workspace: CampusWorkspace, summary: ReturnType<typeof getCampusSummary>, options?: { ignoreRoomLogs?: boolean }): WasteFinding[] {
  const findings: WasteFinding[] = [];
  const roomLookup = new Map(summary.rooms.map((x) => [x.room.name.toLowerCase(), x]));
  const tariff = Number(workspace.college.tariffPerKwh || 8.5);
  const tankerCost = Number(workspace.college.waterTankerCost || 1200);

  const computeConfidence = (checksFired: string[], historyMonths: number): 'HIGH' | 'MEDIUM' | 'LOW' => {
    if (historyMonths <= 1) return 'LOW';
    if (checksFired.length >= 2 && historyMonths >= 3) return 'HIGH';
    return 'MEDIUM';
  };

  // 1. ELECTRICITY — Bill-level PF Penalty
  const latestFineBill = [...summary.sortedBills].reverse().find((b) => Number(b.penaltyInr) > 0 || Number(b.powerFactor) < 0.9);
  if (latestFineBill) {
    const billHist = summary.sortedBills.length;
    findings.push({
      id: 'find_pf_' + latestFineBill.month,
      severity: 'HIGH',
      confidence: billHist >= 3 ? 'HIGH' : billHist === 2 ? 'MEDIUM' : 'LOW',
      confidenceReason: 'direct EB bill + PF limit',
      checksFired: ['direct EB bill', 'PF < 0.90'],
      historyMonths: billHist,
      isFrozenBaseline: true,
      triggerMonth: latestFineBill.month,
      resource: 'ELECTRICITY',
      where: `Main HT Meter (${latestFineBill.month})`,
      extraLabel: `${fmtInr(latestFineBill.penaltyInr)} avoidable EB fine`,
      reason: `Power Factor dropped to ${latestFineBill.powerFactor} (below 0.90 EB limit) on ${latestFineBill.month} bill. Usually caused by an unserviced capacitor bank.`,
      suggestedTask: 'Service HT capacitor bank to raise Power Factor above 0.95',
      beforeValue: Number(latestFineBill.kwh || 0),
      unit: 'kWh/mo',
      estSavingsInr: Number(latestFineBill.penaltyInr || 12000),
      assumptions: `Direct penalty on ${latestFineBill.month} EB bill (${fmtInr(latestFineBill.penaltyInr)}) at PF ${latestFineBill.powerFactor}.`,
    });
  }

  // Group logs by room sorted by month (skip when testing total-only fallback)
  const logsByRoom = new Map<string, MonthlyLogRecord[]>();
  if (!options?.ignoreRoomLogs) {
  workspace.monthlyLogs.forEach((l) => {
    const key = l.roomName.toLowerCase();
    if (!logsByRoom.has(key)) logsByRoom.set(key, []);
    logsByRoom.get(key)!.push(l);
  });
  logsByRoom.forEach((arr) => arr.sort((a, b) => a.month.localeCompare(b.month)));
  }

  let elecSubmeterFound = false;
  let waterSubmeterFound = false;
  let wasteSubmeterFound = false;

  logsByRoom.forEach((roomLogs, key) => {
    const match = roomLookup.get(key);
    if (!match || roomLogs.length === 0) return;

    const bm = getRoomBenchmark(match.room.type);

    // --- A. ELECTRICITY 3-WAY CHECK (use peak spike month or latest) ---
    const elecLog = [...roomLogs].sort((a, b) => Number(b.elecKwh) - Number(a.elecKwh))[0];
    if (elecLog && Number(elecLog.elecKwh) > 0) {
      const idx = roomLogs.findIndex((l) => l.month === elecLog.month);
      const priorLogs = roomLogs.slice(Math.max(0, idx - 3), idx).filter((l) => Number(l.elecKwh) > 0);
      const historyMonths = roomLogs.filter((l) => Number(l.elecKwh) > 0).length;

      const bl = getRoomBaselineForMonth(workspace, match.room, elecLog.month);
      const cal = getCalendarAdjustment(workspace, elecLog.month, {
        buildingName: match.building.name,
        floorName: match.floor.name,
        roomName: match.room.name,
        roomType: match.room.type,
      });
      const expected = Math.round(bl.expectedElecKwh * cal.multiplier);
      const actual = Number(elecLog.elecKwh);

      const checks: string[] = [];
      const parts: string[] = [`Actual ${actual.toLocaleString('en-IN')} kWh.`];

      if (expected > 0 && actual > expected * 1.12) {
        const pct = Math.round(((actual - expected) / expected) * 100);
        checks.push('sub-meter');
        parts.push(`Expected ${expected.toLocaleString('en-IN')} kWh (+${pct}%${cal.note ? ', ' + cal.note : ''}).`);
      }

      if (priorLogs.length >= 2) {
        const med = Math.round(median(priorLogs.map((l) => Number(l.elecKwh))));
        if (med > 0 && actual > med * 1.2) {
          const pct = Math.round(((actual - med) / med) * 100);
          checks.push('trend');
          parts.push(`3-month median ${med.toLocaleString('en-IN')} kWh (+${pct}%).`);
        }
      } else {
        parts.push('Trend check: insufficient history (<2 prior months).');
      }

      const area = Math.max(Number(match.room.areaSqm || 0), 1);
      const eui = Math.round((actual / area) * 10) / 10;
      if (eui > bm.euiKwhSqm * 1.2) {
        checks.push('benchmark');
        parts.push(`Benchmark EUI ${eui} kWh/m² vs ${bm.euiKwhSqm} target (${bm.ref}).`);
      }

      if (checks.length > 0 && expected > 0 && actual > expected * 1.12) {
        elecSubmeterFound = true;
        const extra = Math.round(actual - expected);
        const pct = Math.round((extra / expected) * 100);
        const conf = computeConfidence(checks, historyMonths);
        const agreeNote = checks.length === 3 ? 'All three checks agree.' : checks.length === 2 ? 'Two independent checks agree.' : 'Single check fired — verify on site.';
        const medVal = priorLogs.length >= 2 ? Math.round(median(priorLogs.map((l) => Number(l.elecKwh)))) : null;
        findings.push({
          id: 'find_elec_' + match.room.id,
          severity: checks.length >= 2 ? 'HIGH' : 'MEDIUM',
          confidence: conf,
          confidenceReason: historyMonths <= 1 ? '1-month history' : checks.join(' + '),
          checksFired: checks,
          historyMonths,
          isFrozenBaseline: bl.isFrozen,
          triggerMonth: elecLog.month,
          resource: 'ELECTRICITY',
          where: `${match.room.name} (${match.building.name} · ${match.floor.name} · ${elecLog.month})`,
          extraLabel: `+${extra.toLocaleString('en-IN')} kWh (+${pct}% · ~${fmtInr(extra * bl.tariffSnapshot)}/mo)`,
          shortHeadline: `${match.room.name} — +${pct}% above expected`,
          shortWhy: `used ${actual.toLocaleString('en-IN')} kWh vs ${expected.toLocaleString('en-IN')} kWh expected`,
          checkDetails: [
            { label: 'Expected check', detail: `${actual.toLocaleString('en-IN')} vs ${expected.toLocaleString('en-IN')} kWh`, fired: checks.includes('sub-meter') },
            { label: '3-month trend', detail: medVal ? `${medVal.toLocaleString('en-IN')} kWh median` : 'insufficient history (<2 prior mo)', fired: checks.includes('trend') },
            { label: 'BEE benchmark', detail: `${eui} vs ${bm.euiKwhSqm} kWh/m²`, fired: checks.includes('benchmark') },
          ],
          reason: `${parts.join(' ')} ${agreeNote}`,
          suggestedTask: `Install after-hours auto-off timers in ${match.room.name}`,
          beforeValue: actual,
          unit: 'kWh/mo',
          estSavingsInr: Math.round(extra * bl.tariffSnapshot),
          assumptions: `Frozen baseline ${expected} kWh/mo at flat ₹${bl.tariffSnapshot}/kWh (${cal.note || 'standard month'}).`,
        });
      }
    }

    // --- B. WATER 3-WAY CHECK (latest month) ---
    const waterLog = roomLogs[roomLogs.length - 1];
    if (waterLog && Number(waterLog.waterKl) > 0) {
      const idx = roomLogs.length - 1;
      const priorLogs = roomLogs.slice(Math.max(0, idx - 3), idx).filter((l) => Number(l.waterKl) > 0);
      const historyMonths = roomLogs.filter((l) => Number(l.waterKl) > 0).length;

      const bl = getRoomBaselineForMonth(workspace, match.room, waterLog.month);
      const cal = getCalendarAdjustment(workspace, waterLog.month, {
        buildingName: match.building.name,
        floorName: match.floor.name,
        roomName: match.room.name,
        roomType: match.room.type,
      });
      const expWater = Math.round(bl.expectedWaterKl * cal.multiplier * 10) / 10;
      const actWater = Number(waterLog.waterKl);

      const checks: string[] = [];
      const parts: string[] = [`Actual ${actWater} kL.`];

      if (expWater > 0 && actWater > expWater * 1.15) {
        const pct = Math.round(((actWater - expWater) / expWater) * 100);
        checks.push('sub-meter');
        parts.push(`Expected ${expWater} kL (+${pct}%).`);
      }

      if (priorLogs.length >= 2) {
        const med = Math.round(median(priorLogs.map((l) => Number(l.waterKl))) * 10) / 10;
        if (med > 0 && actWater > med * 1.2) {
          const pct = Math.round(((actWater - med) / med) * 100);
          checks.push('trend');
          parts.push(`3-month median ${med} kL (+${pct}%).`);
        }
      } else {
        parts.push('Trend check: insufficient history.');
      }

      const lpcd = Math.round((actWater * 1000) / Math.max(bl.occupancySnapshot * bl.operatingDaysSnapshot, 1));
      if (lpcd > bm.waterLpcd * 1.2) {
        checks.push('benchmark');
        parts.push(`Benchmark ${lpcd} LPCD vs ${bm.waterLpcd} LPCD (${bm.ref}).`);
      }

      if (checks.length > 0 && expWater > 0 && actWater > expWater * 1.15) {
        waterSubmeterFound = true;
        const extraKl = Math.round((actWater - expWater) * 10) / 10;
        const pct = Math.round((extraKl / expWater) * 100);
        const estTankerCost = Math.round((extraKl / 12) * tankerCost);
        const conf = computeConfidence(checks, historyMonths);
        const medW = priorLogs.length >= 2 ? Math.round(median(priorLogs.map((l) => Number(l.waterKl))) * 10) / 10 : null;
        findings.push({
          id: 'find_water_' + match.room.id,
          severity: checks.length >= 2 ? 'HIGH' : 'MEDIUM',
          confidence: conf,
          confidenceReason: historyMonths <= 1 ? '1-month history' : checks.join(' + '),
          checksFired: checks,
          historyMonths,
          isFrozenBaseline: bl.isFrozen,
          triggerMonth: waterLog.month,
          resource: 'WATER',
          where: `${match.room.name} (${match.building.name} · ${match.floor.name} · ${waterLog.month})`,
          extraLabel: `+${extraKl} kL (+${pct}% · ~${fmtInr(estTankerCost)}/mo)`,
          shortHeadline: `${match.room.name} — +${pct}% above expected`,
          shortWhy: `used ${actWater} kL vs ${expWater} kL expected`,
          checkDetails: [
            { label: 'Expected check', detail: `${actWater} vs ${expWater} kL`, fired: checks.includes('sub-meter') },
            { label: '3-month trend', detail: medW ? `${medW} kL median` : 'insufficient history (<2 prior mo)', fired: checks.includes('trend') },
            { label: 'IS 1172 / CPHEEO', detail: `${lpcd} vs ${bm.waterLpcd} LPCD`, fired: checks.includes('benchmark') },
          ],
          reason: `${parts.join(' ')} Likely leaking float valve, flush leak, or night overflow.`,
          suggestedTask: `Inspect float valve & washroom leaks in ${match.room.name}`,
          beforeValue: actWater,
          unit: 'kL/mo',
          estSavingsInr: estTankerCost || 3600,
          assumptions: `${bl.occupancySnapshot} occupants (${expWater} kL/mo norm) at ₹${tankerCost}/12 kL tanker rate.`,
        });
      }
    }

    // --- C. WASTE 3-WAY CHECK (latest month) ---
    const wasteLog = roomLogs[roomLogs.length - 1];
    const wet = Number(wasteLog?.wasteWetKg || 0);
    const dry = Number(wasteLog?.wasteDryKg || 0);
    const actWaste = wet + dry;
    if (wasteLog && actWaste > 0) {
      const idx = roomLogs.length - 1;
      const priorLogs = roomLogs.slice(Math.max(0, idx - 3), idx).filter((l) => Number(l.wasteWetKg) + Number(l.wasteDryKg) > 0);
      const historyMonths = roomLogs.filter((l) => Number(l.wasteWetKg) + Number(l.wasteDryKg) > 0).length;

      const bl = getRoomBaselineForMonth(workspace, match.room, wasteLog.month);
      const cal = getCalendarAdjustment(workspace, wasteLog.month, {
        buildingName: match.building.name,
        floorName: match.floor.name,
        roomName: match.room.name,
        roomType: match.room.type,
      });
      const expWaste = Math.round(bl.expectedWasteKg * cal.multiplier);
      const checks: string[] = [];
      const parts: string[] = [`Actual ${actWaste} kg (${wet} wet / ${dry} dry).`];

      if (expWaste > 0 && actWaste > expWaste * 1.15) {
        const pct = Math.round(((actWaste - expWaste) / expWaste) * 100);
        checks.push('collection-point');
        parts.push(`Expected ${expWaste} kg (+${pct}%).`);
      }

      if (priorLogs.length >= 2) {
        const med = Math.round(median(priorLogs.map((l) => Number(l.wasteWetKg) + Number(l.wasteDryKg))));
        if (med > 0 && actWaste > med * 1.2) {
          const pct = Math.round(((actWaste - med) / med) * 100);
          checks.push('trend');
          parts.push(`3-month median ${med} kg (+${pct}%).`);
        }
      } else {
        parts.push('Trend check: insufficient history.');
      }

      const kgPerPersonDay = Math.round((actWaste / Math.max(bl.occupancySnapshot * bl.operatingDaysSnapshot, 1)) * 100) / 100;
      if (kgPerPersonDay > bm.wasteKgPerPersonDay * 1.2) {
        checks.push('benchmark');
        parts.push(`Benchmark ${kgPerPersonDay} kg/p/d vs ${bm.wasteKgPerPersonDay} target.`);
      }

      const wetShare = wet / actWaste;
      if (checks.length > 0 && expWaste > 0 && actWaste > expWaste * 1.15) {
        wasteSubmeterFound = true;
        const extraKg = Math.round(actWaste - expWaste);
        const pct = Math.round((extraKg / expWaste) * 100);
        const conf = computeConfidence(checks, historyMonths);
        const medWs = priorLogs.length >= 2 ? Math.round(median(priorLogs.map((l) => Number(l.wasteWetKg) + Number(l.wasteDryKg)))) : null;
        findings.push({
          id: 'find_waste_vol_' + match.room.id,
          severity: checks.length >= 2 ? 'HIGH' : 'MEDIUM',
          confidence: conf,
          confidenceReason: historyMonths <= 1 ? '1-month history' : checks.join(' + '),
          checksFired: checks,
          historyMonths,
          isFrozenBaseline: bl.isFrozen,
          triggerMonth: wasteLog.month,
          resource: 'WASTE',
          where: `${match.room.name} (${match.building.name} · ${match.floor.name} · ${wasteLog.month})`,
          extraLabel: `+${extraKg} kg (+${pct}% above norm)`,
          shortHeadline: `${match.room.name} — +${pct}% above expected`,
          shortWhy: `generated ${actWaste} kg vs ${expWaste} kg expected (${wet} wet / ${dry} dry)`,
          checkDetails: [
            { label: 'Expected check', detail: `${actWaste} vs ${expWaste} kg`, fired: checks.includes('collection-point') },
            { label: '3-month trend', detail: medWs ? `${medWs} kg median` : 'insufficient history (<2 prior mo)', fired: checks.includes('trend') },
            { label: 'CPCB 2016 norm', detail: `${kgPerPersonDay} vs ${bm.wasteKgPerPersonDay} kg/person/day`, fired: checks.includes('benchmark') },
          ],
          reason: `${parts.join(' ')} Likely event waste, canteen overproduction, or poor segregation.`,
          suggestedTask: `Audit bin segregation & food/paper waste in ${match.room.name}`,
          beforeValue: actWaste,
          unit: 'kg/mo',
          estSavingsInr: Math.round(extraKg * 12),
          assumptions: `Normal generation ${expWaste} kg/mo for ${bl.occupancySnapshot} occupants.`,
        });
      } else if (actWaste >= 30 && (wetShare > 0.72 || wetShare < 0.25)) {
        wasteSubmeterFound = true;
        findings.push({
          id: 'find_waste_ratio_' + match.room.id,
          severity: 'MEDIUM',
          confidence: historyMonths <= 1 ? 'LOW' : 'MEDIUM',
          confidenceReason: 'wet-to-dry ratio shift',
          checksFired: ['ratio-shift'],
          historyMonths,
          isFrozenBaseline: bl.isFrozen,
          triggerMonth: wasteLog.month,
          resource: 'WASTE',
          where: `${match.room.name} (${wasteLog.month})`,
          extraLabel: `${Math.round(wetShare * 100)}% Wet / ${Math.round((1 - wetShare) * 100)}% Dry skew`,
          reason: `Sudden wet-to-dry ratio imbalance (${wet} kg wet vs. ${dry} kg dry). Indicates mixed-bin contamination or single-use surge.`,
          suggestedTask: `Place color-coded Green/Blue segregation bins in ${match.room.name}`,
          beforeValue: actWaste,
          unit: 'kg/mo',
          estSavingsInr: 1500,
          assumptions: `Healthy campus segregation target is ~40–65% wet / 35–60% dry.`,
        });
      }
    }
  });

  // Honest Main-Bill-Only Fallback for Electricity
  if (!elecSubmeterFound && summary.latestBill && summary.expectedElecKwh > 0) {
    const campusBl = getCampusBaselineForMonth(workspace, summary.latestBill.month);
    const cal = getCalendarAdjustment(workspace, summary.latestBill.month);
    const expCampus = Math.round(campusBl.expectedElecKwh * cal.multiplier);
    const actCampus = Number(summary.latestBill.kwh || 0);
    if (actCampus > expCampus * 1.12) {
      const extra = actCampus - expCampus;
      const topRooms = [...summary.rooms].sort((a, b) => b.stats.kwh - a.stats.kwh).slice(0, 3).map((x) => x.room.name).join(', ');
      findings.push({
        id: 'find_elec_main_fallback',
        severity: 'MEDIUM',
        confidence: 'LOW',
        confidenceReason: 'main bill only · no sub-meters',
        checksFired: ['main-bill'],
        historyMonths: summary.sortedBills.length,
        isFrozenBaseline: campusBl.allFrozen,
        triggerMonth: summary.latestBill.month,
        resource: 'ELECTRICITY',
        where: `Whole Campus Main Bill (${summary.latestBill.month})`,
        extraLabel: `+${extra.toLocaleString('en-IN')} kWh gap (~${fmtInr(extra * tariff)}/mo)`,
        reason: `No room sub-meter logs uploaded for ${summary.latestBill.month}. Inspect highest-load spaces first: ${topRooms || 'Labs & Hostels'}.`,
        suggestedTask: `Audit highest-load blocks (${topRooms || 'Main Blocks'}) for idle AC/PC usage`,
        beforeValue: actCampus,
        unit: 'kWh/mo',
        estSavingsInr: Math.round(extra * tariff),
        assumptions: `Main campus bill (${actCampus} kWh) vs. expected (${expCampus} kWh) at ₹${tariff}/kWh; no sub-meters present.`,
      });
    }
  }

  // FIX 2.3: Water fallback — check totalWaterKl on bill first, else tankerLoads >= 2
  if (!waterSubmeterFound && summary.latestBill) {
    const billWater = Number(summary.latestBill.totalWaterKl || 0);
    const loads = Number(summary.latestBill.tankerLoads || 0);
    const campusBl = getCampusBaselineForMonth(workspace, summary.latestBill.month);
    const topWater = [...summary.rooms]
      .sort((a, b) => b.stats.expectedWaterKl - a.stats.expectedWaterKl)
      .slice(0, 2)
      .map((x) => x.room.name)
      .join(', ');

    if (billWater > 0 && campusBl.expectedWaterKl > 0 && billWater > campusBl.expectedWaterKl * 1.15) {
      const extraKl = Math.round((billWater - campusBl.expectedWaterKl) * 10) / 10;
      findings.push({
        id: 'find_water_total_fallback',
        severity: 'MEDIUM',
        confidence: 'LOW',
        confidenceReason: 'main water bill only · no block meters',
        checksFired: ['main-water-bill'],
        historyMonths: summary.sortedBills.length,
        isFrozenBaseline: campusBl.allFrozen,
        triggerMonth: summary.latestBill.month,
        resource: 'WATER',
        where: `Campus Main Water (${summary.latestBill.month})`,
        extraLabel: `+${extraKl} kL above campus norm`,
        reason: `Main water total (${billWater} kL) exceeded campus norm (${campusBl.expectedWaterKl} kL). No block-level meters uploaded; inspect highest-demand zones first: ${topWater || 'Hostel & Canteen'}.`,
        suggestedTask: `Inspect overhead tank float valves & top water zones (${topWater || 'Hostel'})`,
        beforeValue: billWater,
        unit: 'kL/mo',
        estSavingsInr: Math.round((extraKl / 12) * tankerCost),
        assumptions: `Main campus water bill vs. occupancy baseline (${campusBl.expectedWaterKl} kL).`,
      });
    } else if (loads >= 2) {
      findings.push({
        id: 'find_water_tanker_fallback',
        severity: 'MEDIUM',
        confidence: 'LOW',
        confidenceReason: 'tanker log only · no block meters',
        checksFired: ['tanker-count'],
        historyMonths: summary.sortedBills.length,
        isFrozenBaseline: campusBl.allFrozen,
        triggerMonth: summary.latestBill.month,
        resource: 'WATER',
        where: `Campus Water Supply (${summary.latestBill.month})`,
        extraLabel: `${loads} tanker loads (${fmtInr(loads * tankerCost)}/mo)`,
        reason: `No block-level water meter data uploaded. Inspect highest-demand zones first (${topWater || 'Hostel & Canteen'}) for overhead tank overflow or tap leaks.`,
        suggestedTask: `Inspect overhead tank float valves & top water zones (${topWater || 'Hostel'})`,
        beforeValue: loads * 12,
        unit: 'kL/mo',
        estSavingsInr: Math.round(loads * tankerCost * 0.3),
        assumptions: `${loads} tankers × 12 kL at ₹${tankerCost}/tanker; no block sub-meters present.`,
      });
    }
  }

  // FIX 2.2: Waste total-only fallback when no room waste logs exist
  if (!wasteSubmeterFound && summary.latestBill && Number(summary.latestBill.totalWasteKg || 0) > 0) {
    const totalW = Number(summary.latestBill.totalWasteKg);
    const campusBl = getCampusBaselineForMonth(workspace, summary.latestBill.month);
    if (campusBl.expectedWasteKg > 0 && totalW > campusBl.expectedWasteKg * 1.15) {
      const topZones = [...summary.rooms]
        .sort((a, b) => b.stats.expectedWasteKg - a.stats.expectedWasteKg)
        .slice(0, 2)
        .map((x) => x.room.name)
        .join(', ');
      findings.push({
        id: 'find_waste_total_fallback',
        severity: 'MEDIUM',
        confidence: 'LOW',
        confidenceReason: 'campus total only · no collection logs',
        checksFired: ['campus-waste-total'],
        historyMonths: summary.sortedBills.length,
        isFrozenBaseline: campusBl.allFrozen,
        triggerMonth: summary.latestBill.month,
        resource: 'WASTE',
        where: `Whole Campus Waste (${summary.latestBill.month})`,
        extraLabel: `+${Math.round(totalW - campusBl.expectedWasteKg)} kg above per-person norm`,
        reason: `Campus total waste (${totalW} kg) exceeds per-person norm (${campusBl.expectedWasteKg} kg). No collection-point logs available. Inspect highest-occupancy zones: ${topZones || 'Hostel Wing A, Canteen'}.`,
        suggestedTask: `Start collection-point weighing & segregation in ${topZones || 'Hostel & Canteen'}`,
        beforeValue: totalW,
        unit: 'kg/mo',
        estSavingsInr: Math.round((totalW - campusBl.expectedWasteKg) * 12),
        assumptions: `Campus total waste (${totalW} kg) vs. occupancy norm (${campusBl.expectedWasteKg} kg).`,
      });
    }
  }

  return findings;
}
