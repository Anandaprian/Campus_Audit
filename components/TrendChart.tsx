'use client';

import React from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface TrendPoint {
  period_month: string;
  elec_kwh: number;
  expected_elec_kwh: number;
  elec_eui: number;
  expected_elec_eui: number;
  water_kl: number;
  expected_water_kl: number;
  water_lpcd: number;
  expected_water_lpcd: number;
  waste_kg: number;
  expected_waste_kg: number;
  waste_per_person: number;
  expected_waste_per_person: number;
  event_type: string;
  season_tag: string;
  notes: string;
}

export function TrendChart({
  data,
  resource,
  normalized,
}: {
  data: TrendPoint[];
  resource: 'ELECTRICITY' | 'WATER' | 'WASTE';
  normalized: boolean;
}) {
  const actualKey =
    resource === 'ELECTRICITY'
      ? normalized
        ? 'elec_eui'
        : 'elec_kwh'
      : resource === 'WATER'
      ? normalized
        ? 'water_lpcd'
        : 'water_kl'
      : normalized
      ? 'waste_per_person'
      : 'waste_kg';

  const expectedKey =
    resource === 'ELECTRICITY'
      ? normalized
        ? 'expected_elec_eui'
        : 'expected_elec_kwh'
      : resource === 'WATER'
      ? normalized
        ? 'expected_water_lpcd'
        : 'expected_water_kl'
      : normalized
      ? 'expected_waste_per_person'
      : 'expected_waste_kg';

  const unitLabel =
    resource === 'ELECTRICITY'
      ? normalized
        ? 'EUI (kWh/m²)'
        : 'kWh'
      : resource === 'WATER'
      ? normalized
        ? 'LPCD (L/person/day)'
        : 'kL'
      : normalized
      ? 'kg/person'
      : 'kg';

  const barColor =
    resource === 'ELECTRICITY' ? '#059669' : resource === 'WATER' ? '#0284c7' : '#d97706';

  return (
    <div className="w-full h-72">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 20, bottom: 5, left: 0 }} barGap={-28}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="period_month" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip
            formatter={(value: unknown, name: string) => [`${value} ${unitLabel}`, name]}
          />
          <Legend />
          <Bar
            dataKey={expectedKey}
            name={`Expected Snapshot (${unitLabel})`}
            fill="#e2e8f0"
            stroke="#94a3b8"
            strokeWidth={1.5}
            barSize={44}
            radius={[6, 6, 0, 0]}
          />
          <Bar
            dataKey={actualKey}
            name={`Actual (${unitLabel}) — Red = Spike`}
            fill={barColor}
            barSize={30}
            radius={[6, 6, 0, 0]}
          >
            {data.map((entry, idx) => {
              const act = Number(entry[actualKey]);
              const exp = Number(entry[expectedKey]);
              const isSpike = exp > 0 && act > exp * 1.12;
              return <Cell key={`cell-${idx}`} fill={isSpike ? '#ef4444' : barColor} />;
            })}
          </Bar>
          <Line
            type="monotone"
            dataKey={actualKey}
            name={`Actual Trend (${unitLabel})`}
            stroke="#0f172a"
            strokeWidth={2.5}
            dot={{ r: 5, fill: '#ffffff', stroke: '#0f172a', strokeWidth: 2.5 }}
            activeDot={{ r: 7 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
