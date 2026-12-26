import { getDb } from './db';
import { computeExpectedZoneLoads } from './auditEngine';
import { ensureSeeded, seedDatabase } from './seedData';
import type {
  CampusCalendarEntry,
  FaultMode,
  LiveTick,
  RoomPresetOrAppliance,
  SensorNode,
  Zone,
} from './types';

function noise4Pct(): number {
  return 1 + (Math.random() * 2 - 1) * 0.04;
}

export function incrementMonth(periodMonth: string): string {
  const [yStr, mStr] = periodMonth.split('-');
  let year = Number(yStr);
  let month = Number(mStr) + 1;
  if (month > 12) {
    month = 1;
    year += 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function trimLiveTicks(): void {
  const db = getDb();
  db.prepare(`
    DELETE FROM live_ticks
    WHERE id NOT IN (
      SELECT id FROM live_ticks ORDER BY id DESC LIMIT 50
    )
  `).run();
}

/**
 * Generates one realistic virtual live tick per simulated sensor node
 * matching the exact hardware JSON schema (CT Clamp, Ultrasonic Tank, Central Waste Pad).
 */
export function generateVirtualLiveTicks(): LiveTick[] {
  ensureSeeded();
  const db = getDb();
  const simNodes = db
    .prepare('SELECT * FROM sensor_nodes WHERE is_simulated = 1')
    .all() as SensorNode[];

  const nowIso = new Date().toISOString();
  const inserted: LiveTick[] = [];

  for (const node of simNodes) {
    const zone = db.prepare('SELECT * FROM zones WHERE id = ?').get(node.zone_id) as Zone | undefined;
    if (!zone) continue;

    let instantValue = 0;
    let unit = '';
    let payload: Record<string, unknown> = {};

    if (node.resource_type === 'ELECTRICITY') {
      const baseKw = 14.2 * noise4Pct();
      const faultMult = node.fault_mode === 'AC_LEFT_ON' ? 1.3 : 1.0;
      const powerKw = Math.round(baseKw * faultMult * 100) / 100;
      const elecKwh = Math.round((powerKw / 3) * 100) / 100;
      instantValue = powerKw;
      unit = 'kW';
      payload = {
        node_id: node.node_id,
        zone_id: node.zone_id,
        resource_type: 'ELECTRICITY',
        sensor_type: node.sensor_type,
        timestamp: nowIso,
        power_kw: powerKw,
        elec_kwh: elecKwh,
        grid_online: node.grid_online === 1,
        fault_mode: node.fault_mode,
        is_simulated: true,
      };
    } else if (node.resource_type === 'WATER') {
      const isOverflow = node.fault_mode === 'TANK_OVERFLOW';
      const isLeak = node.fault_mode === 'WATER_LEAK';
      const tankPct = isOverflow
        ? Math.min(99.8, Math.round((96 + Math.random() * 3.5) * 10) / 10)
        : isLeak
        ? Math.round((62 + Math.random() * 6) * 10) / 10
        : Math.round((76 + Math.random() * 8) * 10) / 10;
      const waterKl = Math.round(1.65 * noise4Pct() * (isLeak || isOverflow ? 1.35 : 1.0) * 100) / 100;
      instantValue = tankPct;
      unit = '% tank';
      payload = {
        node_id: node.node_id,
        zone_id: node.zone_id,
        resource_type: 'WATER',
        sensor_type: node.sensor_type,
        timestamp: nowIso,
        tank_level_pct: tankPct,
        pump_running: !isLeak,
        water_kl: waterKl,
        midnight_drop_pct: isLeak ? 4.4 : 0.3,
        fault_mode: node.fault_mode,
        is_simulated: true,
      };
    } else {
      const faultMult = node.fault_mode === 'WASTE_SPIKE' ? 1.4 : 1.0;
      const wetKg = Math.round(18.0 * noise4Pct() * faultMult * 10) / 10;
      const dryKg = Math.round(11.0 * noise4Pct() * (node.fault_mode === 'WASTE_SPIKE' ? 0.7 : 1.0) * 10) / 10;
      instantValue = Math.round((wetKg + dryKg) * 10) / 10;
      unit = 'kg';
      payload = {
        node_id: node.node_id,
        zone_id: node.zone_id,
        resource_type: 'WASTE',
        sensor_type: node.sensor_type,
        timestamp: nowIso,
        waste_wet_kg: wetKg,
        waste_dry_kg: dryKg,
        waste_ewaste_kg: 0.0,
        fault_mode: node.fault_mode,
        is_simulated: true,
      };
    }

    const res = db
      .prepare(
        `INSERT INTO live_ticks (node_id, timestamp, instant_value, unit, extra_json) VALUES (?, ?, ?, ?, ?)`
      )
      .run(node.node_id, nowIso, instantValue, unit, JSON.stringify(payload));

    db.prepare(`UPDATE sensor_nodes SET last_ping = ? WHERE node_id = ?`).run(nowIso, node.node_id);

    inserted.push({
      id: Number(res.lastInsertRowid),
      node_id: node.node_id,
      timestamp: nowIso,
      instant_value: instantValue,
      unit,
      extra_json: JSON.stringify(payload),
    });
  }

  trimLiveTicks();
  return inserted;
}

/**
 * Checks whether a tank reading between 1 AM and 4 AM with pump OFF indicates a midnight leak (>2% drop).
 */
export function checkMidnightTankLeak(
  nodeId: string,
  timestampIso: string,
  tankLevelPct: number,
  pumpRunning: boolean
): { leakDetected: boolean; dropPct: number } {
  const dt = new Date(timestampIso);
  const hour = dt.getUTCHours();
  // Accept either 1-4 AM UTC/local or explicit test hour
  const inMidnightWindow = hour >= 1 && hour <= 4;
  if (!inMidnightWindow || pumpRunning) {
    return { leakDetected: false, dropPct: 0 };
  }

  const db = getDb();
  const prev = db
    .prepare(
      `SELECT instant_value FROM live_ticks WHERE node_id = ? ORDER BY id DESC LIMIT 1 OFFSET 1`
    )
    .get(nodeId) as { instant_value: number } | undefined;

  if (!prev) return { leakDetected: false, dropPct: 0 };
  const dropPct = Math.round((prev.instant_value - tankLevelPct) * 100) / 100;
  return { leakDetected: dropPct > 2.0, dropPct };
}

/**
 * Advances sim_clock by 1 month, freezes snapshots + calendar, and writes 1 monthly row per zone.
 */
export function closeAndSimulateNextMonth(): {
  newMonth: string;
  zonesWritten: number;
  calendarUsed: Partial<CampusCalendarEntry>;
} {
  ensureSeeded();
  const db = getDb();

  const simState = db.prepare('SELECT * FROM sim_state WHERE id = 1').get() as {
    current_month: string;
    is_live_running: number;
  };
  const nextMonth = incrementMonth(simState.current_month);

  const mainCampus = db.prepare('SELECT * FROM campuses ORDER BY id ASC LIMIT 1').get() as {
    id: number;
  };

  let cal = db
    .prepare('SELECT * FROM campus_calendar WHERE campus_id = ? AND period_month = ?')
    .get(mainCampus.id, nextMonth) as CampusCalendarEntry | undefined;

  if (!cal) {
    // Auto-create default calendar entry based on month season
    const monthNum = Number(nextMonth.split('-')[1]);
    const seasonTag =
      monthNum >= 3 && monthNum <= 6 ? 'SUMMER' : monthNum >= 7 && monthNum <= 10 ? 'MONSOON' : 'WINTER';
    const seasonAcFactor = seasonTag === 'SUMMER' ? 1.25 : seasonTag === 'WINTER' ? 0.85 : 1.0;

    db.prepare(`
      INSERT INTO campus_calendar (
        campus_id, period_month, operating_days, season_tag, season_ac_factor,
        event_type, event_extra_kwh, event_extra_water_kl, event_extra_waste_kg, notes
      ) VALUES (?, ?, 22, ?, ?, 'REGULAR', 0, 0, 0, 'Auto-created simulated month')
    `).run(mainCampus.id, nextMonth, seasonTag, seasonAcFactor);

    cal = db
      .prepare('SELECT * FROM campus_calendar WHERE campus_id = ? AND period_month = ?')
      .get(mainCampus.id, nextMonth) as CampusCalendarEntry;
  }

  const zones = db.prepare('SELECT * FROM zones WHERE campus_id = ?').all(mainCampus.id) as Zone[];
  const nodes = db.prepare('SELECT * FROM sensor_nodes').all() as SensorNode[];

  const upsertLog = db.prepare(`
    INSERT INTO utility_logs (
      zone_id, period_month, elec_kwh, water_kl, waste_wet_kg, waste_dry_kg, waste_ewaste_kg,
      occupancy_snapshot, operating_days_snapshot, expected_elec_kwh, expected_water_kl, expected_waste_kg,
      tariff_elec_snapshot, tariff_water_snapshot, data_source
    ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(zone_id, period_month) DO UPDATE SET
      elec_kwh = excluded.elec_kwh,
      water_kl = excluded.water_kl,
      waste_wet_kg = excluded.waste_wet_kg,
      waste_dry_kg = excluded.waste_dry_kg,
      occupancy_snapshot = excluded.occupancy_snapshot,
      operating_days_snapshot = excluded.operating_days_snapshot,
      expected_elec_kwh = excluded.expected_elec_kwh,
      expected_water_kl = excluded.expected_water_kl,
      expected_waste_kg = excluded.expected_waste_kg,
      data_source = excluded.data_source,
      updated_at = datetime('now')
  `);

  for (const zone of zones) {
    const items = db
      .prepare('SELECT * FROM room_presets_and_appliances WHERE zone_id = ?')
      .all(zone.id) as RoomPresetOrAppliance[];

    const occ =
      cal.event_type === 'HOLIDAY_BREAK'
        ? Math.round(zone.default_occupancy * 0.35)
        : cal.event_type === 'EXAMS'
        ? zone.zone_type === 'LAB'
          ? Math.round(zone.default_occupancy * 0.7)
          : Math.round(zone.default_occupancy * 1.1)
        : zone.default_occupancy;

    const expected = computeExpectedZoneLoads(zone, items, cal, occ);

    const zoneNodes = nodes.filter((n) => n.zone_id === zone.id);
    const hasAcFault = zoneNodes.some((n) => n.fault_mode === 'AC_LEFT_ON');
    const hasWaterFault = zoneNodes.some(
      (n) => n.fault_mode === 'WATER_LEAK' || n.fault_mode === 'TANK_OVERFLOW'
    );
    const hasWasteFault = zoneNodes.some((n) => n.fault_mode === 'WASTE_SPIKE');

    const elecActual =
      Math.round(expected.expected_elec_kwh * noise4Pct() * (hasAcFault ? 1.3 : 1.0) * 10) / 10;
    const waterActual =
      Math.round(expected.expected_water_kl * noise4Pct() * (hasWaterFault ? 1.35 : 1.0) * 10) / 10;
    const wasteTotal =
      Math.round(expected.expected_waste_kg * noise4Pct() * (hasWasteFault ? 1.4 : 1.0) * 10) / 10;
    const wetShare = hasWasteFault ? 0.72 : zone.zone_type === 'HOSTEL' ? 0.62 : 0.48;
    const wasteWet = Math.round(wasteTotal * wetShare * 10) / 10;
    const wasteDry = Math.round((wasteTotal - wasteWet) * 10) / 10;

    const sourceTag = expected.used_benchmark_fallback
      ? 'ESTIMATED BENCHMARK'
      : 'SIMULATED METER DATA';

    upsertLog.run(
      zone.id,
      nextMonth,
      elecActual,
      waterActual,
      wasteWet,
      wasteDry,
      occ,
      cal.operating_days,
      expected.expected_elec_kwh,
      expected.expected_water_kl,
      expected.expected_waste_kg,
      zone.elec_rate_inr,
      zone.water_rate_inr,
      sourceTag
    );
  }

  db.prepare('UPDATE sim_state SET current_month = ? WHERE id = 1').run(nextMonth);

  return {
    newMonth: nextMonth,
    zonesWritten: zones.length,
    calendarUsed: cal,
  };
}

export function setNodeFault(nodeId: string, faultMode: FaultMode): SensorNode {
  ensureSeeded();
  const db = getDb();
  const node = db.prepare('SELECT * FROM sensor_nodes WHERE node_id = ?').get(nodeId) as
    | SensorNode
    | undefined;
  if (!node) {
    throw new Error(`Sensor node ${nodeId} not found`);
  }

  // Enforce matched resource fault rule
  if (faultMode !== 'NONE') {
    if (node.resource_type === 'ELECTRICITY' && faultMode !== 'AC_LEFT_ON') {
      throw new Error('ELECTRICITY nodes only allow AC_LEFT_ON or NONE');
    }
    if (
      node.resource_type === 'WATER' &&
      faultMode !== 'WATER_LEAK' &&
      faultMode !== 'TANK_OVERFLOW'
    ) {
      throw new Error('WATER nodes only allow WATER_LEAK, TANK_OVERFLOW, or NONE');
    }
    if (node.resource_type === 'WASTE' && faultMode !== 'WASTE_SPIKE') {
      throw new Error('WASTE nodes only allow WASTE_SPIKE or NONE');
    }
  }

  db.prepare('UPDATE sensor_nodes SET fault_mode = ? WHERE node_id = ?').run(faultMode, nodeId);
  return db.prepare('SELECT * FROM sensor_nodes WHERE node_id = ?').get(nodeId) as SensorNode;
}

export function clearAllActiveFaults(): number {
  ensureSeeded();
  const db = getDb();
  const res = db.prepare(`UPDATE sensor_nodes SET fault_mode = 'NONE'`).run();
  return res.changes;
}

export function resetDemoSandbox(): { message: string } {
  const res = seedDatabase(true);
  return { message: `Demo sandbox reset cleanly. ${res.message}` };
}
