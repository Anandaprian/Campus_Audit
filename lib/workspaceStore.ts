import { getDb } from './db';
import { freezeMonthBaselines, type CampusWorkspace } from './catalog';

export function createEmptyRealWorkspace(): CampusWorkspace {
  return {
    isSynthetic: false,
    college: {
      name: '',
      city: '',
      tariffPerKwh: 8.5,
      sanctionedLoadKva: 500,
      dieselRatePerLiter: 94,
      waterTankerCost: 1200,
      setupCompleted: false,
    },
    buildings: [],
    bills: [],
    monthlyLogs: [],
    monthlyBaselines: [],
    calendarEvents: [],
    tasks: [],
    maintenance: [
      { id: 1, title: 'Clean Split AC Filters (saves 10-15% AC power)', role: 'AC Technician', due: 'Monthly', done: false },
      { id: 2, title: 'Wash Rooftop Solar Panels (dust cuts output by 15-25%)', role: 'Maintenance Staff', due: 'Every 15 days', done: false },
      { id: 3, title: 'Inspect Capacitor Bank (stops Power Factor EB fines)', role: 'College Electrician', due: 'Monthly', done: false },
      { id: 4, title: 'Check Overhead Tank Float Valves (stops roof overflows)', role: 'College Plumber', due: 'Weekly', done: false },
    ],
    waLogs: [],
    inspectionLogs: [],
  };
}

export function createDemoWorkspace(): CampusWorkspace {
  const demo: CampusWorkspace = {
    isSynthetic: true,
    college: {
      name: 'Sri Vidya Engineering College (Demo Campus)',
      city: 'Puducherry',
      tariffPerKwh: 8.5,
      sanctionedLoadKva: 500,
      dieselRatePerLiter: 94,
      waterTankerCost: 1200,
      setupCompleted: true,
    },
    buildings: [
      {
        id: 'b_main',
        name: 'Academic Block A',
        floors: [
          {
            id: 'f_a1',
            name: 'Floor 1',
            rooms: [
              {
                id: 'r_cr101',
                name: 'Classroom 101',
                type: 'CLASSROOM',
                areaSqm: 95,
                people: 60,
                benchmarkRef: 'IS 1172 (45 LPCD) · CPCB 2016 (0.12 kg/p/d) · BEE EUI (25 kWh/m²)',
                appliances: [
                  { id: 'ap_1', catalogId: 'fan_ceiling', name: 'Standard Ceiling Fan', watts: 75, qty: 6, frequencyLabel: 'Regular Classroom', hoursPerDay: 6, daysPerMonth: 22, duty: 1.0 },
                  { id: 'ap_2', catalogId: 'led_tube', name: 'LED Tube Light (4 ft)', watts: 20, qty: 8, frequencyLabel: 'Regular Classroom', hoursPerDay: 6, daysPerMonth: 22, duty: 1.0 },
                  { id: 'ap_3', catalogId: 'projector', name: 'Classroom Projector / Smart Board', watts: 250, qty: 1, frequencyLabel: 'Half-Day / Alternate Lab', hoursPerDay: 4, daysPerMonth: 22, duty: 1.0 },
                ],
              },
              {
                id: 'r_cr102',
                name: 'Classroom 102',
                type: 'CLASSROOM',
                areaSqm: 95,
                people: 60,
                benchmarkRef: 'IS 1172 (45 LPCD) · CPCB 2016 (0.12 kg/p/d) · BEE EUI (25 kWh/m²)',
                appliances: [
                  { id: 'ap_4', catalogId: 'fan_ceiling', name: 'Standard Ceiling Fan', watts: 75, qty: 6, frequencyLabel: 'Regular Classroom', hoursPerDay: 6, daysPerMonth: 22, duty: 1.0 },
                  { id: 'ap_5', catalogId: 'led_tube', name: 'LED Tube Light (4 ft)', watts: 20, qty: 8, frequencyLabel: 'Regular Classroom', hoursPerDay: 6, daysPerMonth: 22, duty: 1.0 },
                  { id: 'ap_6', catalogId: 'projector', name: 'Classroom Projector / Smart Board', watts: 250, qty: 1, frequencyLabel: 'Half-Day / Alternate Lab', hoursPerDay: 4, daysPerMonth: 22, duty: 1.0 },
                ],
              },
            ],
          },
          {
            id: 'f_a2',
            name: 'Floor 2',
            rooms: [
              {
                id: 'r_cslab',
                name: 'CS Computer Lab 2',
                type: 'LAB',
                areaSqm: 180,
                people: 65,
                benchmarkRef: 'IS 1172 (45 LPCD) · CPCB 2016 (0.12 kg/p/d) · BEE EUI (25 kWh/m²)',
                appliances: [
                  { id: 'ap_7', catalogId: 'ac_split_20', name: '2.0 Ton Split AC', watts: 2000, qty: 4, frequencyLabel: 'Full-Day Lab / Office', hoursPerDay: 8, daysPerMonth: 22, duty: 0.72 },
                  { id: 'ap_8', catalogId: 'desktop_pc', name: 'Desktop Computer + Monitor', watts: 200, qty: 50, frequencyLabel: 'Full-Day Lab / Office', hoursPerDay: 8, daysPerMonth: 22, duty: 0.85 },
                  { id: 'ap_9', catalogId: 'led_tube', name: 'LED Tube Light (4 ft)', watts: 20, qty: 14, frequencyLabel: 'Full-Day Lab / Office', hoursPerDay: 8, daysPerMonth: 22, duty: 1.0 },
                  { id: 'ap_10', catalogId: 'server_rack', name: 'Lab / Campus Server Rack', watts: 800, qty: 1, frequencyLabel: 'Always On — 24/7', hoursPerDay: 24, daysPerMonth: 30, duty: 0.9 },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'b_hostel',
        name: 'Hostel Wing A',
        floors: [
          {
            id: 'f_h1',
            name: 'Ground & Floor 1',
            rooms: [
              {
                id: 'r_hw1',
                name: 'Hostel Block Common & 20 Rooms',
                type: 'HOSTEL',
                areaSqm: 620,
                people: 120,
                benchmarkRef: 'IS 1172 (135 LPCD) · CPCB 2016 (0.35 kg/p/d) · BEE EUI (15 kWh/m²)',
                appliances: [
                  { id: 'ap_11', catalogId: 'fan_ceiling', name: 'Standard Ceiling Fan', watts: 75, qty: 24, frequencyLabel: 'Hostel Daily Use', hoursPerDay: 10, daysPerMonth: 30, duty: 1.0 },
                  { id: 'ap_12', catalogId: 'led_bulb', name: 'LED Bulb (9W)', watts: 9, qty: 40, frequencyLabel: 'Hostel Daily Use', hoursPerDay: 10, daysPerMonth: 30, duty: 1.0 },
                  { id: 'ap_13', catalogId: 'water_cooler', name: 'Drinking Water Cooler (RO + Chiller)', watts: 500, qty: 2, frequencyLabel: 'Hostel Daily Use', hoursPerDay: 10, daysPerMonth: 30, duty: 0.45 },
                  { id: 'ap_14', catalogId: 'borewell_pump', name: 'Borewell / Overhead Sump Pump (3 HP)', watts: 2200, qty: 1, frequencyLabel: 'Half-Day / Alternate Lab', hoursPerDay: 5, daysPerMonth: 30, duty: 1.0 },
                ],
              },
              {
                id: 'r_canteen',
                name: 'Main Canteen & Mess',
                type: 'CANTEEN',
                areaSqm: 180,
                people: 250,
                benchmarkRef: 'CPHEEO (70 LPCD) · CPCB 2016 (0.20 kg/p/d) · BEE EUI (25 kWh/m²)',
                appliances: [
                  { id: 'ap_15', catalogId: 'canteen_freezer', name: 'Canteen Deep Freezer / Fridge', watts: 350, qty: 3, frequencyLabel: 'Always On — 24/7', hoursPerDay: 24, daysPerMonth: 30, duty: 0.5 },
                  { id: 'ap_16', catalogId: 'fan_exhaust', name: 'Exhaust Fan (Washroom / Lab)', watts: 50, qty: 6, frequencyLabel: 'Full-Day Lab / Office', hoursPerDay: 8, daysPerMonth: 22, duty: 1.0 },
                ],
              },
            ],
          },
        ],
      },
    ],
    bills: [
      { id: 'bill_1', month: '2026-07', type: 'ELECTRICITY', kwh: 5250, maxDemandKva: 380, powerFactor: 0.95, penaltyInr: 0, amountInr: 49200, dieselLiters: 110, dgHours: 14, tankerLoads: 4, rainwaterStpKl: 145, wasteDisposalRoute: 'Composted', solarKwh: 920, source: 'SCANNED BILL', fileName: 'TANGEDCO_Jul_2026.pdf', evidenceRef: 'TANGEDCO_Jul_2026.pdf · Tanker_Slips_Jul.pdf', createdAt: '2026-08-03 10:15', updatedAt: '2026-08-03 10:15', isEdited: false },
      { id: 'bill_2', month: '2026-08', type: 'ELECTRICITY', kwh: 5480, maxDemandKva: 395, powerFactor: 0.94, penaltyInr: 0, amountInr: 51380, dieselLiters: 120, dgHours: 15, tankerLoads: 4, rainwaterStpKl: 152, wasteDisposalRoute: 'Composted', solarKwh: 890, source: 'SCANNED BILL', fileName: 'TANGEDCO_Aug_2026.pdf', evidenceRef: 'TANGEDCO_Aug_2026.pdf', createdAt: '2026-09-02 11:00', updatedAt: '2026-09-02 11:00', isEdited: false },
      { id: 'bill_3', month: '2026-09', type: 'ELECTRICITY', kwh: 6490, maxDemandKva: 440, powerFactor: 0.87, penaltyInr: 18400, amountInr: 78565, dieselLiters: 160, dgHours: 18, tankerLoads: 6, rainwaterStpKl: 138, wasteDisposalRoute: 'Mixed / Unconfirmed', solarKwh: 840, source: 'SCANNED BILL', fileName: 'TANGEDCO_Sep_2026.pdf', evidenceRef: 'TANGEDCO_Sep_2026.pdf · DG_Log_Sep.jpg', createdAt: '2026-10-03 09:40', updatedAt: '2026-10-03 09:40', isEdited: false },
      { id: 'bill_4', month: '2026-10', type: 'ELECTRICITY', kwh: 6820, maxDemandKva: 462, powerFactor: 0.92, penaltyInr: 0, amountInr: 63470, dieselLiters: 145, dgHours: 16, tankerLoads: 5, rainwaterStpKl: 160, wasteDisposalRoute: 'Composted', solarKwh: 860, source: 'SCANNED BILL', fileName: 'TANGEDCO_Oct_2026.pdf', evidenceRef: 'TANGEDCO_Oct_2026.pdf', createdAt: '2026-11-02 14:20', updatedAt: '2026-11-02 14:20', isEdited: false },
      { id: 'bill_5', month: '2026-11', type: 'ELECTRICITY', kwh: 5110, maxDemandKva: 365, powerFactor: 0.95, penaltyInr: 0, amountInr: 48135, dieselLiters: 90, dgHours: 12, tankerLoads: 3, rainwaterStpKl: 155, wasteDisposalRoute: 'Composted', solarKwh: 790, source: 'SCANNED BILL', fileName: 'TANGEDCO_Nov_2026.pdf', evidenceRef: 'TANGEDCO_Nov_2026.pdf', createdAt: '2026-12-02 10:05', updatedAt: '2026-12-02 10:05', isEdited: false },
      // FIX 2: Include realistic totalWaterKl (1180) and totalWasteKg (2150) slightly above metered room logs
      { id: 'bill_6', month: '2026-12', type: 'ELECTRICITY', kwh: 6180, maxDemandKva: 410, powerFactor: 0.89, penaltyInr: 12600, amountInr: 68940, dieselLiters: 85, dgHours: 11, tankerLoads: 4, totalWaterKl: 1180, rainwaterStpKl: 142, totalWasteKg: 2150, wasteDisposalRoute: 'Mixed / Unconfirmed', solarKwh: 640, source: 'SCANNED BILL', fileName: 'TANGEDCO_Dec_2026.pdf', evidenceRef: 'TANGEDCO_Dec_2026.pdf · Weighment_Dec.pdf', createdAt: '2026-12-22 16:30', updatedAt: '2026-12-22 16:30', isEdited: false },
    ],
    monthlyLogs: [
      // CS Computer Lab 2 (6 months)
      { month: '2026-07', roomName: 'CS Computer Lab 2', elecKwh: 2790, waterKl: 64, wasteWetKg: 18, wasteDryKg: 24, source: 'UPLOADED EXCEL', createdAt: '2026-08-03 10:20' },
      { month: '2026-08', roomName: 'CS Computer Lab 2', elecKwh: 2880, waterKl: 66, wasteWetKg: 19, wasteDryKg: 25, source: 'UPLOADED EXCEL', createdAt: '2026-09-02 11:10' },
      { month: '2026-09', roomName: 'CS Computer Lab 2', elecKwh: 3620, waterKl: 72, wasteWetKg: 20, wasteDryKg: 26, source: 'UPLOADED EXCEL', createdAt: '2026-10-03 09:45' },
      { month: '2026-10', roomName: 'CS Computer Lab 2', elecKwh: 3810, waterKl: 74, wasteWetKg: 21, wasteDryKg: 27, source: 'UPLOADED EXCEL', createdAt: '2026-11-02 14:25' },
      { month: '2026-11', roomName: 'CS Computer Lab 2', elecKwh: 2640, waterKl: 65, wasteWetKg: 17, wasteDryKg: 21, source: 'UPLOADED EXCEL', createdAt: '2026-12-02 10:10' },
      { month: '2026-12', roomName: 'CS Computer Lab 2', elecKwh: 2790, waterKl: 62, wasteWetKg: 16, wasteDryKg: 20, source: 'UPLOADED EXCEL', createdAt: '2026-12-22 16:35' },
      // Hostel Block Common & 20 Rooms (6 months — enables VERIFIED Water M&V)
      { month: '2026-07', roomName: 'Hostel Block Common & 20 Rooms', elecKwh: 1180, waterKl: 610, wasteWetKg: 420, wasteDryKg: 240, source: 'UPLOADED EXCEL', createdAt: '2026-08-03 10:20' },
      { month: '2026-08', roomName: 'Hostel Block Common & 20 Rooms', elecKwh: 1195, waterKl: 595, wasteWetKg: 410, wasteDryKg: 235, source: 'UPLOADED EXCEL', createdAt: '2026-09-02 11:10' },
      { month: '2026-09', roomName: 'Hostel Block Common & 20 Rooms', elecKwh: 1210, waterKl: 495, wasteWetKg: 405, wasteDryKg: 230, source: 'UPLOADED EXCEL', createdAt: '2026-10-03 09:45' },
      { month: '2026-10', roomName: 'Hostel Block Common & 20 Rooms', elecKwh: 1150, waterKl: 485, wasteWetKg: 395, wasteDryKg: 225, source: 'UPLOADED EXCEL', createdAt: '2026-11-02 14:25' },
      { month: '2026-11', roomName: 'Hostel Block Common & 20 Rooms', elecKwh: 1205, waterKl: 505, wasteWetKg: 415, wasteDryKg: 240, source: 'UPLOADED EXCEL', createdAt: '2026-12-02 10:10' },
      { month: '2026-12', roomName: 'Hostel Block Common & 20 Rooms', elecKwh: 1240, waterKl: 645, wasteWetKg: 430, wasteDryKg: 250, source: 'UPLOADED EXCEL', createdAt: '2026-12-22 16:35' },
      // Main Canteen & Mess (6 months — enables VERIFIED Waste M&V for Fix 1)
      { month: '2026-07', roomName: 'Main Canteen & Mess', elecKwh: 430, waterKl: 390, wasteWetKg: 760, wasteDryKg: 410, source: 'UPLOADED EXCEL', createdAt: '2026-08-03 10:20' },
      { month: '2026-08', roomName: 'Main Canteen & Mess', elecKwh: 425, waterKl: 385, wasteWetKg: 740, wasteDryKg: 400, source: 'UPLOADED EXCEL', createdAt: '2026-09-02 11:10' },
      { month: '2026-09', roomName: 'Main Canteen & Mess', elecKwh: 440, waterKl: 395, wasteWetKg: 640, wasteDryKg: 380, source: 'UPLOADED EXCEL', createdAt: '2026-10-03 09:45' },
      { month: '2026-10', roomName: 'Main Canteen & Mess', elecKwh: 410, waterKl: 375, wasteWetKg: 620, wasteDryKg: 370, source: 'UPLOADED EXCEL', createdAt: '2026-11-02 14:25' },
      { month: '2026-11', roomName: 'Main Canteen & Mess', elecKwh: 420, waterKl: 388, wasteWetKg: 650, wasteDryKg: 385, source: 'UPLOADED EXCEL', createdAt: '2026-12-02 10:10' },
      { month: '2026-12', roomName: 'Main Canteen & Mess', elecKwh: 435, waterKl: 400, wasteWetKg: 980, wasteDryKg: 560, source: 'UPLOADED EXCEL', createdAt: '2026-12-22 16:35' },
    ],
    monthlyBaselines: [],
    calendarEvents: [
      { id: 'cal_1', month: '2026-10', type: 'HOLIDAY', title: 'Diwali & Pooja Break', days: 4, scope: 'Academic Block A · Floor 1', createdAt: '2026-10-01 09:00' },
      { id: 'cal_2', month: '2026-11', type: 'EXAM', title: 'End-Semester Practicals', days: 5, scope: 'CS Computer Lab 2', createdAt: '2026-11-01 09:00' },
      { id: 'cal_3', month: '2026-12', type: 'EVENT', title: 'Winter Cultural & Hostel Feast', days: 2, scope: 'Hostel Wing A', createdAt: '2026-12-05 09:00' },
    ],
    tasks: [
      {
        id: 1,
        roomName: 'CS Computer Lab 2',
        resource: 'ELECTRICITY',
        unit: 'kWh/mo',
        title: 'Install 6:30 PM auto-off timer on 4 Split ACs & lab PCs',
        owner: 'R. Murugan (Electrician)',
        status: 'VERIFIED',
        baselineMonths: ['2026-09', '2026-10'],
        postMonths: ['2026-11', '2026-12'],
        beforeValue: 3715,
        afterValue: 2715,
        monthlySavingsInr: 8500,
        assumptions: 'Computed from logged months Sep–Oct (before) vs Nov–Dec (after) at flat ₹8.50/kWh HT tariff; 65 lab students held constant.',
        proofNote: 'After photo verified by HOD on WhatsApp',
        signedBy: 'Dr. S. Kavitha',
        createdAt: '2026-10-15 11:00',
        updatedAt: '2026-12-22 17:00',
        isEdited: false,
      },
      {
        id: 2,
        roomName: 'Hostel Block Common & 20 Rooms',
        resource: 'WATER',
        unit: 'kL/mo',
        title: 'Replace worn rooftop float valve to stop overflow',
        owner: 'K. Selvam (Plumber)',
        status: 'VERIFIED',
        baselineMonths: ['2026-07', '2026-08'],
        postMonths: ['2026-09', '2026-10'],
        beforeValue: 602.5,
        afterValue: 490,
        monthlySavingsInr: 11250,
        assumptions: '120 hostel students at 135 LPCD (IS 1172 norm = 486 kL/mo), ₹1,200 per 12 kL tanker.',
        proofNote: 'Float valve replaced — tank overflow stopped.',
        signedBy: 'Hostel Warden',
        createdAt: '2026-09-02 09:30',
        updatedAt: '2026-11-05 14:20',
        isEdited: false,
      },
      // FIX 1: Add VERIFIED Waste M&V task so all 3 divisions have a VERIFIED task with 3-row M&V
      {
        id: 103,
        roomName: 'Main Canteen & Mess',
        resource: 'WASTE',
        unit: 'kg/mo',
        title: 'Start wet waste composting & reduce over-production',
        owner: 'Housekeeping Supervisor',
        status: 'VERIFIED',
        baselineMonths: ['2026-07', '2026-08'],
        postMonths: ['2026-09', '2026-10'],
        monthlySavingsInr: 1200,
        assumptions: 'Computed from 2-month before/after collection weights at Rs.12/kg disposal cost.',
        proofNote: 'Compost bins installed — photo verified.',
        signedBy: 'Hostel Warden',
        isEdited: false,
        createdAt: '2026-09-05 11:00',
        updatedAt: '2026-11-04 16:30',
      },
    ],
    maintenance: [
      { id: 1, title: 'Clean Split AC Filters (saves 10-15% AC power)', role: 'AC Technician', due: 'Monthly', done: true },
      { id: 2, title: 'Wash Rooftop Solar Panels (dust cuts output by 15-25%)', role: 'Maintenance Staff', due: 'Every 15 days', done: false },
      { id: 3, title: 'Inspect Capacitor Bank (stops Power Factor EB fines)', role: 'College Electrician', due: 'Monthly', done: false },
      { id: 4, title: 'Check Overhead Tank Float Valves (stops roof overflows)', role: 'College Plumber', due: 'Weekly', done: false },
    ],
    waLogs: [
      { id: 1, time: '2026-12-18 17:42', sender: 'R. Murugan (Electrician)', message: 'Installed 6:30 PM AC timer in CS Computer Lab 2. Attached after-photo.' },
      { id: 2, time: '2026-12-20 09:15', sender: 'K. Selvam (Plumber)', message: 'Checked Hostel Wing A overhead tank valve, replacement ordered.' },
    ],
    inspectionLogs: [
      {
        id: 1,
        date: '2026-12-19',
        location: 'Hostel Block Common & 20 Rooms (Overhead Tank)',
        resource: 'WATER',
        inspector: 'M. Karthik (Campus Plumber)',
        finding: 'Float valve ball cracked; slow continuous overflow into roof drain during night hours.',
        actionTaken: 'Replaced brass float valve and logged follow-up tank check.',
        evidenceFile: 'hostel_float_valve_inspection_dec19.jpg',
        createdAt: '2026-12-19 11:30',
      },
      {
        id: 2,
        date: '2026-12-21',
        location: 'Main Canteen & Mess (Compost Yard)',
        resource: 'WASTE',
        inspector: 'S. Devi (Housekeeping Supervisor)',
        finding: 'Unsegregated plastic cups mixed into wet food bin after symposium lunch.',
        actionTaken: 'Added color-coded bin signage and separated wet waste for campus composting pit.',
        evidenceFile: 'canteen_weighslip_dec21.pdf',
        createdAt: '2026-12-21 15:10',
      },
    ],
  };

  // Pre-populate frozen baselines for all 6 seed months
  ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'].forEach((m) => {
    freezeMonthBaselines(demo, m);
  });
  return demo;
}

function ensureWorkspaceTable() {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS workspace_store (
      mode_key TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
}

function syncFrozenBaselinesToSqlite(mode: 'REAL' | 'DEMO', data: CampusWorkspace) {
  const db = getDb();
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO monthly_baselines
      (mode_key, room_id, period_month, expected_elec_kwh, expected_water_kl, expected_waste_kg, tariff_snapshot, occupancy_snapshot, operating_days_snapshot, frozen_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  (data.monthlyBaselines || []).forEach((b) => {
    stmt.run(
      mode,
      b.roomId,
      b.periodMonth,
      b.expectedElecKwh,
      b.expectedWaterKl,
      b.expectedWasteKg,
      b.tariffSnapshot,
      b.occupancySnapshot,
      b.operatingDaysSnapshot,
      b.frozenAt
    );
  });
}

export function getWorkspace(mode: 'REAL' | 'DEMO'): CampusWorkspace {
  ensureWorkspaceTable();
  const db = getDb();
  const row = db.prepare('SELECT payload FROM workspace_store WHERE mode_key = ?').get(mode) as
    | { payload: string }
    | undefined;

  if (row?.payload) {
    try {
      const parsed = JSON.parse(row.payload) as CampusWorkspace;
      if (parsed.isSynthetic === undefined) parsed.isSynthetic = mode === 'DEMO';
      if (!parsed.monthlyBaselines) parsed.monthlyBaselines = [];

      // Lazy-migrate existing logged months into frozen baselines without overwriting
      const loggedMonths = new Set<string>();
      (parsed.bills || []).forEach((b) => loggedMonths.add(b.month));
      (parsed.monthlyLogs || []).forEach((l) => loggedMonths.add(l.month));
      const beforeLen = parsed.monthlyBaselines.length;
      loggedMonths.forEach((m) => freezeMonthBaselines(parsed, m));
      if (parsed.monthlyBaselines.length > beforeLen) {
        saveWorkspace(mode, parsed);
      } else {
        syncFrozenBaselinesToSqlite(mode, parsed);
      }
      return parsed;
    } catch {
      // Fallback to fresh seed if corrupted
    }
  }

  const initial = mode === 'DEMO' ? createDemoWorkspace() : createEmptyRealWorkspace();
  saveWorkspace(mode, initial);
  return initial;
}

export function saveWorkspace(mode: 'REAL' | 'DEMO', data: CampusWorkspace): CampusWorkspace {
  ensureWorkspaceTable();
  const db = getDb();
  data.isSynthetic = mode === 'DEMO';
  if (!data.monthlyBaselines) data.monthlyBaselines = [];
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO workspace_store (mode_key, payload, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(mode_key) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`
  ).run(mode, JSON.stringify(data), now);
  syncFrozenBaselinesToSqlite(mode, data);
  return data;
}

export function resetDemoWorkspace(): CampusWorkspace {
  const fresh = createDemoWorkspace();
  return saveWorkspace('DEMO', fresh);
}

export function resetRealWorkspace(): CampusWorkspace {
  const fresh = createEmptyRealWorkspace();
  return saveWorkspace('REAL', fresh);
}
