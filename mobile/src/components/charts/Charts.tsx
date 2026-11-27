import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

import { Text } from '@/components/ui';
import { colors, levelColor, radii, spacing } from '@/theme/tokens';
import { duration, time, weekdayShort } from '@/utils/format';

// ---------------------------------------------------------------- Week strip

export interface StripDay {
  date: string;
  mood?: number | null;
  entries: number;
}

/** Seven days as tiles: filled with the level's light, value written inside; an empty day is dotted. */
export function WeekStrip({ days, today, onPressDay, selected }: { days: StripDay[]; today: string; onPressDay?: (date: string) => void; selected?: string | null }) {
  return (
    <View style={styles.strip}>
      {days.map((d) => {
        const has = d.entries > 0 && d.mood !== null && d.mood !== undefined;
        const v = has ? Math.round(d.mood as number) : null;
        const isToday = d.date === today;
        const label = `${weekdayShort(d.date)} : ${has ? `humeur moyenne ${d.mood}` : 'pas de check-in'}`;
        return (
          <Pressable key={d.date} accessibilityRole={onPressDay ? 'button' : 'text'} accessibilityLabel={label} accessibilityState={onPressDay ? { expanded: selected === d.date } : undefined} onPress={onPressDay ? () => onPressDay(d.date) : undefined} style={styles.stripCol}>
            <Text variant="caption" color={isToday ? colors.text : colors.textMuted} style={isToday ? { fontFamily: 'AtkinsonHyperlegible_700Bold' } : undefined}>
              {weekdayShort(d.date)}
            </Text>
            <View style={[styles.tile, has ? { backgroundColor: levelColor(v) } : styles.tileEmpty, isToday && styles.tileToday, selected === d.date && styles.tileSelected]}>
              {has && (
                <Text variant="figureXs" color={v !== null && v <= 2 ? colors.raised : colors.text} tabular>
                  {v}
                </Text>
              )}
            </View>
            <View style={[styles.selectedBar, selected !== d.date && { opacity: 0 }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------- Sleep on a true 24 h axis

export interface Night {
  id: string;
  sleep_date: string;
  bedtime: string;
  wake_time: string;
  duration_minutes: number;
}

const AXIS_START = 18; // 18:00 the evening before
const AXIS_HOURS = 20; // → 14:00

function axisPos(iso: string, sleepDate: string): number {
  const d = new Date(iso);
  const [y, m, day] = sleepDate.split('-').map(Number);
  const anchor = new Date(y, m - 1, day - 1, AXIS_START, 0, 0).getTime();
  return Math.max(0, Math.min(1, (d.getTime() - anchor) / (AXIS_HOURS * 3600_000)));
}

/** Each night is a bar whose length is its exact duration, placed at its real clock time. */
export function SleepTimeline({ nights, onPressNight }: { nights: Night[]; onPressNight?: (id: string) => void }) {
  const ordered = [...nights].sort((a, b) => a.sleep_date.localeCompare(b.sleep_date)).slice(-7);
  return (
    <View>
      <View style={[styles.axis, { marginLeft: 44 }]}>
        {['18 h', '22 h', '2 h', '6 h', '10 h', '14 h'].map((h) => (
          <Text key={h} variant="caption" muted>
            {h}
          </Text>
        ))}
      </View>
      {ordered.map((n) => {
        const a = axisPos(n.bedtime, n.sleep_date);
        const b = axisPos(n.wake_time, n.sleep_date);
        return (
          <Pressable
            key={n.id}
            accessibilityRole={onPressNight ? 'button' : 'text'}
            accessibilityLabel={`Nuit du ${weekdayShort(n.sleep_date)} : coucher ${time(n.bedtime)}, réveil ${time(n.wake_time)}, ${duration(n.duration_minutes)}`}
            onPress={onPressNight ? () => onPressNight(n.id) : undefined}
            style={styles.nightRow}
          >
            <Text variant="small" muted style={{ width: 44 }}>
              {weekdayShort(n.sleep_date)}
            </Text>
            <View style={styles.nightTrack}>
              {[0.2, 0.4, 0.6, 0.8].map((g) => (
                <View key={g} style={[styles.gridLine, { left: `${g * 100}%` }]} />
              ))}
              <View style={[styles.nightBar, { left: `${a * 100}%`, width: `${Math.max(0.02, b - a) * 100}%` }]} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------- Comparison with usual habits

export interface UsualRow {
  metric: string;
  unit: 'minutes' | 'score';
  recent: number;
  usual: number;
  difference: number;
  notable: boolean;
}

const METRIC_FR: Record<string, string> = {
  mood: 'Humeur',
  energy: 'Énergie',
  activity: 'Activité',
  motivation: 'Motivation',
  agitation: 'Agitation',
  anxiety: 'Anxiété',
  sleep: 'Sommeil',
};

/** Recent week vs the four weeks before, as two bars per line with words, never a colour verdict. */
export function UsualComparison({ rows }: { rows: UsualRow[] }) {
  return (
    <View style={{ gap: spacing.md }}>
      {rows.map((r) => {
        const max = r.unit === 'minutes' ? Math.max(r.recent, r.usual, 600) : 10;
        const fmt = (v: number) => (r.unit === 'minutes' ? duration(v) : v.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
        const barColor = r.unit === 'minutes' ? colors.series.sleep : r.metric === 'mood' ? colors.series.mood : (colors.series[r.metric as keyof typeof colors.series] ?? colors.series.mood);
        const word =
          !r.notable ? 'comme d’habitude' : r.unit === 'minutes' ? (r.difference < 0 ? 'plus court que d’habitude' : 'plus long que d’habitude') : r.difference > 0 ? 'plus haute que d’habitude' : 'plus basse que d’habitude';
        return (
          <View key={r.metric} accessible accessibilityLabel={`${METRIC_FR[r.metric] ?? r.metric} : ${fmt(r.recent)} ces 7 jours, ${fmt(r.usual)} d'habitude, ${word}`} style={{ gap: 6 }}>
            <View style={styles.usualHead}>
              <Text variant="bodyStrong">{METRIC_FR[r.metric] ?? r.metric}</Text>
              <Text variant="small" color={r.notable ? colors.text : colors.textMuted}>
                {word}
              </Text>
            </View>
            <View style={styles.usualLine}>
              <Text variant="caption" muted style={styles.usualLabel}>
                7 j
              </Text>
              <View style={styles.usualTrack}>
                <View style={[styles.usualBar, { width: `${(r.recent / max) * 100}%`, backgroundColor: barColor }]} />
              </View>
              <Text variant="figureXs" tabular style={styles.usualValue}>
                {fmt(r.recent)}
              </Text>
            </View>
            <View style={styles.usualLine}>
              <Text variant="caption" muted style={styles.usualLabel}>
                D’hab.
              </Text>
              <View style={styles.usualTrack}>
                <View style={[styles.usualBar, { width: `${(r.usual / max) * 100}%`, backgroundColor: colors.hairlineStrong }]} />
              </View>
              <Text variant="figureXs" muted tabular style={styles.usualValue}>
                {fmt(r.usual)}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------- Line chart

export interface Series {
  key: string;
  label: string;
  color: string;
  values: (number | null)[];
  max: number;
}

const PAD = { top: 10, bottom: 8, left: 2, right: 2 };

function paths(values: (number | null)[], max: number, w: number, h: number) {
  const n = values.length;
  const x = (i: number) => PAD.left + (n <= 1 ? w / 2 : (i * (w - PAD.left - PAD.right)) / (n - 1));
  const y = (v: number) => PAD.top + (1 - Math.min(v, max) / max) * (h - PAD.top - PAD.bottom);
  const segs: { x: number; y: number }[][] = [];
  let cur: { x: number; y: number }[] = [];
  values.forEach((v, i) => {
    if (v === null || v === undefined) {
      if (cur.length) segs.push(cur);
      cur = [];
    } else cur.push({ x: x(i), y: y(v) });
  });
  if (cur.length) segs.push(cur);
  const line = segs
    .map((pts) =>
      pts
        .map((p, i) => {
          if (i === 0) return `M${p.x},${p.y}`;
          const prev = pts[i - 1];
          const cx = (prev.x + p.x) / 2;
          return `C${cx},${prev.y} ${cx},${p.y} ${p.x},${p.y}`;
        })
        .join(' '),
    )
    .join(' ');
  return { line, singles: segs.filter((s) => s.length === 1).flat(), last: segs.at(-1)?.at(-1) };
}

/** Lines with honest gaps for missing days; legend always shown; grid at 25/50/75 %. */
export function LineChart({ series, labels, height = 168, accessibilityLabel }: { series: Series[]; labels: string[]; height?: number; accessibilityLabel: string }) {
  const [w, setW] = useState(0);
  const every = Math.max(1, Math.ceil(labels.length / 6));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && (
          <Svg width={w} height={height}>
            {[0.25, 0.5, 0.75].map((f) => {
              const yy = PAD.top + f * (height - PAD.top - PAD.bottom);
              return <Line key={f} x1={0} x2={w} y1={yy} y2={yy} stroke={colors.hairline} strokeWidth={1} />;
            })}
            <Line x1={0} x2={w} y1={height - PAD.bottom} y2={height - PAD.bottom} stroke={colors.hairlineStrong} strokeWidth={1} />
            {series.map((s) => {
              const { line, singles, last } = paths(s.values, s.max, w, height);
              return (
                <G key={s.key}>
                  <Path d={line} stroke={s.color} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  {singles.map((d, i) => (
                    <Circle key={i} cx={d.x} cy={d.y} r={3.5} fill={s.color} />
                  ))}
                  {last && <Circle cx={last.x} cy={last.y} r={4.5} fill={colors.background} stroke={s.color} strokeWidth={2.5} />}
                </G>
              );
            })}
          </Svg>
        )}
      </View>
      {/* Only every n-th label is drawn, each with room for its full text, centred under its day */}
      <View style={[styles.xLabels, { height: 20 }]}>
        {w > 0 &&
          labels.map((l, i) =>
            i % every === 0 ? (
              <Text
                key={i}
                variant="caption"
                muted
                numberOfLines={1}
                style={{ position: 'absolute', width: 56, textAlign: 'center', left: Math.min(Math.max(((i + 0.5) / labels.length) * w - 28, 0), w - 56) }}
              >
                {l}
              </Text>
            ) : null,
          )}
      </View>
      <View style={styles.legend}>
        {series.map((s) => (
          <View key={s.key} style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: s.color }]} />
            <Text variant="caption" muted>
              {s.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Vertical bars with the value written above each one. */
export function BarChart({ values, labels, max, color, height = 132, accessibilityLabel, format }: { values: (number | null)[]; labels: string[]; max: number; color: string; height?: number; accessibilityLabel: string; format?: (v: number) => string }) {
  const [w, setW] = useState(0);
  const n = values.length;
  const gap = 8;
  const bw = n ? (w - gap * (n - 1)) / n : 0;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height }}>
        {w > 0 && (
          <Svg width={w} height={height}>
            {values.map((v, i) => {
              const h = v ? Math.max(3, (Math.min(v, max) / max) * (height - 22)) : 3;
              return <Rect key={i} x={i * (bw + gap)} y={height - h} width={bw} height={h} rx={radii.sm / 2} fill={v ? color : colors.hairline} />;
            })}
          </Svg>
        )}
        {w > 0 &&
          values.map((v, i) =>
            v ? (
              <Text
                key={i}
                variant="caption"
                muted
                tabular
                style={{ position: 'absolute', left: i * (bw + gap), width: bw, textAlign: 'center', top: height - Math.max(3, (Math.min(v, max) / max) * (height - 22)) - 18 }}
              >
                {format ? format(v) : v}
              </Text>
            ) : null,
          )}
      </View>
      <View style={styles.xLabels}>
        {labels.map((l, i) => (
          <Text key={i} variant="caption" muted style={{ flex: 1, textAlign: 'center' }} numberOfLines={1}>
            {l}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', gap: 6 },
  stripCol: { flex: 1, alignItems: 'center', gap: 6, minHeight: 64 },
  tile: { width: '100%', aspectRatio: 0.82, borderRadius: radii.sm, alignItems: 'center', justifyContent: 'center' },
  tileEmpty: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.hairlineStrong },
  tileSelected: { transform: [{ translateY: -3 }] },
  selectedBar: { height: 3, width: '60%', borderRadius: 2, backgroundColor: colors.action },
  tileToday: { borderWidth: 2, borderStyle: 'solid', borderColor: colors.text },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  nightRow: { flexDirection: 'row', alignItems: 'center', minHeight: 32 },
  nightTrack: { flex: 1, height: 32, justifyContent: 'center' },
  gridLine: { position: 'absolute', top: 4, bottom: 4, width: StyleSheet.hairlineWidth, backgroundColor: colors.hairline },
  nightBar: { position: 'absolute', height: 12, borderRadius: 6, backgroundColor: colors.series.sleep },
  usualHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.sm },
  usualLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  usualLabel: { width: 44 },
  usualTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.sunk, overflow: 'hidden' },
  usualBar: { height: '100%', borderRadius: 4 },
  usualValue: { width: 64, textAlign: 'right' },
  xLabels: { flexDirection: 'row', marginTop: 4 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg, marginTop: spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 4, borderRadius: 2 },
});
