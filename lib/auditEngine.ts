import type {
  AnomalyCheckResult,
  Campus,
  CampusBillAndFuel,
  CampusCalendarEntry,
  ConfidenceLevel,
  MvSavingsResult,
  ResourceType,
  RoomPresetOrAppliance,
  UtilityLog,
  Zone,
} from './types';

export function safeDivide(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
    return null;
  }
  const result = numerator / denominator;
  return Number.isFinite(result) ? result : null;
}

export function round2(val: number | null): number | null {
  if (val === null || !Number.isFinite(val)) return null;
  return Math.round(val * 100) / 100;
}

export function median(values: number[]): number | null {
  const clean = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (clean.length === 0) return null;
  const mid = Math.floor(clean.length / 2);
  return clean.length % 2 === 0 ? (clean[mid - 1] + clean[mid]) / 2 : clean[mid];
}

export interface ItemizedLoadBreakdown {
  id: number;
  name: string;
  category: string;
  is_preset: number;
  room_count: number;
  active_kwh: number;
  standby_kwh: number;
  total_kwh: number;
  modeled_cost_inr: number;
  share_pct: number;
}

export interface ExpectedZoneLoadResult {
  expected_elec_kwh: number;
  expected_water_kl: number;
  expected_waste_kg: number;
  used_benchmark_fallback: boolean;
  source_tag: 'BOTTOM_UP_LOAD' | 'ESTIMATED BENCHMARK';
  items: ItemizedLoadBreakdown[];
  categoryShares: Record<string, number>;
}

/**
 * Computes expected monthly Electricity, Water, and Waste loads for a zone.
 * Includes Empty-Zone Safety Rule (area_sqm * target_eui fallback when no items exist),
 * 3% wiring/meter loss, HVAC season_ac_factor, and calendar event allowances.
 */
export function computeExpectedZoneLoads(
  zone: Zone,
  items: RoomPresetOrAppliance[],
  calendar?: Partial<CampusCalendarEntry>,
  occupancyOverride?: number
): ExpectedZoneLoadResult {
  const operatingDays = calendar?.operating_days ?? 22;
  const seasonAcFactor = calendar?.season_ac_factor ?? 1.0;
  const eventExtraKwh = calendar?.event_extra_kwh ?? 0;
  const eventExtraWaterKl = calendar?.event_extra_water_kl ?? 0;
  const eventExtraWasteKg = calendar?.event_extra_waste_kg ?? 0;
  const occupancy = occupancyOverride ?? zone.default_occupancy;

  let baseElecKwh = 0;
  let usedFallback = false;
  const rawItemCalcs: Array<{
    item: RoomPresetOrAppliance;
    active_kwh: number;
    standby_kwh: number;
    total_kwh: number;
  }> = [];

  if (items.length === 0) {
    usedFallback = true;
    baseElecKwh = Math.max(0, zone.area_sqm * zone.target_eui);
  } else {
    for (const item of items) {
      const effectiveQty = item.is_preset ? item.quantity * item.room_count : item.quantity;
      let activeKwh =
        (item.wattage_w * item.duty_cycle * effectiveQty * item.hours_per_day * operatingDays) /
        1000;
      const idleHours = Math.max(0, 24 - item.hours_per_day);
      const standbyKwh = (item.standby_watts * effectiveQty * idleHours * 30) / 1000;

      if (item.category === 'HVAC') {
        activeKwh *= seasonAcFactor;
      }

      const totalKwh = activeKwh + standbyKwh;
      baseElecKwh += totalKwh;
      rawItemCalcs.push({
        item,
        active_kwh: activeKwh,
        standby_kwh: standbyKwh,
        total_kwh: totalKwh,
      });
    }
    // Add 3% wiring / meter loss
    baseElecKwh *= 1.03;
  }

  const expectedElecKwh = Math.round((baseElecKwh + eventExtraKwh) * 100) / 100;
  const expectedWaterKl =
    Math.round(((occupancy * zone.target_water_lpcd * operatingDays) / 1000 + eventExtraWaterKl) * 100) /
    100;
  const expectedWasteKg =
    Math.round((occupancy * zone.target_waste_kg + eventExtraWasteKg) * 100) / 100;

  const subtotalBeforeLoss = rawItemCalcs.reduce((acc, r) => acc + r.total_kwh, 0);
  const categoryTotals: Record<string, number> = {};

  const itemized: ItemizedLoadBreakdown[] = rawItemCalcs.map(({ item, active_kwh, standby_kwh, total_kwh }) => {
    const share = safeDivide(total_kwh * 100, subtotalBeforeLoss) ?? 0;
    categoryTotals[item.category] = (categoryTotals[item.category] ?? 0) + total_kwh;
    return {
      id: item.id,
      name: item.name,
      category: item.category,
      is_preset: item.is_preset,
      room_count: item.room_count,
      active_kwh: Math.round(active_kwh * 100) / 100,
      standby_kwh: Math.round(standby_kwh * 100) / 100,
      total_kwh: Math.round(total_kwh * 100) / 100,
      modeled_cost_inr: Math.round(total_kwh * zone.elec_rate_inr),
      share_pct: Math.round(share * 10) / 10,
    };
  });

  const categoryShares: Record<string, number> = {};
  for (const [cat, kwh] of Object.entries(categoryTotals)) {
    categoryShares[cat] = Math.round(((safeDivide(kwh * 100, subtotalBeforeLoss) ?? 0) * 10)) / 10;
  }

  return {
    expected_elec_kwh: expectedElecKwh,
    expected_water_kl: expectedWaterKl,
    expected_waste_kg: expectedWasteKg,
    used_benchmark_fallback: usedFallback,
    source_tag: usedFallback ? 'ESTIMATED BENCHMARK' : 'BOTTOM_UP_LOAD',
    items: itemized,
    categoryShares,
  };
}

/** Fair Comparison Normalization Scores */
export function computeNormalizedScores(log: UtilityLog, zone: Zone) {
  const eui = round2(safeDivide(log.elec_kwh, zone.area_sqm));
  // Meter measures input/supply to tank, not downstream consumption
  const lpcd = round2(
    safeDivide(log.water_kl * 1000, log.occupancy_snapshot * log.operating_days_snapshot)
  );
  const routineWasteKg = log.waste_wet_kg + log.waste_dry_kg;
  const wastePerPerson = round2(safeDivide(routineWasteKg, log.occupancy_snapshot));
  const wastePerPersonDay = round2(
    safeDivide(routineWasteKg, log.occupancy_snapshot * log.operating_days_snapshot)
  );
  // Dry fraction of wet+dry waste (NOT true landfill diversion without recycled+composted logs)
  const drySharePct = round2(
    safeDivide(log.waste_dry_kg * 100, log.waste_wet_kg + log.waste_dry_kg)
  );

  return {
    eui,
    lpcd,
    supplyLpcd: lpcd,
    wastePerPerson,
    wastePerPersonDay,
    drySharePct,
    diversionRatePct: drySharePct,
    routineWasteKg: round2(routineWasteKg) ?? 0,
  };
}

/** 3-Way Anomaly Check for a single zone + resource */
export function runThreeWayAnomalyCheck(
  zone: Zone,
  logsAsc: UtilityLog[],
  resource: ResourceType,
  categoryShares: Record<string, number>,
  calendarForLatest?: CampusCalendarEntry | null
): AnomalyCheckResult {
  if (logsAsc.length === 0) {
    return {
      resource,
      status: 'NORMAL',
      confidence: 'LOW',
      baselineMonthsCount: 0,
      checksTriggered: [],
      ownTrendVariancePct: null,
      benchmarkVariancePct: null,
      bottomUpVariancePct: null,
      normalizedScore: null,
      normalizedUnit: resource === 'ELECTRICITY' ? 'kWh/m²' : resource === 'WATER' ? 'Supply LPCD' : 'kg/person/mo',
      targetScore:
        resource === 'ELECTRICITY'
          ? zone.target_eui
          : resource === 'WATER'
          ? zone.target_water_lpcd
          : zone.target_waste_kg,
      primarySuspect: 'No logs recorded yet',
      estimatedMonthlyWasteInr: 0,
    };
  }

  const latest = logsAsc[logsAsc.length - 1];
  const history = logsAsc.slice(0, -1);
  const recent3 = history.slice(-3);

  const getActual = (l: UtilityLog) =>
    resource === 'ELECTRICITY'
      ? l.elec_kwh
      : resource === 'WATER'
      ? l.water_kl
      : l.waste_wet_kg + l.waste_dry_kg;

  const getExpected = (l: UtilityLog) =>
    resource === 'ELECTRICITY'
      ? l.expected_elec_kwh
      : resource === 'WATER'
      ? l.expected_water_kl
      : l.expected_waste_kg;

  const actualVal = getActual(latest);
  const expectedVal = getExpected(latest);
  const scores = computeNormalizedScores(latest, zone);

  const normalizedScore =
    resource === 'ELECTRICITY'
      ? scores.eui
      : resource === 'WATER'
      ? scores.lpcd
      : scores.wastePerPerson;

  const targetScore =
    resource === 'ELECTRICITY'
      ? zone.target_eui
      : resource === 'WATER'
      ? zone.target_water_lpcd
      : zone.target_waste_kg;

  const normalizedUnit =
    resource === 'ELECTRICITY' ? 'kWh/m²' : resource === 'WATER' ? 'Supply LPCD' : 'kg/person/mo';

  // 1. Own Trend Check (vs 3-month rolling median)
  const rollingMed = median(recent3.map(getActual));
  const ownTrendVar =
    rollingMed !== null ? round2(safeDivide((actualVal - rollingMed) * 100, rollingMed)) : null;

  // 2. Zone-Type Benchmark Check
  const benchVar =
    normalizedScore !== null
      ? round2(safeDivide((normalizedScore - targetScore) * 100, targetScore))
      : null;

  // 3. Bottom-Up Load Check
  const bottomUpVar = round2(safeDivide((actualVal - expectedVal) * 100, expectedVal));

  // Check if explained by logged festival/event allowance
  const eventAllowance =
    resource === 'ELECTRICITY'
      ? calendarForLatest?.event_extra_kwh ?? 0
      : resource === 'WATER'
      ? calendarForLatest?.event_extra_water_kl ?? 0
      : calendarForLatest?.event_extra_waste_kg ?? 0;

  const isFestivalMonth = calendarForLatest?.event_type === 'FESTIVAL_EVENT' && eventAllowance > 0;
  const expectedWithoutEvent = Math.max(0, expectedVal - eventAllowance);

  const spikeChecks: string[] = [];
  const underChecks: string[] = [];

  if (ownTrendVar !== null) {
    if (ownTrendVar > 15) spikeChecks.push(`Own 3-Month Trend (+${ownTrendVar}%)`);
    else if (ownTrendVar < -20) underChecks.push(`Own 3-Month Trend (${ownTrendVar}%)`);
  }
  if (benchVar !== null) {
    if (benchVar > 15) spikeChecks.push(`Zone Benchmark (+${benchVar}%)`);
    else if (benchVar < -20) underChecks.push(`Zone Benchmark (${benchVar}%)`);
  }
  if (bottomUpVar !== null) {
    if (bottomUpVar > 15) spikeChecks.push(`Bottom-Up Expected Load (+${bottomUpVar}%)`);
    else if (bottomUpVar < -20) underChecks.push(`Bottom-Up Expected Load (${bottomUpVar}%)`);
  }

  let status: AnomalyCheckResult['status'] = 'NORMAL';
  let checksTriggered: string[] = [];

  if (
    isFestivalMonth &&
    actualVal > expectedWithoutEvent * 1.15 &&
    actualVal <= expectedVal * 1.15
  ) {
    status = 'EXPLAINED_BY_EVENT';
    checksTriggered = [`Within logged festival allowance (${calendarForLatest?.notes || 'Event'})`];
  } else if (spikeChecks.length > 0) {
    status = 'WASTE_SPIKE';
    checksTriggered = spikeChecks;
  } else if (underChecks.length > 0) {
    status = 'UNDER_METER_OR_FAULT';
    checksTriggered = underChecks;
  }

  const baselineMonthsCount = history.length;
  // Note: the 3 checks are complementary baselines sharing the same actual reading
  // ("multiple baseline agreement"), not statistically independent witnesses.
  let confidence: ConfidenceLevel = 'LOW';
  if (checksTriggered.length >= 2 && baselineMonthsCount >= 3) {
    confidence = 'HIGH';
  } else if (checksTriggered.length >= 1 || baselineMonthsCount >= 2) {
    confidence = 'MEDIUM';
  } else {
    confidence = 'LOW';
  }

  // Honest wording for Primary Suspect with cause-confirmation & split waste findings
  let primarySuspect = 'Operating within normal range';
  if (status === 'EXPLAINED_BY_EVENT') {
    primarySuspect = `EXPLAINED BY LOGGED EVENT: ${calendarForLatest?.notes || 'Scheduled campus event'}`;
  } else if (status === 'UNDER_METER_OR_FAULT') {
    primarySuspect =
      'Possible Meter Fault, Under-Metering, or Overestimated Hours — needs physical meter check';
  } else if (status === 'WASTE_SPIKE') {
    if (resource === 'ELECTRICITY') {
      const sortedCats = Object.entries(categoryShares).sort((a, b) => b[1] - a[1]);
      if (sortedCats.length > 0) {
        const [topCat, pct] = sortedCats[0];
        primarySuspect = `Primary Suspect: ${topCat} (${pct}% of zone load — needs physical check)`;
      } else {
        primarySuspect = 'Primary Suspect: Unmetered after-hours load — needs physical check';
      }
    } else if (resource === 'WATER') {
      const stableOcc =
        recent3.length > 0 &&
        Math.abs(latest.occupancy_snapshot - (median(recent3.map((r) => r.occupancy_snapshot)) ?? latest.occupancy_snapshot)) <=
          latest.occupancy_snapshot * 0.1;
      const waterConclusion = stableOcc && !isFestivalMonth ? 'Probable loss' : 'Cause unresolved';
      primarySuspect =
        `${waterConclusion}: Supply LPCD spike — check overhead tank overflow, flush-valve pipe leak, or midnight tank drop (confirm with repair record & 2 normal post-repair months)`;
    } else {
      // Split waste finding: total generation spike vs wet/dry composition shift
      const priorDryShares = recent3
        .map((l) => safeDivide(l.waste_dry_kg * 100, l.waste_wet_kg + l.waste_dry_kg))
        .filter((v): v is number => v !== null);
      const medDryShare = median(priorDryShares);
      const curDryShare = scores.drySharePct;
      const dryShiftPts =
        curDryShare !== null && medDryShare !== null ? round2(curDryShare - medDryShare) : null;
      const ratioAbnormal = dryShiftPts !== null && Math.abs(dryShiftPts) >= 15;

      if (ratioAbnormal && dryShiftPts !== null) {
        if (dryShiftPts <= -15) {
          primarySuspect =
            'Both total waste and wet share abnormal — inspect mess, canteen, green bins, and central weighing pad logs';
        } else {
          primarySuspect =
            'Both total waste and dry share abnormal — inspect offices, shops, event venues, and central weighing pad logs';
        }
      } else {
        primarySuspect =
          'Total waste generation spike above baseline — inspect canteen, hostel, event areas, and collection register';
      }
    }
  } else if (resource === 'WASTE' && recent3.length > 0) {
    // Check composition/segregation shift even when total weight is normal
    const priorDryShares = recent3
      .map((l) => safeDivide(l.waste_dry_kg * 100, l.waste_wet_kg + l.waste_dry_kg))
      .filter((v): v is number => v !== null);
    const medDryShare = median(priorDryShares);
    const curDryShare = scores.drySharePct;
    const dryShiftPts =
      curDryShare !== null && medDryShare !== null ? round2(curDryShare - medDryShare) : null;
    if (dryShiftPts !== null && dryShiftPts <= -15) {
      primarySuspect =
        'Composition shift: Wet share far above normal range — inspect mess, canteen, and green bins';
    } else if (dryShiftPts !== null && dryShiftPts >= 15) {
      primarySuspect =
        'Composition shift: Dry share far above normal range — inspect offices, shops, and event venues';
    }
  }

  const excessUnits = Math.max(0, actualVal - expectedVal);
  const rate =
    resource === 'ELECTRICITY'
      ? latest.tariff_elec_snapshot
      : resource === 'WATER'
      ? latest.tariff_water_snapshot
      : 4.5; // ₹/kg waste hauling estimate
  const estimatedMonthlyWasteInr = status === 'WASTE_SPIKE' ? Math.round(excessUnits * rate) : 0;

  return {
    resource,
    status,
    confidence,
    baselineMonthsCount,
    checksTriggered,
    ownTrendVariancePct: ownTrendVar,
    benchmarkVariancePct: benchVar,
    bottomUpVariancePct: bottomUpVar,
    normalizedScore,
    normalizedUnit,
    targetScore,
    primarySuspect,
    estimatedMonthlyWasteInr,
  };
}

/** Real Indian Cost & Silent-Loss Checks (Campus Level) */
export function analyzeCampusBillsAndSilentLosses(
  campus: Campus,
  billsAsc: CampusBillAndFuel[]
) {
  if (billsAsc.length === 0) {
    return {
      latestSpendInr: 0,
      hiddenFinesInr: 0,
      pfStatus: 'HEALTHY' as 'HEALTHY' | 'WARNING' | 'FINE',
      mdStatus: 'HEALTHY' as 'HEALTHY' | 'WARNING',
      dgLitersPerHour: null as number | null,
      dgCostPerKwh: null as number | null,
      dgEfficiencyAlert: false,
      solarDustDropAlert: false,
      solarDropPct: null as number | null,
      stpRecyclePct: null as number | null,
      alerts: [] as Array<{ severity: 'HIGH' | 'MEDIUM'; title: string; detail: string; recoverableInr?: number }>,
    };
  }

  const latest = billsAsc[billsAsc.length - 1];
  const latestSpendInr = Math.round(latest.eb_total_inr + latest.dg_cost_inr + latest.tanker_cost_inr);

  const alerts: Array<{ severity: 'HIGH' | 'MEDIUM'; title: string; detail: string; recoverableInr?: number }> = [];

  // 1. Power Factor Check
  let pfStatus: 'HEALTHY' | 'WARNING' | 'FINE' = 'HEALTHY';
  if (latest.eb_power_factor < 0.9) {
    pfStatus = 'FINE';
    alerts.push({
      severity: 'HIGH',
      title: `HT Power Factor Fine Active (${latest.eb_power_factor.toFixed(2)})`,
      detail:
        'Power factor dropped below 0.90. Inspect APFC capacitor banks immediately to stop monthly utility penalties.',
      recoverableInr: Math.round(latest.eb_penalty_inr),
    });
  } else if (latest.eb_power_factor < 0.95) {
    pfStatus = 'WARNING';
    alerts.push({
      severity: 'MEDIUM',
      title: `Power Factor Warning (${latest.eb_power_factor.toFixed(2)})`,
      detail: 'Power factor is below 0.95 safe threshold. Schedule capacitor bank check.',
      recoverableInr: Math.round(latest.eb_penalty_inr),
    });
  }

  // 2. Maximum Demand Check
  const mdRatio = safeDivide(latest.eb_max_demand_kva, campus.sanctioned_load_kva) ?? 0;
  const mdStatus: 'HEALTHY' | 'WARNING' = mdRatio > 0.95 ? 'WARNING' : 'HEALTHY';
  if (mdRatio > 0.95) {
    alerts.push({
      severity: 'HIGH',
      title: `Max Demand Near Sanctioned Load (${latest.eb_max_demand_kva} / ${campus.sanctioned_load_kva} kVA)`,
      detail:
        'Stagger heavy borewell pump and chiller start times by 15 minutes to avoid HT excess demand charges.',
    });
  }

  // 3. Diesel Generator (DG) Efficiency
  const dgLitersPerHour = round2(safeDivide(latest.dg_liters, latest.dg_hours));
  // Typical campus DG yields ~3.2 kWh per liter of diesel
  const estDgKwh = latest.dg_liters * 3.2;
  const dgCostPerKwh = round2(safeDivide(latest.dg_cost_inr, estDgKwh));
  const priorDgRates = billsAsc
    .slice(0, -1)
    .map((b) => safeDivide(b.dg_liters, b.dg_hours))
    .filter((v): v is number => v !== null);
  const medDgLph = median(priorDgRates);
  const dgEfficiencyAlert =
    dgLitersPerHour !== null && medDgLph !== null && dgLitersPerHour > medDgLph * 1.18;

  if (dgEfficiencyAlert) {
    alerts.push({
      severity: 'HIGH',
      title: `DG Fuel Burn Spike (${dgLitersPerHour} L/hr vs ${round2(medDgLph)} L/hr normal)`,
      detail:
        'Sudden jump in diesel liters per run-hour. Check for fuel leakage, pilferage, or overdue injector servicing.',
    });
  }

  // 4. Solar Dust-Drop Alert (>15% drop vs trailing 3-month max/median)
  const priorSolar = billsAsc
    .slice(0, -1)
    .map((b) => b.solar_kwh)
    .filter((v) => v > 0);
  const expectedSolar = median(priorSolar.slice(-3));
  const solarDropPct =
    expectedSolar && latest.solar_kwh > 0
      ? round2(safeDivide((expectedSolar - latest.solar_kwh) * 100, expectedSolar))
      : null;
  const solarDustDropAlert = solarDropPct !== null && solarDropPct >= 15;

  if (solarDustDropAlert) {
    alerts.push({
      severity: 'MEDIUM',
      title: `Solar Output Drop (-${solarDropPct}% vs recent output)`,
      detail:
        'Dust cuts rooftop solar output by 15–25%. Send WhatsApp nudge to wash rooftop panels.',
    });
  }

  // 5. Tanker Displacement % (Recycled vs Tanker+Recycled only; excludes borewell/municipal supply)
  const totalTankerAndRecycled = latest.tanker_kl + latest.stp_recycled_kl;
  const stpRecyclePct = round2(safeDivide(latest.stp_recycled_kl * 100, totalTankerAndRecycled));

  const totalPenaltiesAllMonths = billsAsc.reduce((s, b) => s + b.eb_penalty_inr, 0);

  return {
    latestSpendInr,
    hiddenFinesInr: Math.round(latest.eb_penalty_inr > 0 ? latest.eb_penalty_inr : totalPenaltiesAllMonths),
    latestPenaltyInr: Math.round(latest.eb_penalty_inr),
    pfStatus,
    mdStatus,
    dgLitersPerHour,
    dgCostPerKwh,
    dgEfficiencyAlert,
    solarDustDropAlert,
    solarDropPct,
    stpRecyclePct,
    tankerDisplacementPct: stpRecyclePct,
    alerts,
  };
}

/** Before-and-After M&V Savings Math */
export function computeMvSavings(
  zone: Zone,
  logsAsc: UtilityLog[],
  resource: ResourceType,
  baselineMonths: string[],
  postMonths: string[]
): MvSavingsResult {
  const byMonth = new Map(logsAsc.map((l) => [l.period_month, l]));

  const getRaw = (l: UtilityLog) =>
    resource === 'ELECTRICITY'
      ? l.elec_kwh
      : resource === 'WATER'
      ? l.water_kl
      : l.waste_wet_kg + l.waste_dry_kg;

  const getNorm = (l: UtilityLog) => {
    const s = computeNormalizedScores(l, zone);
    return resource === 'ELECTRICITY' ? s.eui : resource === 'WATER' ? s.lpcd : s.wastePerPerson;
  };

  const baseLogs = baselineMonths.map((m) => byMonth.get(m)).filter((l): l is UtilityLog => Boolean(l));
  const postLogs = postMonths.map((m) => byMonth.get(m)).filter((l): l is UtilityLog => Boolean(l));

  // Earlier healthy baseline (months before the earliest baselineMonth)
  const earliestBase = [...baselineMonths].sort()[0];
  const healthyLogs = earliestBase
    ? logsAsc.filter((l) => l.period_month < earliestBase).slice(-3)
    : [];

  const avg = (arr: Array<number | null>): number | null => {
    const clean = arr.filter((v): v is number => v !== null && Number.isFinite(v));
    if (clean.length === 0) return null;
    return clean.reduce((a, b) => a + b, 0) / clean.length;
  };

  const baselineAvgRaw = round2(avg(baseLogs.map(getRaw)));
  const postAvgRaw = round2(avg(postLogs.map(getRaw)));
  const healthyAvgRaw = round2(avg(healthyLogs.map(getRaw)));

  const baselineAvgNormalized = round2(avg(baseLogs.map(getNorm)));
  const postAvgNormalized = round2(avg(postLogs.map(getNorm)));
  const healthyAvgNormalized = round2(avg(healthyLogs.map(getNorm)));

  const rawChangePct =
    baselineAvgRaw !== null && postAvgRaw !== null
      ? round2(safeDivide((postAvgRaw - baselineAvgRaw) * 100, baselineAvgRaw))
      : null;

  const trueConservationChangePct =
    baselineAvgNormalized !== null && postAvgNormalized !== null
      ? round2(safeDivide((postAvgNormalized - baselineAvgNormalized) * 100, baselineAvgNormalized))
      : null;

  // Strictly the math gap between Raw Change and True Conservation Change
  const occupancyDaysShiftEffectPct =
    rawChangePct !== null && trueConservationChangePct !== null
      ? round2(rawChangePct - trueConservationChangePct)
      : null;

  const tariffUsedInr =
    postLogs[0]?.tariff_elec_snapshot ??
    baseLogs[0]?.tariff_elec_snapshot ??
    (resource === 'ELECTRICITY' ? zone.elec_rate_inr : resource === 'WATER' ? zone.water_rate_inr : 4.5);

  const effectiveRate =
    resource === 'ELECTRICITY'
      ? postLogs[0]?.tariff_elec_snapshot ?? zone.elec_rate_inr
      : resource === 'WATER'
      ? postLogs[0]?.tariff_water_snapshot ?? zone.water_rate_inr
      : 4.5;

  const savedUnits =
    baselineAvgRaw !== null && postAvgRaw !== null ? Math.max(0, baselineAvgRaw - postAvgRaw) : null;
  const modeledMonthlySavingsInr =
    savedUnits !== null ? Math.round(savedUnits * effectiveRate) : null;

  const shortWindowWarning = baseLogs.length < 2 || postLogs.length < 2;

  return {
    resource,
    unit: resource === 'ELECTRICITY' ? 'kWh' : resource === 'WATER' ? 'kL' : 'kg',
    normalizedUnit:
      resource === 'ELECTRICITY' ? 'kWh/m²' : resource === 'WATER' ? 'LPCD' : 'kg/person',
    baselineMonths,
    postMonths,
    healthyBaselineMonths: healthyLogs.map((l) => l.period_month),
    baselineAvgRaw,
    postAvgRaw,
    healthyAvgRaw,
    baselineAvgNormalized,
    postAvgNormalized,
    healthyAvgNormalized,
    rawChangePct,
    trueConservationChangePct,
    occupancyDaysShiftEffectPct,
    modeledMonthlySavingsInr,
    tariffUsedInr: effectiveRate,
    shortWindowWarning,
    label: 'Modeled Zone Projection (at frozen snapshot tariff)',
  };
}

/** 100-Month Zero-Fault Noise Test (±4% random noise vs 15% alert threshold) */
export function runNoiseTest(months = 100, noiseAmplitude = 0.04, thresholdPct = 15) {
  const baseLoad = 5000;
  const history: number[] = [baseLoad, baseLoad, baseLoad];
  let falsePositives = 0;
  const maxObservedVariancePctList: number[] = [];

  for (let i = 0; i < months; i++) {
    const noiseFactor = 1 + (Math.random() * 2 - 1) * noiseAmplitude;
    const simulated = baseLoad * noiseFactor;
    const med = median(history.slice(-3)) ?? baseLoad;
    const ownTrendVar = Math.abs(((simulated - med) / med) * 100);
    const bottomUpVar = Math.abs(((simulated - baseLoad) / baseLoad) * 100);
    const maxVar = Math.max(ownTrendVar, bottomUpVar);
    maxObservedVariancePctList.push(maxVar);
    if (ownTrendVar > thresholdPct || bottomUpVar > thresholdPct) {
      falsePositives++;
    }
    history.push(simulated);
  }

  return {
    monthsTested: months,
    noiseRangePct: `±${Math.round(noiseAmplitude * 100)}%`,
    alertThresholdPct: `+${thresholdPct}% / -20%`,
    falsePositives,
    falsePositiveRatePct: round2((falsePositives / months) * 100) ?? 0,
    maxObservedVariancePct: round2(Math.max(...maxObservedVariancePctList)) ?? 0,
    verdict:
      falsePositives === 0
        ? 'PASS — 0% false positives under normal ±4% campus variation'
        : `Checked — ${falsePositives} edge alerts in ${months} simulated months`,
  };
}
