export type WorkspaceMode = 'real' | 'demo';
export type ResourceType = 'ELECTRICITY' | 'WATER' | 'WASTE';
export type ZoneType =
  | 'LAB'
  | 'CLASSROOM'
  | 'HOSTEL'
  | 'ADMIN'
  | 'CANTEEN'
  | 'COMMON_AREA';
export type DataSource =
  | 'SCANNED_BILL'
  | 'UPLOADED_CSV'
  | 'WHATSAPP_LOG'
  | 'REAL_SENSOR'
  | 'SIMULATED'
  | 'ESTIMATED_BENCHMARK';
export type SeasonTag = 'SUMMER' | 'NORMAL' | 'WINTER';
export type TaskStatus = 'OPEN' | 'IN_PROGRESS' | 'VERIFIED';

export interface ApplianceTemplate {
  id: string;
  name: string;
  category: 'COOLING' | 'LIGHTING' | 'ACADEMIC_LAB' | 'UTILITY';
  wattageW: number;
  dutyCycle: number;
  standbyWatts: number;
  defaultHoursPerDay: number;
  isHvac?: boolean;
}

export interface ZoneAppliance {
  id: string;
  templateId?: string;
  name: string;
  category: ApplianceTemplate['category'];
  wattageW: number;
  dutyCycle: number;
  standbyWatts: number;
  quantity: number;
  hoursPerDay: number;
  isHvac?: boolean;
}

export interface UsageFrequencyTemplate {
  id: string;
  label: string;
  operatingDays: number;
  defaultHoursPerDay: number;
  acHoursPerDay: number;
  notes: string;
}

export interface Zone {
  id: string;
  blockName: string;
  zoneName: string;
  zoneType: ZoneType;
  areaSqm: number;
  occupancy: number;
  targetEui: number;
  targetWaterLpcd: number;
  targetWasteKg: number;
  elecRateInr: number;
  waterRateInr: number;
  benchmarkRef: string;
  clonedFromZoneId?: string;
  appliances: ZoneAppliance[];
}

export interface UtilityLog {
  id: string;
  zoneId: string;
  periodMonth: string; // YYYY-MM
  elecKwh: number;
  waterKl: number;
  wasteWetKg: number;
  wasteDryKg: number;
  wasteEwasteKg: number;
  occupancySnapshot: number;
  operatingDaysSnapshot: number;
  expectedElecKwh: number;
  expectedWaterKl: number;
  expectedWasteKg: number;
  seasonTag: SeasonTag;
  dataSource: DataSource;
  rawValue?: string;
  rawUnit?: string;
  isEdited?: boolean;
}

export interface CampusBill {
  id: string;
  periodMonth: string;
  ebKwh: number;
  ebMaxDemandKva: number;
  ebPowerFactor: number;
  ebPenaltyInr: number;
  ebTotalInr: number;
  solarKwh: number;
  dgLiters: number;
  dgHours: number;
  dgCostInr: number;
  tankerLoads: number;
  tankerKl: number;
  tankerCostInr: number;
  stpRecycledKl: number;
  ocrVerified: boolean;
}

export interface ConservationTask {
  id: string;
  zoneId: string;
  zoneLabel: string;
  resourceType: ResourceType;
  anomalyReason: string;
  assignedTo: string;
  actionTaken: string;
  status: TaskStatus;
  beforeValue: number;
  afterValue: number | null;
  unit: string;
  baselineMonths: string[];
  postMonths: string[];
  assumptionsText: string;
  evidenceNote: string;
  createdAt: string;
  verifiedAt?: string;
}

export interface CampusProfile {
  trustName: string;
  campusName: string;
  city: string;
  sanctionedLoadKva: number;
  htTariffInr: number;
  dieselRateInr: number;
}

export interface WorkspaceDataset {
  profile: CampusProfile;
  zones: Zone[];
  logs: UtilityLog[];
  bills: CampusBill[];
  tasks: ConservationTask[];
  updatedAt: string;
}

export interface WorkspaceState {
  activeMode: WorkspaceMode;
  data: WorkspaceDataset;
}

export const SEASON_AC_FACTOR: Record<SeasonTag, number> = {
  SUMMER: 1.25,
  NORMAL: 1.0,
  WINTER: 0.85,
};

export const ZONE_BENCHMARKS: Record<
  ZoneType,
  { label: string; eui: number; lpcd: number; wasteKgPerPerson: number; ref: string }
> = {
  LAB: {
    label: 'Computer / Engg Lab',
    eui: 11.5,
    lpcd: 25,
    wasteKgPerPerson: 0.12,
    ref: 'ECBC College Lab Baseline',
  },
  CLASSROOM: {
    label: 'Classroom',
    eui: 5.5,
    lpcd: 25,
    wasteKgPerPerson: 0.1,
    ref: 'ECBC Institutional Classroom',
  },
  HOSTEL: {
    label: 'Student Hostel',
    eui: 8.5,
    lpcd: 135,
    wasteKgPerPerson: 0.45,
    ref: 'CPHEEO Hostel Standard',
  },
  ADMIN: {
    label: 'Admin Block',
    eui: 7.0,
    lpcd: 45,
    wasteKgPerPerson: 0.15,
    ref: 'BEE Office Benchmark',
  },
  CANTEEN: {
    label: 'Canteen / Mess',
    eui: 14.0,
    lpcd: 70,
    wasteKgPerPerson: 0.65,
    ref: 'Campus Dining Baseline',
  },
  COMMON_AREA: {
    label: 'Common Area / Corridor',
    eui: 3.5,
    lpcd: 15,
    wasteKgPerPerson: 0.08,
    ref: 'Campus Utility Baseline',
  },
};

export const APPLIANCE_CATALOG: ApplianceTemplate[] = [
  // Cooling & Air (7)
  { id: 'ac-split-15', name: '1.5T Split AC', category: 'COOLING', wattageW: 1650, dutyCycle: 0.72, standbyWatts: 8, defaultHoursPerDay: 6, isHvac: true },
  { id: 'ac-split-20', name: '2.0T Split AC', category: 'COOLING', wattageW: 2200, dutyCycle: 0.72, standbyWatts: 10, defaultHoursPerDay: 6, isHvac: true },
  { id: 'ac-window', name: '1.5T Window AC', category: 'COOLING', wattageW: 1850, dutyCycle: 0.75, standbyWatts: 6, defaultHoursPerDay: 5, isHvac: true },
  { id: 'fan-ceiling', name: 'Ceiling Fan (75W)', category: 'COOLING', wattageW: 75, dutyCycle: 1.0, standbyWatts: 0, defaultHoursPerDay: 8 },
  { id: 'fan-bldc', name: 'BLDC Ceiling Fan (28W)', category: 'COOLING', wattageW: 28, dutyCycle: 1.0, standbyWatts: 0, defaultHoursPerDay: 8 },
  { id: 'fan-exhaust', name: 'Exhaust Fan', category: 'COOLING', wattageW: 60, dutyCycle: 1.0, standbyWatts: 0, defaultHoursPerDay: 6 },
  { id: 'water-cooler', name: 'Drinking Water Cooler', category: 'COOLING', wattageW: 450, dutyCycle: 0.55, standbyWatts: 12, defaultHoursPerDay: 10 },
  // Lighting (4)
  { id: 'light-led-tube', name: 'LED Tube Light (20W)', category: 'LIGHTING', wattageW: 20, dutyCycle: 1.0, standbyWatts: 0, defaultHoursPerDay: 8 },
  { id: 'light-fluor', name: 'Fluorescent Tube (40W)', category: 'LIGHTING', wattageW: 40, dutyCycle: 1.0, standbyWatts: 0, defaultHoursPerDay: 8 },
  { id: 'light-led-bulb', name: 'LED Bulb (9W)', category: 'LIGHTING', wattageW: 9, dutyCycle: 1.0, standbyWatts: 0, defaultHoursPerDay: 6 },
  { id: 'light-street', name: 'Campus Street Light (100W)', category: 'LIGHTING', wattageW: 100, dutyCycle: 1.0, standbyWatts: 0, defaultHoursPerDay: 11 },
  // Classrooms & Labs (6)
  { id: 'pc-desktop', name: 'Desktop PC (200W)', category: 'ACADEMIC_LAB', wattageW: 200, dutyCycle: 0.78, standbyWatts: 5, defaultHoursPerDay: 6 },
  { id: 'pc-laptop', name: 'Laptop / Charging (65W)', category: 'ACADEMIC_LAB', wattageW: 65, dutyCycle: 0.6, standbyWatts: 2, defaultHoursPerDay: 6 },
  { id: 'projector', name: 'Projector / Smart Board', category: 'ACADEMIC_LAB', wattageW: 250, dutyCycle: 0.9, standbyWatts: 5, defaultHoursPerDay: 4 },
  { id: 'server-rack', name: 'Lab Server Rack', category: 'ACADEMIC_LAB', wattageW: 800, dutyCycle: 0.85, standbyWatts: 150, defaultHoursPerDay: 24 },
  { id: 'printer-copier', name: 'Printer / Copier', category: 'ACADEMIC_LAB', wattageW: 600, dutyCycle: 0.25, standbyWatts: 18, defaultHoursPerDay: 5 },
  { id: 'lab-motor', name: 'Lab Equipment / Motor', category: 'ACADEMIC_LAB', wattageW: 1200, dutyCycle: 0.55, standbyWatts: 10, defaultHoursPerDay: 4 },
  // Campus Utilities (4)
  { id: 'pump-borewell', name: 'Borewell / Sump Pump (3HP)', category: 'UTILITY', wattageW: 2200, dutyCycle: 0.95, standbyWatts: 0, defaultHoursPerDay: 3 },
  { id: 'elevator', name: 'Lift / Elevator', category: 'UTILITY', wattageW: 5500, dutyCycle: 0.22, standbyWatts: 120, defaultHoursPerDay: 10 },
  { id: 'freezer', name: 'Canteen Deep Freezer', category: 'UTILITY', wattageW: 350, dutyCycle: 0.5, standbyWatts: 15, defaultHoursPerDay: 24 },
  { id: 'ups-backup', name: 'Central UPS / Inverter', category: 'UTILITY', wattageW: 400, dutyCycle: 0.35, standbyWatts: 45, defaultHoursPerDay: 24 },
];

export const USAGE_FREQUENCY_TEMPLATES: UsageFrequencyTemplate[] = [
  { id: 'weekday-class', label: 'Standard Classroom (Mon–Fri, 6h)', operatingDays: 22, defaultHoursPerDay: 6, acHoursPerDay: 5, notes: 'Regular academic semester schedule' },
  { id: 'lab-heavy', label: 'Computer Lab Shift (Mon–Sat, 8h)', operatingDays: 25, defaultHoursPerDay: 8, acHoursPerDay: 7, notes: 'Morning + afternoon lab batches' },
  { id: 'admin-office', label: 'Admin Office (9 AM–5 PM)', operatingDays: 24, defaultHoursPerDay: 8, acHoursPerDay: 7, notes: 'Includes Saturdays' },
  { id: 'hostel-peak', label: 'Hostel Evening Peak (Daily)', operatingDays: 30, defaultHoursPerDay: 10, acHoursPerDay: 8, notes: 'Morning + night occupancy' },
  { id: 'canteen-full', label: 'Canteen / Mess (Daily, 12h)', operatingDays: 30, defaultHoursPerDay: 12, acHoursPerDay: 10, notes: 'Breakfast through dinner' },
  { id: 'exam-season', label: 'Exam Season Extended (26 days)', operatingDays: 26, defaultHoursPerDay: 9, acHoursPerDay: 8, notes: 'Extended library & lab hours' },
];

export function safeDivide(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return null;
  }
  return numerator / denominator;
}

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function computeExpectedZoneKwh(
  zone: Zone,
  operatingDays = 24,
  seasonTag: SeasonTag = 'NORMAL',
  eventExtraKwh = 0
): number {
  if (!zone.appliances.length) {
    return round2(zone.areaSqm * zone.targetEui + eventExtraKwh);
  }
  const acFactor = SEASON_AC_FACTOR[seasonTag];
  let total = 0;

  for (const app of zone.appliances) {
    const activeKwh =
      (app.wattageW * app.dutyCycle * app.quantity * app.hoursPerDay * operatingDays) / 1000;
    const standbyHours = Math.max(0, 24 - app.hoursPerDay);
    const standbyKwh = (app.standbyWatts * app.quantity * standbyHours * 30) / 1000;
    const mult = app.isHvac ? acFactor : 1;
    total += (activeKwh + standbyKwh) * mult;
  }

  return round2(total * 1.03 + eventExtraKwh); // 3% wiring/meter loss
}

export function computeExpectedWaterKl(
  occupancy: number,
  zoneType: ZoneType,
  operatingDays = 24,
  eventExtraKl = 0
): number {
  const lpcd = ZONE_BENCHMARKS[zoneType].lpcd;
  return round2((occupancy * lpcd * operatingDays) / 1000 + eventExtraKl);
}

export function computeExpectedWasteKg(
  occupancy: number,
  zoneType: ZoneType,
  eventExtraKg = 0
): number {
  const factor = ZONE_BENCHMARKS[zoneType].wasteKgPerPerson;
  return round2(occupancy * factor * 24 + eventExtraKg);
}

export function computeNormalizedMetrics(log: UtilityLog, zone: Zone) {
  const eui = safeDivide(log.elecKwh, zone.areaSqm);
  const kwhPerPerson = safeDivide(log.elecKwh, log.occupancySnapshot);
  const lpcd = safeDivide(
    log.waterKl * 1000,
    log.occupancySnapshot * Math.max(1, log.operatingDaysSnapshot)
  );
  const routineWasteKg = log.wasteWetKg + log.wasteDryKg;
  const wastePerPerson = safeDivide(routineWasteKg, log.occupancySnapshot);
  const diversionRate = safeDivide(log.wasteDryKg * 100, routineWasteKg);

  return {
    eui: eui === null ? null : round2(eui),
    kwhPerPerson: kwhPerPerson === null ? null : round2(kwhPerPerson),
    lpcd: lpcd === null ? null : round2(lpcd),
    wastePerPerson: wastePerPerson === null ? null : round2(wastePerPerson),
    diversionRate: diversionRate === null ? null : round2(diversionRate),
  };
}

export function checkIndianBillFlags(bill: CampusBill, sanctionedLoadKva: number) {
  const flags: { severity: 'warning' | 'danger'; title: string; detail: string }[] = [];

  if (bill.ebPowerFactor > 0 && bill.ebPowerFactor < 0.9) {
    flags.push({
      severity: 'danger',
      title: `Low Power Factor Penalty (${bill.ebPowerFactor.toFixed(2)})`,
      detail: 'PF below 0.90 triggers utility fines. Inspect capacitor bank (APFC panel).',
    });
  } else if (bill.ebPowerFactor > 0 && bill.ebPowerFactor < 0.95) {
    flags.push({
      severity: 'warning',
      title: `Power Factor Warning (${bill.ebPowerFactor.toFixed(2)})`,
      detail: 'Target PF ≥ 0.95 to stay safely clear of EB surcharge bands.',
    });
  }

  const demandPct = safeDivide(bill.ebMaxDemandKva * 100, sanctionedLoadKva);
  if (demandPct !== null && demandPct > 95) {
    flags.push({
      severity: 'danger',
      title: `Max Demand Near Limit (${round2(demandPct)}%)`,
      detail: `${bill.ebMaxDemandKva} kVA of ${sanctionedLoadKva} kVA sanctioned load.`,
    });
  }

  const dgCostPerHour = safeDivide(bill.dgCostInr, bill.dgHours);
  if (dgCostPerHour !== null && dgCostPerHour > 450) {
    flags.push({
      severity: 'warning',
      title: `High Diesel Run Cost (₹${Math.round(dgCostPerHour)}/hr)`,
      detail: 'Review grid outage hours and generator load efficiency.',
    });
  }

  return flags;
}

export function computeBeforeAfterDrop(before: number, after: number | null) {
  if (after === null || before <= 0) return null;
  const pct = ((before - after) / before) * 100;
  return {
    delta: round2(before - after),
    pctDrop: round2(pct),
    improved: pct > 0,
  };
}

export function parseSimpleBillText(rawText: string): Partial<CampusBill> {
  const num = (regex: RegExp) => {
    const match = rawText.match(regex);
    return match ? Number(match[1].replace(/,/g, '')) : undefined;
  };
  return {
    ebKwh: num(/(?:units|kwh|consumption)\s*[:=-]?\s*([\d,]+(?:\.\d+)?)/i),
    ebMaxDemandKva: num(/(?:max(?:imum)?\s*demand|kva)\s*[:=-]?\s*([\d,]+(?:\.\d+)?)/i),
    ebPowerFactor: num(/(?:power\s*factor|pf)\s*[:=-]?\s*(0?\.\d+)/i),
    ebPenaltyInr: num(/(?:penalty|surcharge|fine)\s*[:=-]?\s*(?:rs\.?|₹)?\s*([\d,]+(?:\.\d+)?)/i),
    ebTotalInr: num(/(?:total\s*amount|net\s*payable|bill\s*total)\s*[:=-]?\s*(?:rs\.?|₹)?\s*([\d,]+(?:\.\d+)?)/i),
  };
}

export const DATA_SOURCE_LABELS: Record<DataSource, string> = {
  SCANNED_BILL: 'Scanned Bill',
  UPLOADED_CSV: 'Excel / CSV',
  WHATSAPP_LOG: 'WhatsApp Log',
  REAL_SENSOR: 'Live Sensor',
  SIMULATED: 'Simulated',
  ESTIMATED_BENCHMARK: 'Benchmark Est.',
};
