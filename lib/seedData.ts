import { getDb } from './db';
import { computeExpectedZoneLoads } from './auditEngine';
import type { CampusCalendarEntry, RoomPresetOrAppliance, Zone } from './types';

export function ensureSeeded(): void {
  const db = getDb();
  const count = db.prepare('SELECT COUNT(*) as cnt FROM campuses').get() as { cnt: number };
  if (count.cnt === 0) {
    seedDatabase(false);
  }
}

export function seedDatabase(forceReset = false): { seeded: boolean; message: string } {
  const db = getDb();

  if (forceReset) {
    db.exec(`
      DELETE FROM live_ticks;
      DELETE FROM evidence_media;
      DELETE FROM conservation_tasks;
      DELETE FROM maintenance_schedules;
      DELETE FROM users;
      DELETE FROM sensor_nodes;
      DELETE FROM utility_logs;
      DELETE FROM campus_bills_and_fuels;
      DELETE FROM campus_calendar;
      DELETE FROM room_presets_and_appliances;
      DELETE FROM zones;
      DELETE FROM campuses;
      DELETE FROM sim_state;
    `);
  } else {
    const existing = db.prepare('SELECT COUNT(*) as cnt FROM campuses').get() as { cnt: number };
    if (existing.cnt > 0) {
      return { seeded: false, message: 'Database already populated (idempotent seed skipped).' };
    }
  }

  const insertCampus = db.prepare(`
    INSERT INTO campuses (trust_name, campus_name, city, sanctioned_load_kva, ht_tariff_inr, diesel_rate_inr)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const mainCampusId = Number(
    insertCampus.run(
      'Sri Vidya Educational Trust',
      'Sri Vidya Engineering College (Main Campus)',
      'Puducherry',
      500,
      8.5,
      94.0
    ).lastInsertRowid
  );

  // Sister colleges for Multi-Campus Trust Dashboard (/trust)
  const sisterCampuses = [
    ['Sri Vidya Educational Trust', 'Sri Vidya Institute of Medical Sciences', 'Chennai', 850, 8.9, 94.5],
    ['Sri Vidya Educational Trust', 'Sri Vidya Arts & Science College', 'Coimbatore', 320, 8.2, 93.8],
    ['Sri Vidya Educational Trust', 'Sri Vidya Polytechnic Campus', 'Trichy', 240, 8.1, 93.5],
  ] as const;

  const sisterIds: number[] = [];
  for (const sc of sisterCampuses) {
    sisterIds.push(Number(insertCampus.run(...sc).lastInsertRowid));
  }

  // 4 Zones on Main Campus
  const insertZone = db.prepare(`
    INSERT INTO zones (
      campus_id, block_name, zone_name, zone_type, area_sqm, default_occupancy,
      target_eui, target_water_lpcd, target_waste_kg, benchmark_ref, elec_rate_inr, water_rate_inr
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const csLabId = Number(
    insertZone.run(
      mainCampusId,
      'CS Block',
      'CS Lab Floor 2',
      'LAB',
      420,
      120,
      14.5,
      45,
      0.35,
      'BEE Academic Lab Standard / IS 1172',
      8.5,
      85.0
    ).lastInsertRowid
  );

  const classroomId = Number(
    insertZone.run(
      mainCampusId,
      'Academic Block 1',
      'Classroom Block 1',
      'CLASSROOM',
      950,
      480,
      5.2,
      45,
      0.25,
      'BEE Academic Classroom Standard / IS 1172',
      8.5,
      85.0
    ).lastInsertRowid
  );

  const hostelId = Number(
    insertZone.run(
      mainCampusId,
      'Hostel Complex',
      'Hostel Wing A',
      'HOSTEL',
      1400,
      260,
      7.8,
      135,
      0.55,
      'BEE Residential Hostel Standard / IS 1172 (135 LPCD)',
      8.5,
      85.0
    ).lastInsertRowid
  );

  const commonId = Number(
    insertZone.run(
      mainCampusId,
      'Central Utilities',
      'Common / Shared Loads',
      'COMMON_AREA',
      600,
      200,
      6.5,
      30,
      0.4,
      'Campus Common Utility Baseline / CPCB Waste Norms',
      8.5,
      85.0
    ).lastInsertRowid
  );

  // Add sample zones & logs for sister campuses (so /trust has grounded SQLite data)
  for (let i = 0; i < sisterIds.length; i++) {
    const sid = sisterIds[i];
    const zId = Number(
      insertZone.run(
        sid,
        'Main Academic Block',
        'Primary Campus Meter',
        i === 0 ? 'LAB' : 'CLASSROOM',
        1200 + i * 250,
        500 + i * 100,
        i === 0 ? 13.0 : 6.0,
        45,
        0.3,
        'BEE Academic Standard / IS 1172',
        8.5,
        85.0
      ).lastInsertRowid
    );
    const euiMult = i === 0 ? 13.8 : i === 1 ? 5.6 : 6.9;
    const area = 1200 + i * 250;
    db.prepare(`
      INSERT INTO utility_logs (
        zone_id, period_month, elec_kwh, water_kl, waste_wet_kg, waste_dry_kg, waste_ewaste_kg,
        occupancy_snapshot, operating_days_snapshot, expected_elec_kwh, expected_water_kl, expected_waste_kg,
        tariff_elec_snapshot, tariff_water_snapshot, data_source
      ) VALUES (?, '2026-12', ?, ?, ?, ?, ?, ?, 22, ?, ?, ?, 8.5, 85.0, 'SYNTHETIC BASELINE')
    `).run(
      zId,
      Math.round(area * euiMult),
      Math.round((500 + i * 100) * 45 * 22 / 1000),
      95 + i * 12,
      82 + i * 10,
      0,
      500 + i * 100,
      Math.round(area * (i === 0 ? 13.0 : 6.0)),
      Math.round((500 + i * 100) * 45 * 22 / 1000),
      (500 + i * 100) * 0.3
    );

    db.prepare(`
      INSERT INTO campus_bills_and_fuels (
        campus_id, period_month, eb_kwh, eb_max_demand_kva, eb_power_factor, eb_penalty_inr, eb_total_inr,
        solar_kwh, dg_liters, dg_hours, dg_cost_inr, tanker_loads, tanker_kl, tanker_cost_inr, stp_recycled_kl,
        ocr_verified, data_source
      ) VALUES (?, '2026-12', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'SCANNED BILL')
    `).run(
      sid,
      Math.round(area * euiMult * 2.1),
      i === 0 ? 790 : i === 1 ? 265 : 232,
      i === 2 ? 0.89 : 0.97,
      i === 2 ? 18500 : 0,
      Math.round(area * euiMult * 2.1 * 8.5) + (i === 2 ? 18500 : 0),
      i === 0 ? 9200 : i === 1 ? 4800 : 1200,
      i === 0 ? 640 : i === 1 ? 210 : 390,
      i === 0 ? 32 : i === 1 ? 14 : 20,
      (i === 0 ? 640 : i === 1 ? 210 : 390) * 94,
      i === 0 ? 12 : 4,
      (i === 0 ? 12 : 4) * 12,
      (i === 0 ? 12 : 4) * 1400,
      i === 0 ? 180 : 65
    );
  }

  // Room Presets + Heavy Appliances for Main Campus Zones
  const insertLoad = db.prepare(`
    INSERT INTO room_presets_and_appliances (
      zone_id, is_preset, room_count, name, category, wattage_w, duty_cycle, standby_watts, quantity, hours_per_day
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // CS Lab Floor 2
  insertLoad.run(csLabId, 1, 2, '30-PC Computer Lab Preset (Lights & Fans)', 'Lighting', 420, 1.0, 0, 1, 9);
  insertLoad.run(csLabId, 0, 1, 'Lab Desktop Workstations', 'IT', 180, 1.0, 8, 60, 8);
  insertLoad.run(csLabId, 0, 1, '2-Ton Split ACs (CS Lab)', 'HVAC', 2100, 0.65, 8, 6, 8);
  insertLoad.run(csLabId, 0, 1, 'Department Server Rack', 'IT', 1400, 1.0, 0, 1, 24);

  // Classroom Block 1
  insertLoad.run(classroomId, 1, 12, '60-Seat Classroom Preset (LEDs + Fans)', 'Lighting', 680, 1.0, 0, 1, 7);
  insertLoad.run(classroomId, 0, 1, 'Smart Projectors', 'IT', 260, 0.7, 5, 12, 5);
  insertLoad.run(classroomId, 0, 1, 'Seminar Hall 2-Ton ACs', 'HVAC', 2100, 0.65, 8, 4, 4);

  // Hostel Wing A
  insertLoad.run(hostelId, 1, 80, 'Hostel Room Preset (LED + Ceiling Fan)', 'Lighting', 95, 1.0, 0, 1, 10);
  insertLoad.run(hostelId, 0, 1, 'Solar-Backup Water Heaters', 'Other', 3000, 0.4, 0, 8, 4);
  insertLoad.run(hostelId, 0, 1, 'Hostel Overhead Sump Pump (5 HP)', 'Motor/Pump', 3700, 0.85, 0, 2, 5);

  // Common / Shared Loads
  insertLoad.run(commonId, 0, 1, 'Corridor & Street LED Lighting', 'Lighting', 45, 1.0, 0, 90, 11);
  insertLoad.run(commonId, 0, 1, 'Main Borewell Pump (7.5 HP)', 'Motor/Pump', 5500, 0.9, 0, 2, 6);
  insertLoad.run(commonId, 0, 1, 'Passenger Lifts (2 Blocks)', 'Motor/Pump', 4200, 0.35, 60, 2, 12);

  // Campus Calendar (6 months: 2026-07 to 2026-12, including Exams & Cultural Fest)
  const insertCal = db.prepare(`
    INSERT INTO campus_calendar (
      campus_id, period_month, operating_days, season_tag, season_ac_factor,
      event_type, event_extra_kwh, event_extra_water_kl, event_extra_waste_kg, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const calendarMonths: Array<Omit<CampusCalendarEntry, 'id' | 'campus_id'>> = [
    {
      period_month: '2026-07',
      operating_days: 23,
      season_tag: 'SUMMER',
      season_ac_factor: 1.25,
      event_type: 'REGULAR',
      event_extra_kwh: 0,
      event_extra_water_kl: 0,
      event_extra_waste_kg: 0,
      notes: 'Odd semester start — warm weather cooling load',
    },
    {
      period_month: '2026-08',
      operating_days: 22,
      season_tag: 'MONSOON',
      season_ac_factor: 1.0,
      event_type: 'REGULAR',
      event_extra_kwh: 0,
      event_extra_water_kl: 0,
      event_extra_waste_kg: 0,
      notes: 'Normal classes',
    },
    {
      period_month: '2026-09',
      operating_days: 22,
      season_tag: 'MONSOON',
      season_ac_factor: 1.0,
      event_type: 'REGULAR',
      event_extra_kwh: 0,
      event_extra_water_kl: 0,
      event_extra_waste_kg: 0,
      notes: 'CS Lab AC timer fault + HT capacitor bank tripped',
    },
    {
      period_month: '2026-10',
      operating_days: 21,
      season_tag: 'MONSOON',
      season_ac_factor: 1.0,
      event_type: 'FESTIVAL_EVENT',
      event_extra_kwh: 950,
      event_extra_water_kl: 45,
      event_extra_waste_kg: 65,
      notes: 'Annual Cultural Fest — 800 guests, stage lighting & stalls',
    },
    {
      period_month: '2026-11',
      operating_days: 20,
      season_tag: 'WINTER',
      season_ac_factor: 0.85,
      event_type: 'EXAMS',
      event_extra_kwh: 0,
      event_extra_water_kl: 0,
      event_extra_waste_kg: 0,
      notes: 'End-semester university examinations',
    },
    {
      period_month: '2026-12',
      operating_days: 18,
      season_tag: 'WINTER',
      season_ac_factor: 0.85,
      event_type: 'REGULAR',
      event_extra_kwh: 0,
      event_extra_water_kl: 0,
      event_extra_waste_kg: 0,
      notes: 'Project viva + winter break transition',
    },
  ];

  for (const c of calendarMonths) {
    insertCal.run(
      mainCampusId,
      c.period_month,
      c.operating_days,
      c.season_tag,
      c.season_ac_factor,
      c.event_type,
      c.event_extra_kwh,
      c.event_extra_water_kl,
      c.event_extra_waste_kg,
      c.notes
    );
  }

  // Generate 6 months of [SYNTHETIC BASELINE] utility_logs for Main Campus zones
  const zones = db.prepare('SELECT * FROM zones WHERE campus_id = ?').all(mainCampusId) as Zone[];
  const insertLog = db.prepare(`
    INSERT INTO utility_logs (
      zone_id, period_month, elec_kwh, water_kl, waste_wet_kg, waste_dry_kg, waste_ewaste_kg,
      occupancy_snapshot, operating_days_snapshot, expected_elec_kwh, expected_water_kl, expected_waste_kg,
      tariff_elec_snapshot, tariff_water_snapshot, data_source
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SYNTHETIC BASELINE')
  `);

  const deterministicJitter = [0.98, 1.01, 0.99, 1.02, 0.97, 1.0];

  for (const z of zones) {
    const items = db
      .prepare('SELECT * FROM room_presets_and_appliances WHERE zone_id = ?')
      .all(z.id) as RoomPresetOrAppliance[];

    calendarMonths.forEach((cal, idx) => {
      const occ =
        cal.event_type === 'EXAMS'
          ? z.zone_type === 'LAB'
            ? Math.round(z.default_occupancy * 0.7)
            : Math.round(z.default_occupancy * 1.1)
          : z.default_occupancy;

      const zoneCal: Partial<CampusCalendarEntry> = {
        ...cal,
        // Split festival extra proportionally across zones (mainly Common + Classroom)
        event_extra_kwh:
          cal.event_type === 'FESTIVAL_EVENT'
            ? z.zone_type === 'COMMON_AREA'
              ? 650
              : z.zone_type === 'CLASSROOM'
              ? 300
              : 0
            : 0,
        event_extra_water_kl:
          cal.event_type === 'FESTIVAL_EVENT' && z.zone_type === 'COMMON_AREA' ? 45 : 0,
        event_extra_waste_kg:
          cal.event_type === 'FESTIVAL_EVENT' && z.zone_type === 'COMMON_AREA' ? 65 : 0,
      };

      const expected = computeExpectedZoneLoads(z, items, zoneCal, occ);
      const jitter = deterministicJitter[idx];

      // Plant realistic story:
      // - CS Lab had an AC_LEFT_ON spike in 2026-08 & 2026-09 (+28% / +32%), fixed before 2026-11 & 2026-12!
      // - Hostel Wing A has an active WATER_LEAK spike in 2026-12 (+36%) for open alert demo!
      let elecMult = jitter;
      let waterMult = jitter;
      let wasteMult = jitter;

      if (z.id === csLabId && (cal.period_month === '2026-08' || cal.period_month === '2026-09')) {
        elecMult = cal.period_month === '2026-08' ? 1.28 : 1.32;
      }
      if (z.id === csLabId && (cal.period_month === '2026-11' || cal.period_month === '2026-12')) {
        elecMult = 0.94;
      }
      if (z.id === hostelId && cal.period_month === '2026-12') {
        waterMult = 1.36;
      }

      const actualElec = Math.round(expected.expected_elec_kwh * elecMult * 10) / 10;
      const actualWater = Math.round(expected.expected_water_kl * waterMult * 10) / 10;
      const totalWaste = Math.round(expected.expected_waste_kg * wasteMult * 10) / 10;
      const wetRatio = z.zone_type === 'HOSTEL' ? 0.62 : 0.48;
      const wasteWet = Math.round(totalWaste * wetRatio * 10) / 10;
      const wasteDry = Math.round((totalWaste - wasteWet) * 10) / 10;
      const ewaste = z.id === csLabId && cal.period_month === '2026-10' ? 42.5 : 0;

      insertLog.run(
        z.id,
        cal.period_month,
        actualElec,
        actualWater,
        wasteWet,
        wasteDry,
        ewaste,
        occ,
        cal.operating_days,
        expected.expected_elec_kwh,
        expected.expected_water_kl,
        expected.expected_waste_kg,
        z.elec_rate_inr,
        z.water_rate_inr
      );
    });
  }

  // 6 months of Campus Bills & Fuels (including 2026-09 Power Factor fine & 2026-12 Solar Dust Drop)
  const insertBill = db.prepare(`
    INSERT INTO campus_bills_and_fuels (
      campus_id, period_month, eb_kwh, eb_max_demand_kva, eb_power_factor, eb_penalty_inr, eb_total_inr,
      solar_kwh, dg_liters, dg_hours, dg_cost_inr, tanker_loads, tanker_kl, tanker_cost_inr, stp_recycled_kl,
      bill_file_path, ocr_verified, data_source
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'SCANNED BILL')
  `);

  const billsData = [
    ['2026-07', 42800, 442, 0.97, 0, 363800, 8400, 410, 22, 38540, 14, 168, 19600, 145, 'tangedco_2026_07.pdf'],
    ['2026-08', 41200, 438, 0.96, 0, 350200, 7950, 380, 20, 35720, 10, 120, 14000, 152, 'tangedco_2026_08.pdf'],
    ['2026-09', 43600, 482, 0.87, 34200, 404800, 7800, 440, 23, 41360, 11, 132, 15400, 148, 'tangedco_2026_09.pdf'],
    ['2026-10', 44100, 465, 0.95, 0, 374850, 7600, 395, 21, 37130, 12, 144, 16800, 155, 'tangedco_2026_10.pdf'],
    ['2026-11', 37900, 418, 0.98, 0, 322150, 7450, 310, 17, 29140, 8, 96, 11200, 142, 'tangedco_2026_11.pdf'],
    ['2026-12', 36400, 481, 0.89, 26800, 336200, 5920, 355, 16, 33370, 9, 108, 12600, 140, 'tangedco_2026_12.pdf'],
  ] as const;

  for (const b of billsData) {
    insertBill.run(mainCampusId, ...b);
  }

  // 3 Starter Sensor Nodes (matching blueprint JSON schemas)
  const insertNode = db.prepare(`
    INSERT INTO sensor_nodes (
      node_id, zone_id, resource_type, sensor_type, is_simulated, fault_mode, battery_pct, grid_online, last_ping
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
  `);

  insertNode.run('NODE-B2-ELEC', csLabId, 'ELECTRICITY', 'HW_CT_CLAMP', 1, 'NONE', 96.0, 1);
  insertNode.run('NODE-TANK1-WATER', hostelId, 'WATER', 'HW_TANK_ULTRASONIC', 1, 'WATER_LEAK', 88.0, 1);
  insertNode.run('NODE-YARD-WASTE', commonId, 'WASTE', 'HW_CENTRAL_PAD', 1, 'NONE', 92.0, 1);

  // Initial Live Ticks
  const insertTick = db.prepare(`
    INSERT INTO live_ticks (node_id, timestamp, instant_value, unit, extra_json)
    VALUES (?, ?, ?, ?, ?)
  `);

  const nowIso = new Date().toISOString();
  insertTick.run(
    'NODE-B2-ELEC',
    nowIso,
    14.6,
    'kW',
    JSON.stringify({
      node_id: 'NODE-B2-ELEC',
      zone_id: csLabId,
      resource_type: 'ELECTRICITY',
      sensor_type: 'HW_CT_CLAMP',
      power_kw: 14.6,
      elec_kwh: 4.82,
      grid_online: true,
      is_simulated: true,
    })
  );
  insertTick.run(
    'NODE-TANK1-WATER',
    nowIso,
    78.4,
    '% tank',
    JSON.stringify({
      node_id: 'NODE-TANK1-WATER',
      zone_id: hostelId,
      resource_type: 'WATER',
      sensor_type: 'HW_TANK_ULTRASONIC',
      tank_level_pct: 78.4,
      pump_running: true,
      water_kl: 1.85,
      is_simulated: true,
    })
  );
  insertTick.run(
    'NODE-YARD-WASTE',
    nowIso,
    29.7,
    'kg',
    JSON.stringify({
      node_id: 'NODE-YARD-WASTE',
      zone_id: commonId,
      resource_type: 'WASTE',
      sensor_type: 'HW_CENTRAL_PAD',
      waste_wet_kg: 18.5,
      waste_dry_kg: 11.2,
      waste_ewaste_kg: 0.0,
      is_simulated: true,
    })
  );

  // Sim State (single row id = 1)
  db.prepare(`INSERT INTO sim_state (id, current_month, is_live_running) VALUES (1, '2026-12', 1)`).run();

  // Conservation Tasks (1 VERIFIED with M&V, 1 OPEN for Hostel Water Leak)
  const insertTask = db.prepare(`
    INSERT INTO conservation_tasks (
      zone_id, resource_type, anomaly_reason, assigned_to, action_taken, status,
      baseline_months_json, post_months_json, assumptions_text,
      verified_by, verified_role, verified_at, evidence_note, revision_num
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const verifiedTaskId = Number(
    insertTask.run(
      csLabId,
      'ELECTRICITY',
      '3-Way Check (HIGH): CS Lab Floor 2 electricity +30% above expected load in Aug–Sep 2026. Primary Suspect: HVAC left running after 6 PM.',
      'R. Murugan (Estate Electrician)',
      'Installed automatic 6:30 PM contactor timer on 6 split ACs and cleaned indoor coil filters.',
      'VERIFIED',
      JSON.stringify(['2026-08', '2026-09']),
      JSON.stringify(['2026-11', '2026-12']),
      'Tariff locked at ₹8.50/kWh zone snapshot. Operating days normalized via campus_calendar (22d baseline vs 19d post-fix).',
      'Dr. S. Kavitha',
      'IQAC Coordinator',
      '2026-12-20T11:30:00Z',
      'Verified against CT clamp logs and geo-tagged timer installation photo from WhatsApp.',
      1
    ).lastInsertRowid
  );

  const openTaskId = Number(
    insertTask.run(
      hostelId,
      'WATER',
      '3-Way Check (HIGH) + Midnight Tank Drop: Hostel Wing A water +36% above IS 1172 target (135 LPCD). Tank dropped 4.8% between 1 AM and 4 AM with pump OFF.',
      'K. Selvam (Campus Plumber)',
      'Inspecting 2nd-floor washroom flush valves and overhead float switch.',
      'OPEN',
      JSON.stringify(['2026-12']),
      JSON.stringify([]),
      'Comparing against 135 LPCD hostel benchmark and midnight ultrasonic drop logs.',
      null,
      null,
      null,
      null,
      1
    ).lastInsertRowid
  );

  // Evidence Media (Geo-tagged Before/After Photos, WhatsApp Meter, E-Waste Slip)
  const insertMedia = db.prepare(`
    INSERT INTO evidence_media (
      task_id, campus_id, zone_id, media_type, file_path, caption, gps_lat, gps_lng, captured_at, source_channel
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertMedia.run(
    verifiedTaskId,
    mainCampusId,
    csLabId,
    'BEFORE_PHOTO',
    '/evidence/cs_lab_ac_before.jpg',
    'CS Lab Floor 2 distribution panel — 4 ACs still drawing 9.2 kW at 7:45 PM',
    11.9416,
    79.8083,
    '2026-09-18T19:45:00Z',
    'WHATSAPP'
  );
  insertMedia.run(
    verifiedTaskId,
    mainCampusId,
    csLabId,
    'AFTER_PHOTO',
    '/evidence/cs_lab_timer_after.jpg',
    'Digital auto-cutoff timer wired to HVAC contactor; after-hours load dropped to 0.4 kW',
    11.9416,
    79.8083,
    '2026-10-05T15:20:00Z',
    'WHATSAPP'
  );
  insertMedia.run(
    openTaskId,
    mainCampusId,
    hostelId,
    'WHATSAPP_METER',
    '/evidence/hostel_tank_overflow.jpg',
    'Plumber WhatsApp log: Float valve worn out on Hostel Wing A rooftop tank',
    11.9421,
    79.8091,
    '2026-12-21T08:15:00Z',
    'WHATSAPP'
  );
  insertMedia.run(
    null,
    mainCampusId,
    csLabId,
    'EWASTE_SLIP',
    '/evidence/ewaste_batch_oct2026.pdf',
    'Authorized Recycler Handover Slip — 42.5 kg (14 CRT/LCD monitors, 22 keyboards, 6 UPS units) to GreenCycle TNPCB Certified',
    11.9416,
    79.8083,
    '2026-10-22T14:00:00Z',
    'PORTAL_UPLOAD'
  );

  // Preventive Maintenance Schedules
  const insertMaint = db.prepare(`
    INSERT INTO maintenance_schedules (
      campus_id, title, category, assigned_role, cadence_days, next_due_date, last_completed_at, whatsapp_enabled, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  insertMaint.run(
    mainCampusId,
    'Wash Rooftop Solar Panels (Block A & B — prevents 15–25% dust loss)',
    'Solar',
    'Housekeeping & Electrical',
    21,
    '2026-12-23',
    '2026-11-28',
    'DUE_SOON'
  );
  insertMaint.run(
    mainCampusId,
    'Inspect HT APFC Capacitor Bank (prevents Power Factor < 0.90 fines)',
    'HT Electrical',
    'Estate Electrician',
    30,
    '2026-12-20',
    '2026-11-18',
    'OVERDUE'
  );
  insertMaint.run(
    mainCampusId,
    'Clean Split AC Filters (CS Labs & Seminar Hall)',
    'HVAC',
    'HVAC Technician',
    45,
    '2027-01-10',
    '2026-11-26',
    'UPCOMING'
  );
  insertMaint.run(
    mainCampusId,
    'Check Overhead Tank Float Valves & Midnight Leak Baseline',
    'Plumbing',
    'Campus Plumber',
    30,
    '2026-12-28',
    '2026-11-28',
    'UPCOMING'
  );

  // Users (for AUTH_MODE=roles)
  const insertUser = db.prepare(`
    INSERT INTO users (campus_id, name, role, phone, email)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertUser.run(mainCampusId, 'R. Murugan', 'STAFF', '+91-98400-11223', 'murugan.elec@srividya.edu.in');
  insertUser.run(mainCampusId, 'V. Rajeshwari', 'ESTATE_OFFICER', '+91-98400-33445', 'estate@srividya.edu.in');
  insertUser.run(mainCampusId, 'Dr. S. Kavitha', 'IQAC_COORDINATOR', '+91-98400-55667', 'iqac@srividya.edu.in');
  insertUser.run(mainCampusId, 'M. Balasubramanian', 'TRUSTEE', '+91-98400-77889', 'trustee@srividya.edu.in');

  return { seeded: true, message: 'Seeded 4 campuses, 4 main zones, 6 months baseline logs, HT bills, 3 sensor nodes, tasks, and maintenance schedules.' };
}
