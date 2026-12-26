export type DataSourceBadge =
  | 'REAL SENSOR'
  | 'SCANNED BILL'
  | 'WHATSAPP LOG'
  | 'UPLOADED CSV'
  | 'SIMULATED METER DATA'
  | 'SYNTHETIC BASELINE'
  | 'ESTIMATED BENCHMARK';

export type ZoneType =
  | 'LAB'
  | 'CLASSROOM'
  | 'HOSTEL'
  | 'ADMIN'
  | 'CANTEEN'
  | 'COMMON_AREA';

export type ResourceType = 'ELECTRICITY' | 'WATER' | 'WASTE';

export type ApplianceCategory = 'HVAC' | 'IT' | 'Lighting' | 'Motor/Pump' | 'Other';

export type SeasonTag = 'SUMMER' | 'MONSOON' | 'WINTER';

export type EventType = 'REGULAR' | 'HOLIDAY_BREAK' | 'EXAMS' | 'FESTIVAL_EVENT';

export type FaultMode =
  | 'NONE'
  | 'AC_LEFT_ON'
  | 'WATER_LEAK'
  | 'TANK_OVERFLOW'
  | 'WASTE_SPIKE';

export type TaskStatus = 'OPEN' | 'IN_PROGRESS' | 'VERIFIED';

export type ConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export interface Campus {
  id: number;
  trust_name: string;
  campus_name: string;
  city: string;
  sanctioned_load_kva: number;
  ht_tariff_inr: number;
  diesel_rate_inr: number;
}

export interface Zone {
  id: number;
  campus_id: number;
  block_name: string;
  zone_name: string;
  zone_type: ZoneType;
  area_sqm: number;
  default_occupancy: number;
  target_eui: number;
  target_water_lpcd: number;
  target_waste_kg: number;
  benchmark_ref: string;
  elec_rate_inr: number;
  water_rate_inr: number;
}

export interface RoomPresetOrAppliance {
  id: number;
  zone_id: number;
  is_preset: number;
  room_count: number;
  name: string;
  category: ApplianceCategory;
  wattage_w: number;
  duty_cycle: number;
  standby_watts: number;
  quantity: number;
  hours_per_day: number;
}

export interface CampusCalendarEntry {
  id: number;
  campus_id: number;
  period_month: string;
  operating_days: number;
  season_tag: SeasonTag;
  season_ac_factor: number;
  event_type: EventType;
  event_extra_kwh: number;
  event_extra_water_kl: number;
  event_extra_waste_kg: number;
  notes: string;
}

export interface CampusBillAndFuel {
  id: number;
  campus_id: number;
  period_month: string;
  eb_kwh: number;
  eb_max_demand_kva: number;
  eb_power_factor: number;
  eb_penalty_inr: number;
  eb_total_inr: number;
  solar_kwh: number;
  dg_liters: number;
  dg_hours: number;
  dg_cost_inr: number;
  tanker_loads: number;
  tanker_kl: number;
  tanker_cost_inr: number;
  stp_recycled_kl: number;
  bill_file_path: string | null;
  ocr_verified: number;
  data_source: DataSourceBadge;
}

export interface UtilityLog {
  id: number;
  zone_id: number;
  period_month: string;
  elec_kwh: number;
  water_kl: number;
  waste_wet_kg: number;
  waste_dry_kg: number;
  waste_ewaste_kg: number;
  occupancy_snapshot: number;
  operating_days_snapshot: number;
  expected_elec_kwh: number;
  expected_water_kl: number;
  expected_waste_kg: number;
  tariff_elec_snapshot: number;
  tariff_water_snapshot: number;
  data_source: DataSourceBadge;
  raw_value: number | null;
  raw_unit: string | null;
  created_at: string;
  updated_at: string;
  is_edited: number;
}

export interface SensorNode {
  id: number;
  node_id: string;
  zone_id: number;
  resource_type: ResourceType;
  sensor_type: string;
  is_simulated: number;
  fault_mode: FaultMode;
  battery_pct: number;
  grid_online: number;
  last_ping: string;
}

export interface LiveTick {
  id: number;
  node_id: string;
  timestamp: string;
  instant_value: number;
  unit: string;
  extra_json: string;
}

export interface ConservationTask {
  id: number;
  zone_id: number;
  resource_type: ResourceType;
  anomaly_reason: string;
  assigned_to: string;
  action_taken: string;
  status: TaskStatus;
  baseline_months_json: string;
  post_months_json: string;
  assumptions_text: string;
  verified_by: string | null;
  verified_role: string | null;
  verified_at: string | null;
  evidence_note: string | null;
  revision_num: number;
  created_at: string;
}

export interface EvidenceMedia {
  id: number;
  task_id: number | null;
  campus_id: number;
  zone_id: number | null;
  media_type: string;
  file_path: string;
  caption: string;
  gps_lat: number | null;
  gps_lng: number | null;
  captured_at: string;
  source_channel: string;
}

export interface MaintenanceSchedule {
  id: number;
  campus_id: number;
  title: string;
  category: string;
  assigned_role: string;
  cadence_days: number;
  next_due_date: string;
  last_completed_at: string | null;
  whatsapp_enabled: number;
  status: 'UPCOMING' | 'DUE_SOON' | 'OVERDUE' | 'COMPLETED';
}

export interface AnomalyCheckResult {
  resource: ResourceType;
  status: 'NORMAL' | 'WASTE_SPIKE' | 'UNDER_METER_OR_FAULT' | 'EXPLAINED_BY_EVENT';
  confidence: ConfidenceLevel;
  baselineMonthsCount: number;
  checksTriggered: string[];
  ownTrendVariancePct: number | null;
  benchmarkVariancePct: number | null;
  bottomUpVariancePct: number | null;
  normalizedScore: number | null;
  normalizedUnit: string;
  targetScore: number;
  primarySuspect: string;
  estimatedMonthlyWasteInr: number;
}

export interface MvSavingsResult {
  resource: ResourceType;
  unit: string;
  normalizedUnit: string;
  baselineMonths: string[];
  postMonths: string[];
  healthyBaselineMonths: string[];
  baselineAvgRaw: number | null;
  postAvgRaw: number | null;
  healthyAvgRaw: number | null;
  baselineAvgNormalized: number | null;
  postAvgNormalized: number | null;
  healthyAvgNormalized: number | null;
  rawChangePct: number | null;
  trueConservationChangePct: number | null;
  occupancyDaysShiftEffectPct: number | null;
  modeledMonthlySavingsInr: number | null;
  tariffUsedInr: number;
  shortWindowWarning: boolean;
  label: string;
}
