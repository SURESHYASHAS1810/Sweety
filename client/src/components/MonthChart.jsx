import { useMemo } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { addDays, formatShort } from '../utils/dates';
import { TARGET_HIGH, TARGET_LOW } from '../utils/glucose';

// Four distinct hues, one per time slot, readable on white.
const SLOT_COLORS = {
  MORNING_FASTING: '#26163D',
  AFTER_BREAKFAST: '#C81E55',
  AFTER_LUNCH: '#7A4FD6',
  AFTER_DINNER: '#C98A00',
};

export default function MonthChart({ readings, from, to, slots, title }) {
  const data = useMemo(() => {
    const byDate = {};
    readings.forEach((r) => {
      (byDate[r.date] ||= {})[r.slot] = r.value;
    });
    const rows = [];
    for (let d = from; d <= to; d = addDays(d, 1)) {
      rows.push({ date: d, label: formatShort(d), ...byDate[d] });
    }
    return rows;
  }, [readings, from, to]);

  return (
    <section className="panel chart-panel" aria-labelledby="chart-title">
      <div className="panel-head">
        <h2 id="chart-title" className="panel-title">{title}</h2>
        <p className="muted small">
          {formatShort(from)} – {formatShort(to)}. Shaded band is the {TARGET_LOW}–{TARGET_HIGH} mg/dl target range.
        </p>
      </div>

      {readings.length === 0 ? (
        <div className="empty compact">
          <p className="empty-title">No readings this month yet.</p>
          <p>Your readings will be drawn here as a line for each time slot.</p>
        </div>
      ) : (
        <div className="chart" role="img" aria-label={`Line chart of ${readings.length} readings from ${formatShort(from)} to ${formatShort(to)}`}>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
              <CartesianGrid vertical={false} stroke="#E3DDEE" />
              <ReferenceArea y1={TARGET_LOW} y2={TARGET_HIGH} fill="#0B7A66" fillOpacity={0.09} ifOverflow="extendDomain" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#6B5E80' }} tickLine={false} axisLine={{ stroke: '#E3DDEE' }} minTickGap={22} />
              <YAxis
                domain={[40, (max) => Math.max(220, Math.ceil(max / 20) * 20)]}
                tick={{ fontSize: 12, fill: '#6B5E80' }}
                tickLine={false}
                axisLine={false}
                width={48}
              />
              <Tooltip
                contentStyle={{ borderRadius: 12, border: '1px solid #E3DDEE', fontFamily: 'inherit' }}
                formatter={(value) => [`${value} mg/dl`]}
              />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 13, paddingTop: 8 }} />
              {slots.map((slot) => (
                <Line
                  key={slot.key}
                  type="monotone"
                  dataKey={slot.key}
                  name={slot.label}
                  stroke={SLOT_COLORS[slot.key]}
                  strokeWidth={2}
                  dot={{ r: 3, strokeWidth: 0, fill: SLOT_COLORS[slot.key] }}
                  activeDot={{ r: 5 }}
                  connectNulls
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
