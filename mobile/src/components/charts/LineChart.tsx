import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { Text } from '@/components/ui';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { colors, spacing } from '@/theme/tokens';

export interface Series {
  key: string;
  label: string;
  color: string;
  values: (number | null)[];
  /** Max of this series' own scale (e.g. 10 for 0–10 scores, 12 for hours). */
  max: number;
}

interface Props {
  series: Series[];
  labels: string[]; // x labels (same length as values)
  height?: number;
  showArea?: boolean;
  accessibilityLabel: string;
}

const PAD = { top: 12, bottom: 22, left: 4, right: 4 };

/** Smooth path through non-null points; gaps (missing days) break the line honestly. */
function buildPaths(values: (number | null)[], max: number, w: number, h: number) {
  const n = values.length;
  const x = (i: number) => PAD.left + (n <= 1 ? w / 2 : (i * (w - PAD.left - PAD.right)) / (n - 1));
  const y = (v: number) => PAD.top + (1 - Math.min(v, max) / max) * (h - PAD.top - PAD.bottom);
  const segments: { x: number; y: number }[][] = [];
  let cur: { x: number; y: number }[] = [];
  values.forEach((v, i) => {
    if (v === null || v === undefined) {
      if (cur.length) segments.push(cur);
      cur = [];
    } else cur.push({ x: x(i), y: y(v) });
  });
  if (cur.length) segments.push(cur);
  const line = segments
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
  const baseline = h - PAD.bottom;
  const area = segments
    .filter((pts) => pts.length > 1)
    .map((pts) => {
      const body = pts.map((p, i) => (i === 0 ? `M${p.x},${baseline} L${p.x},${p.y}` : `L${p.x},${p.y}`)).join(' ');
      return `${body} L${pts[pts.length - 1].x},${baseline} Z`;
    })
    .join(' ');
  const dots = segments.filter((s) => s.length === 1).flat();
  return { line, area, dots, last: segments.at(-1)?.at(-1) };
}

export function LineChart({ series, labels, height = 180, showArea = true, accessibilityLabel }: Props) {
  const [width, setWidth] = useState(0);
  const reduced = useReducedMotion();
  const reveal = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced || !width) return;
    reveal.setValue(0);
    Animated.timing(reveal, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  }, [width, series, reduced, reveal]);

  const tickEvery = Math.max(1, Math.ceil(labels.length / 6));
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      {width > 0 && (
        <Animated.View style={{ opacity: reveal }}>
          <Svg width={width} height={height}>
            <Defs>
              {series.map((s) => (
                <LinearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={s.color} stopOpacity={0.22} />
                  <Stop offset="1" stopColor={s.color} stopOpacity={0} />
                </LinearGradient>
              ))}
            </Defs>
            {[0.25, 0.5, 0.75].map((f) => (
              <Line key={f} x1={0} x2={width} y1={PAD.top + f * (height - PAD.top - PAD.bottom)} y2={PAD.top + f * (height - PAD.top - PAD.bottom)} stroke={colors.border} strokeDasharray="3 5" />
            ))}
            {series.map((s) => {
              const { line, area, dots, last } = buildPaths(s.values, s.max, width, height);
              return (
                <G key={s.key}>
                  {showArea && series.length === 1 && area ? <Path d={area} fill={`url(#g-${s.key})`} /> : null}
                  <Path d={line} stroke={s.color} strokeWidth={2.5} fill="none" strokeLinecap="round" />
                  {dots.map((d, i) => (
                    <Circle key={i} cx={d.x} cy={d.y} r={3.5} fill={s.color} />
                  ))}
                  {last && <Circle cx={last.x} cy={last.y} r={4.5} fill={colors.surface} stroke={s.color} strokeWidth={2.5} />}
                </G>
              );
            })}
          </Svg>
        </Animated.View>
      )}
      <View style={[styles.labels, { marginTop: -PAD.bottom + 4 }]}>
        {labels.map((l, i) => (
          <Text key={i} variant="caption" muted style={{ flex: 1, textAlign: 'center' }} numberOfLines={1}>
            {i % tickEvery === 0 ? l : ''}
          </Text>
        ))}
      </View>
      {series.length > 1 && (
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
      )}
    </View>
  );
}

export function BarChart({ values, labels, max, color, height = 140, accessibilityLabel, format }: { values: (number | null)[]; labels: string[]; max: number; color: string; height?: number; accessibilityLabel: string; format?: (v: number) => string }) {
  const reduced = useReducedMotion();
  const grow = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) return;
    grow.setValue(0);
    Animated.timing(grow, { toValue: 1, duration: 500, useNativeDriver: true }).start();
  }, [values, reduced, grow]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <View style={[styles.bars, { height }]}>
        {values.map((v, i) => {
          const h = v ? Math.max(4, (Math.min(v, max) / max) * (height - 18)) : 4;
          return (
            <View key={i} style={styles.barCol}>
              {v ? (
                <Text variant="caption" muted numberOfLines={1}>
                  {format ? format(v) : v}
                </Text>
              ) : null}
              <Animated.View
                style={{
                  height: h,
                  width: '62%',
                  borderRadius: 8,
                  backgroundColor: v ? color : colors.border,
                  transform: [{ scaleY: grow }, { translateY: grow.interpolate({ inputRange: [0, 1], outputRange: [h / 2, 0] }) }],
                }}
              />
            </View>
          );
        })}
      </View>
      <View style={styles.labels}>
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
  labels: { flexDirection: 'row' },
  legend: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.sm, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 12, height: 4, borderRadius: 2 },
  bars: { flexDirection: 'row', alignItems: 'flex-end' },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
});
