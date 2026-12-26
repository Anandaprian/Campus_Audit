import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import {
  type CampusBill,
  type ConservationTask,
  type UtilityLog,
  type WorkspaceDataset,
  type WorkspaceMode,
  type Zone,
} from './catalog';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'campus_audit.db');

let dbInstance: Database.Database | null = null;

function createEmptyRealDataset(): WorkspaceDataset {
  return {
    profile: {
      trustName: 'My Education Trust',
      campusName: 'My College Campus',
      city: 'Puducherry',
      sanctionedLoadKva: 250,
      htTariffInr: 8.5,
      dieselRateInr: 94,
    },
    zones: [],
    logs: [],
    bills: [],
    tasks: [],
    updatedAt: new Date().toISOString(),
  };
}

function createDemoDataset(): WorkspaceDataset {
  const zones: Zone[] = [
    {
      id: 'zone-cse-lab',
      blockName: 'Block A',
      zoneName: 'CSE Computer Lab 2',
      zoneType: 'LAB',
      areaSqm: 220,
      occupancy: 65,
      targetEui: 11.5,
      targetWaterLpcd: 25,
      targetWasteKg: 0.12,
      elecRateInr: 8.5,
      waterRateInr: 45,
      benchmarkRef: 'ECBC College Lab Baseline',
      appliances: [
        { id: 'a1', templateId: 'ac-split-20', name: '2.0T Split AC', category: 'COOLING', wattageW: 2200, dutyCycle: 0.72, standbyWatts: 10, quantity: 4, hoursPerDay: 8, isHvac: true },
        { id: 'a2', templateId: 'pc-desktop', name: 'Desktop PC (200W)', category: 'ACADEMIC_LAB', wattageW: 200, dutyCycle: 0.78, standbyWatts: 5, quantity: 40, hoursPerDay: 7 },
        { id: 'a3', templateId: 'light-led-tube', name: 'LED Tube Light (20W)', category: 'LIGHTING', wattageW: 20, dutyCycle: 1, standbyWatts: 0, quantity: 18, hoursPerDay: 8 },
      ],
    },
    {
      id: 'zone-hostel-b',
      blockName: 'Hostel B',
      zoneName: 'Boys Hostel Wing 1',
      zoneType: 'HOSTEL',
      areaSqm: 980,
      occupancy: 140,
      targetEui: 8.5,
      targetWaterLpcd: 135,
      targetWasteKg: 0.45,
      elecRateInr: 8.5,
      waterRateInr: 45,
      benchmarkRef: 'CPHEEO Hostel Standard',
      appliances: [
        { id: 'b1', templateId: 'fan-ceiling', name: 'Ceiling Fan (75W)', category: 'COOLING', wattageW: 75, dutyCycle: 1, standbyWatts: 0, quantity: 70, hoursPerDay: 10 },
        { id: 'b2', templateId: 'water-cooler', name: 'Drinking Water Cooler', category: 'COOLING', wattageW: 450, dutyCycle: 0.55, standbyWatts: 12, quantity: 3, hoursPerDay: 14 },
        { id: 'b3', templateId: 'pump-borewell', name: 'Borewell / Sump Pump (3HP)', category: 'UTILITY', wattageW: 2200, dutyCycle: 0.95, standbyWatts: 0, quantity: 1, hoursPerDay: 4 },
      ],
    },
    {
      id: 'zone-main-admin',
      blockName: 'Main Block',
      zoneName: 'Admin & IQAC Wing',
      zoneType: 'ADMIN',
      areaSqm: 340,
      occupancy: 32,
      targetEui: 7.0,
      targetWaterLpcd: 45,
      targetWasteKg: 0.15,
      elecRateInr: 8.5,
      waterRateInr: 45,
      benchmarkRef: 'BEE Office Benchmark',
      appliances: [
        { id: 'c1', templateId: 'ac-split-15', name: '1.5T Split AC', category: 'COOLING', wattageW: 1650, dutyCycle: 0.72, standbyWatts: 8, quantity: 3, hoursPerDay: 7, isHvac: true },
        { id: 'c2', templateId: 'printer-copier', name: 'Printer / Copier', category: 'ACADEMIC_LAB', wattageW: 600, dutyCycle: 0.25, standbyWatts: 18, quantity: 2, hoursPerDay: 6 },
      ],
    },
  ];

  const logs: UtilityLog[] = [
    { id: 'l1', zoneId: 'zone-cse-lab', periodMonth: '2026-09', elecKwh: 2680, waterKl: 40, wasteWetKg: 42, wasteDryKg: 118, wasteEwasteKg: 6, occupancySnapshot: 65, operatingDaysSnapshot: 24, expectedElecKwh: 2490, expectedWaterKl: 39, expectedWasteKg: 187, seasonTag: 'NORMAL', dataSource: 'UPLOADED_CSV' },
    { id: 'l2', zoneId: 'zone-cse-lab', periodMonth: '2026-10', elecKwh: 3240, waterKl: 44, wasteWetKg: 46, wasteDryKg: 122, wasteEwasteKg: 2, occupancySnapshot: 65, operatingDaysSnapshot: 24, expectedElecKwh: 2490, expectedWaterKl: 39, expectedWasteKg: 187, seasonTag: 'NORMAL', dataSource: 'SCANNED_BILL' },
    { id: 'l3', zoneId: 'zone-cse-lab', periodMonth: '2026-11', elecKwh: 2510, waterKl: 38, wasteWetKg: 35, wasteDryKg: 128, wasteEwasteKg: 4, occupancySnapshot: 64, operatingDaysSnapshot: 24, expectedElecKwh: 2490, expectedWaterKl: 38, expectedWasteKg: 184, seasonTag: 'NORMAL', dataSource: 'SCANNED_BILL' },
    { id: 'l4', zoneId: 'zone-hostel-b', periodMonth: '2026-10', elecKwh: 7900, waterKl: 690, wasteWetKg: 980, wasteDryKg: 440, wasteEwasteKg: 3, occupancySnapshot: 140, operatingDaysSnapshot: 30, expectedElecKwh: 7450, expectedWaterKl: 567, expectedWasteKg: 1512, seasonTag: 'NORMAL', dataSource: 'WHATSAPP_LOG' },
    { id: 'l5', zoneId: 'zone-hostel-b', periodMonth: '2026-11', elecKwh: 7380, waterKl: 560, wasteWetKg: 890, wasteDryKg: 510, wasteEwasteKg: 1, occupancySnapshot: 140, operatingDaysSnapshot: 30, expectedElecKwh: 7450, expectedWaterKl: 567, expectedWasteKg: 1512, seasonTag: 'NORMAL', dataSource: 'WHATSAPP_LOG' },
  ];

  const bills: CampusBill[] = [
    { id: 'bill-2026-10', periodMonth: '2026-10', ebKwh: 14820, ebMaxDemandKva: 241, ebPowerFactor: 0.88, ebPenaltyInr: 18400, ebTotalInr: 156900, solarKwh: 3200, dgLiters: 180, dgHours: 24, dgCostInr: 16920, tankerLoads: 4, tankerKl: 48, tankerCostInr: 6400, stpRecycledKl: 110, ocrVerified: true },
    { id: 'bill-2026-11', periodMonth: '2026-11', ebKwh: 13260, ebMaxDemandKva: 218, ebPowerFactor: 0.96, ebPenaltyInr: 0, ebTotalInr: 121400, solarKwh: 3480, dgLiters: 90, dgHours: 14, dgCostInr: 8460, tankerLoads: 1, tankerKl: 12, tankerCostInr: 1600, stpRecycledKl: 125, ocrVerified: true },
  ];

  const tasks: ConservationTask[] = [
    {
      id: 'task-1',
      zoneId: 'zone-cse-lab',
      zoneLabel: 'Block A · CSE Computer Lab 2',
      resourceType: 'ELECTRICITY',
      anomalyReason: 'ACs running after 6 PM (+30.1% vs. expected snapshot)',
      assignedTo: 'Estate Officer',
      actionTaken: 'Installed timer cutoff and trained lab assistants on shutdown checklist',
      status: 'VERIFIED',
      beforeValue: 3240,
      afterValue: 2510,
      unit: 'kWh',
      baselineMonths: ['2026-10'],
      postMonths: ['2026-11'],
      assumptionsText: 'Same 24 operating days and 64–65 student headcount; excludes semester exam load.',
      evidenceNote: 'WhatsApp meter photo verified on 28 Nov',
      createdAt: '2026-10-22T10:30:00.000Z',
      verifiedAt: '2026-11-30T16:15:00.000Z',
    },
    {
      id: 'task-2',
      zoneId: 'zone-hostel-b',
      zoneLabel: 'Hostel B · Boys Hostel Wing 1',
      resourceType: 'WATER',
      anomalyReason: 'Overhead tank float valve leak (+21.7% above CPHEEO target)',
      assignedTo: 'Plumbing Team',
      actionTaken: 'Replaced float valve and sealed sump overflow line',
      status: 'IN_PROGRESS',
      beforeValue: 690,
      afterValue: 560,
      unit: 'kL',
      baselineMonths: ['2026-10'],
      postMonths: ['2026-11'],
      assumptionsText: 'Single post-fix month (< 2 months yellow caution applies).',
      evidenceNote: 'Pending second-month reading confirmation',
      createdAt: '2026-10-25T08:00:00.000Z',
    },
  ];

  return {
    profile: {
      trustName: 'Blessing Education Trust',
      campusName: 'Sri Blessing College of Engineering',
      city: 'Puducherry',
      sanctionedLoadKva: 250,
      htTariffInr: 8.5,
      dieselRateInr: 94,
    },
    zones,
    logs,
    bills,
    tasks,
    updatedAt: new Date().toISOString(),
  };
}

function getDb(): Database.Database {
  if (dbInstance) return dbInstance;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS workspace_blobs (
      mode TEXT PRIMARY KEY CHECK (mode IN ('real', 'demo')),
      payload_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  const now = new Date().toISOString();
  const seed = db.prepare(
    'INSERT OR IGNORE INTO workspace_blobs (mode, payload_json, updated_at) VALUES (?, ?, ?)'
  );
  seed.run('real', JSON.stringify(createEmptyRealDataset()), now);
  seed.run('demo', JSON.stringify(createDemoDataset()), now);

  db.prepare('INSERT OR IGNORE INTO app_meta (key, value) VALUES (?, ?)').run(
    'active_mode',
    'demo'
  );

  dbInstance = db;
  return db;
}

export function getActiveMode(): WorkspaceMode {
  const db = getDb();
  const row = db
    .prepare('SELECT value FROM app_meta WHERE key = ?')
    .get('active_mode') as { value: string } | undefined;
  return row?.value === 'real' ? 'real' : 'demo';
}

export function setActiveMode(mode: WorkspaceMode): WorkspaceDataset {
  const db = getDb();
  db.prepare('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)').run(
    'active_mode',
    mode
  );
  return getDataset(mode);
}

export function getDataset(mode?: WorkspaceMode): WorkspaceDataset {
  const target = mode ?? getActiveMode();
  const db = getDb();
  const row = db
    .prepare('SELECT payload_json FROM workspace_blobs WHERE mode = ?')
    .get(target) as { payload_json: string } | undefined;

  if (!row) {
    const fallback = target === 'demo' ? createDemoDataset() : createEmptyRealDataset();
    saveDataset(target, fallback);
    return fallback;
  }
  return JSON.parse(row.payload_json) as WorkspaceDataset;
}

export function saveDataset(mode: WorkspaceMode, dataset: WorkspaceDataset): WorkspaceDataset {
  const db = getDb();
  const updated: WorkspaceDataset = {
    ...dataset,
    updatedAt: new Date().toISOString(),
  };
  db.prepare(
    'INSERT OR REPLACE INTO workspace_blobs (mode, payload_json, updated_at) VALUES (?, ?, ?)'
  ).run(mode, JSON.stringify(updated), updated.updatedAt);
  return updated;
}

export function resetDemoDataset(): WorkspaceDataset {
  return saveDataset('demo', createDemoDataset());
}

export function upsertZone(mode: WorkspaceMode, zone: Zone): WorkspaceDataset {
  const ds = getDataset(mode);
  const idx = ds.zones.findIndex((z) => z.id === zone.id);
  if (idx >= 0) ds.zones[idx] = zone;
  else ds.zones.push(zone);
  return saveDataset(mode, ds);
}

export function deleteZone(mode: WorkspaceMode, zoneId: string): WorkspaceDataset {
  const ds = getDataset(mode);
  ds.zones = ds.zones.filter((z) => z.id !== zoneId);
  ds.logs = ds.logs.filter((l) => l.zoneId !== zoneId);
  ds.tasks = ds.tasks.filter((t) => t.zoneId !== zoneId);
  return saveDataset(mode, ds);
}

export function upsertBill(mode: WorkspaceMode, bill: CampusBill): WorkspaceDataset {
  const ds = getDataset(mode);
  const idx = ds.bills.findIndex((b) => b.periodMonth === bill.periodMonth);
  if (idx >= 0) ds.bills[idx] = bill;
  else ds.bills.push(bill);
  ds.bills.sort((a, b) => a.periodMonth.localeCompare(b.periodMonth));
  return saveDataset(mode, ds);
}

export function upsertTask(mode: WorkspaceMode, task: ConservationTask): WorkspaceDataset {
  const ds = getDataset(mode);
  const idx = ds.tasks.findIndex((t) => t.id === task.id);
  if (idx >= 0) ds.tasks[idx] = task;
  else ds.tasks.unshift(task);
  return saveDataset(mode, ds);
}

export function appendLogs(mode: WorkspaceMode, incoming: UtilityLog[]): WorkspaceDataset {
  const ds = getDataset(mode);
  for (const log of incoming) {
    const idx = ds.logs.findIndex(
      (l) => l.zoneId === log.zoneId && l.periodMonth === log.periodMonth
    );
    if (idx >= 0) ds.logs[idx] = log;
    else ds.logs.push(log);
  }
  ds.logs.sort((a, b) => a.periodMonth.localeCompare(b.periodMonth));
  return saveDataset(mode, ds);
}
