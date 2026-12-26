import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const DB_PATH = process.env.DATABASE_PATH || path.join(process.cwd(), 'data', 'campus_audit.db');

let dbInstance: Database.Database | null = null;

export function getDb(): Database.Database {
  if (dbInstance) {
    return dbInstance;
  }

  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(DB_PATH);
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');

  initializeSchema(db);
  dbInstance = db;
  return db;
}

export function initializeSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS campuses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trust_name TEXT NOT NULL DEFAULT 'GreenCampus Educational Trust',
      campus_name TEXT NOT NULL,
      city TEXT NOT NULL,
      sanctioned_load_kva REAL NOT NULL DEFAULT 500,
      ht_tariff_inr REAL NOT NULL DEFAULT 8.5,
      diesel_rate_inr REAL NOT NULL DEFAULT 94.0
    );

    CREATE TABLE IF NOT EXISTS zones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campus_id INTEGER NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
      block_name TEXT NOT NULL,
      zone_name TEXT NOT NULL,
      zone_type TEXT NOT NULL CHECK(zone_type IN ('LAB', 'CLASSROOM', 'HOSTEL', 'ADMIN', 'CANTEEN', 'COMMON_AREA')),
      area_sqm REAL NOT NULL,
      default_occupancy INTEGER NOT NULL,
      target_eui REAL NOT NULL,
      target_water_lpcd REAL NOT NULL,
      target_waste_kg REAL NOT NULL,
      benchmark_ref TEXT NOT NULL DEFAULT 'BEE Academic Standard / IS 1172',
      elec_rate_inr REAL NOT NULL DEFAULT 8.5,
      water_rate_inr REAL NOT NULL DEFAULT 85.0
    );

    CREATE TABLE IF NOT EXISTS room_presets_and_appliances (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      zone_id INTEGER NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
      is_preset INTEGER NOT NULL DEFAULT 0,
      room_count INTEGER NOT NULL DEFAULT 1,
      name TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('HVAC', 'IT', 'Lighting', 'Motor/Pump', 'Other')),
      wattage_w REAL NOT NULL,
      duty_cycle REAL NOT NULL DEFAULT 1.0,
      standby_watts REAL NOT NULL DEFAULT 0,
      quantity INTEGER NOT NULL DEFAULT 1,
      hours_per_day REAL NOT NULL DEFAULT 8
    );

    CREATE TABLE IF NOT EXISTS campus_calendar (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campus_id INTEGER NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
      period_month TEXT NOT NULL,
      operating_days INTEGER NOT NULL DEFAULT 22,
      season_tag TEXT NOT NULL DEFAULT 'MONSOON' CHECK(season_tag IN ('SUMMER', 'MONSOON', 'WINTER')),
      season_ac_factor REAL NOT NULL DEFAULT 1.0,
      event_type TEXT NOT NULL DEFAULT 'REGULAR' CHECK(event_type IN ('REGULAR', 'HOLIDAY_BREAK', 'EXAMS', 'FESTIVAL_EVENT')),
      event_extra_kwh REAL NOT NULL DEFAULT 0,
      event_extra_water_kl REAL NOT NULL DEFAULT 0,
      event_extra_waste_kg REAL NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      UNIQUE(campus_id, period_month)
    );

    CREATE TABLE IF NOT EXISTS campus_bills_and_fuels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campus_id INTEGER NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
      period_month TEXT NOT NULL,
      eb_kwh REAL NOT NULL DEFAULT 0,
      eb_max_demand_kva REAL NOT NULL DEFAULT 0,
      eb_power_factor REAL NOT NULL DEFAULT 0.98,
      eb_penalty_inr REAL NOT NULL DEFAULT 0,
      eb_total_inr REAL NOT NULL DEFAULT 0,
      solar_kwh REAL NOT NULL DEFAULT 0,
      dg_liters REAL NOT NULL DEFAULT 0,
      dg_hours REAL NOT NULL DEFAULT 0,
      dg_cost_inr REAL NOT NULL DEFAULT 0,
      tanker_loads INTEGER NOT NULL DEFAULT 0,
      tanker_kl REAL NOT NULL DEFAULT 0,
      tanker_cost_inr REAL NOT NULL DEFAULT 0,
      stp_recycled_kl REAL NOT NULL DEFAULT 0,
      bill_file_path TEXT,
      ocr_verified INTEGER NOT NULL DEFAULT 1,
      data_source TEXT NOT NULL DEFAULT 'SCANNED BILL',
      UNIQUE(campus_id, period_month)
    );

    CREATE TABLE IF NOT EXISTS utility_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      zone_id INTEGER NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
      period_month TEXT NOT NULL,
      elec_kwh REAL NOT NULL DEFAULT 0,
      water_kl REAL NOT NULL DEFAULT 0,
      waste_wet_kg REAL NOT NULL DEFAULT 0,
      waste_dry_kg REAL NOT NULL DEFAULT 0,
      waste_ewaste_kg REAL NOT NULL DEFAULT 0,
      occupancy_snapshot INTEGER NOT NULL DEFAULT 0,
      operating_days_snapshot INTEGER NOT NULL DEFAULT 22,
      expected_elec_kwh REAL NOT NULL DEFAULT 0,
      expected_water_kl REAL NOT NULL DEFAULT 0,
      expected_waste_kg REAL NOT NULL DEFAULT 0,
      tariff_elec_snapshot REAL NOT NULL DEFAULT 8.5,
      tariff_water_snapshot REAL NOT NULL DEFAULT 85.0,
      data_source TEXT NOT NULL DEFAULT 'SYNTHETIC BASELINE',
      raw_value REAL,
      raw_unit TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      is_edited INTEGER NOT NULL DEFAULT 0,
      UNIQUE(zone_id, period_month)
    );

    CREATE TABLE IF NOT EXISTS sensor_nodes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      node_id TEXT NOT NULL UNIQUE,
      zone_id INTEGER NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
      resource_type TEXT NOT NULL CHECK(resource_type IN ('ELECTRICITY', 'WATER', 'WASTE')),
      sensor_type TEXT NOT NULL,
      is_simulated INTEGER NOT NULL DEFAULT 1,
      fault_mode TEXT NOT NULL DEFAULT 'NONE' CHECK(
        (fault_mode = 'NONE') OR
        (resource_type = 'ELECTRICITY' AND fault_mode = 'AC_LEFT_ON') OR
        (resource_type = 'WATER' AND fault_mode IN ('WATER_LEAK', 'TANK_OVERFLOW')) OR
        (resource_type = 'WASTE' AND fault_mode = 'WASTE_SPIKE')
      ),
      battery_pct REAL NOT NULL DEFAULT 95.0,
      grid_online INTEGER NOT NULL DEFAULT 1,
      last_ping TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS live_ticks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      node_id TEXT NOT NULL REFERENCES sensor_nodes(node_id) ON DELETE CASCADE,
      timestamp TEXT NOT NULL DEFAULT (datetime('now')),
      instant_value REAL NOT NULL,
      unit TEXT NOT NULL,
      extra_json TEXT NOT NULL DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS sim_state (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      current_month TEXT NOT NULL DEFAULT '2026-12',
      is_live_running INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS conservation_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      zone_id INTEGER NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
      resource_type TEXT NOT NULL CHECK(resource_type IN ('ELECTRICITY', 'WATER', 'WASTE')),
      anomaly_reason TEXT NOT NULL,
      assigned_to TEXT NOT NULL DEFAULT 'Estate Electrician',
      action_taken TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'OPEN' CHECK(status IN ('OPEN', 'IN_PROGRESS', 'VERIFIED')),
      baseline_months_json TEXT NOT NULL DEFAULT '[]',
      post_months_json TEXT NOT NULL DEFAULT '[]',
      assumptions_text TEXT NOT NULL DEFAULT '',
      verified_by TEXT,
      verified_role TEXT,
      verified_at TEXT,
      evidence_note TEXT,
      revision_num INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_one_open_task_per_zone_resource
    ON conservation_tasks(zone_id, resource_type)
    WHERE status IN ('OPEN', 'IN_PROGRESS');

    CREATE TABLE IF NOT EXISTS evidence_media (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER REFERENCES conservation_tasks(id) ON DELETE SET NULL,
      campus_id INTEGER NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
      zone_id INTEGER REFERENCES zones(id) ON DELETE SET NULL,
      media_type TEXT NOT NULL,
      file_path TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      gps_lat REAL,
      gps_lng REAL,
      captured_at TEXT NOT NULL DEFAULT (datetime('now')),
      source_channel TEXT NOT NULL DEFAULT 'WHATSAPP'
    );

    CREATE TABLE IF NOT EXISTS maintenance_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campus_id INTEGER NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      assigned_role TEXT NOT NULL,
      cadence_days INTEGER NOT NULL DEFAULT 30,
      next_due_date TEXT NOT NULL,
      last_completed_at TEXT,
      whatsapp_enabled INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'UPCOMING' CHECK(status IN ('UPCOMING', 'DUE_SOON', 'OVERDUE', 'COMPLETED'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campus_id INTEGER NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('STAFF', 'ESTATE_OFFICER', 'IQAC_COORDINATOR', 'TRUSTEE')),
      phone TEXT,
      email TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS monthly_baselines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mode_key TEXT NOT NULL DEFAULT 'REAL',
      room_id TEXT NOT NULL,
      period_month TEXT NOT NULL,
      expected_elec_kwh REAL NOT NULL DEFAULT 0,
      expected_water_kl REAL NOT NULL DEFAULT 0,
      expected_waste_kg REAL NOT NULL DEFAULT 0,
      tariff_snapshot REAL NOT NULL DEFAULT 8.5,
      occupancy_snapshot INTEGER NOT NULL DEFAULT 0,
      operating_days_snapshot INTEGER NOT NULL DEFAULT 22,
      frozen_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(mode_key, room_id, period_month)
    );
  `);
}

export function getAuthMode(): 'demo' | 'roles' {
  return process.env.AUTH_MODE === 'roles' ? 'roles' : 'demo';
}
