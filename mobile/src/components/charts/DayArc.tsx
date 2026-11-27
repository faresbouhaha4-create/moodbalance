import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Text } from '@/components/ui';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { colors, motion } from '@/theme/tokens';
import { time } from '@/utils/format';

const AnimatedPath = Animated.createAnimatedComponent(Path);

export interface ArcCheckin {
  id: string;
  recorded_at: string;
  mood: number;
}

const HEIGHT = 150;
const PAD = 18;
const DAY_START = 6; // hours
const DAY_END = 24;

type P = { x: number; y: number };
const lerp = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

function fraction(d: Date): number {
  const h = d.getHours() + d.getMinutes() / 60;
  return Math.max(0, Math.min(1, (h - DAY_START) / (DAY_END - DAY_START)));
}

/**
 * Signature of MoodBalance: the course of the day as an arc, from morning to night.
 * The elapsed part is lit (ochre), the rest dotted; each check-in sits on the arc with
 * its value. Purely descriptive: no colour judges the value.
 */
export function DayArc({ checkins, now = new Date(), showNow = true }: { checkins: ArcCheckin[]; now?: Date; showNow?: boolean }) {
  const [w, setW] = useState(0);
  const reduced = useReducedMotion();
  const draw = useRef(new Animated.Value(reduced ? 1 : 0)).current;

  useEffect(() => {
    if (!w) return;
    if (reduced) {
      draw.setValue(1);
      return;
    }
    draw.setValue(0);
    Animated.timing(draw, { toValue: 1, duration: motion.slow * 2, easing: Easing.out(Easing.exp), useNativeDriver: false }).start();
  }, [w, reduced, draw]);

  const p0 = { x: PAD, y: HEIGHT - 16 };
  const p2 = { x: w - PAD, y: HEIGHT - 16 };
  const p1 = { x: w / 2, y: -HEIGHT * 0.55 };
  const at = (t: number) => lerp(lerp(p0, p1, t), lerp(p1, p2, t), t);
  const tNow = fraction(now);
  // De Casteljau split: the lit part of the arc ends at "now"
  const c1 = lerp(p0, p1, tNow);
  const end = at(tNow);
  const litLength = 1000;

  const sorted = [...checkins].sort((a, b) => a.recorded_at.localeCompare(b.recorded_at));
  // Check-ins closer than a disc's width are drawn as one disc (latest value, "+n").
  const clusters: ArcCheckin[][] = [];
  for (const c of sorted) {
    const last = clusters.at(-1);
    const x = at(fraction(new Date(c.recorded_at))).x;
    if (last && Math.abs(at(fraction(new Date(last[last.length - 1].recorded_at))).x - x) < 44) last.push(c);
    else clusters.push([c]);
  }
  const lastCluster = clusters.at(-1);
  // When "now" sits on the latest disc, the disc wears the ochre ring instead of a separate dot.
  const nowOnLast = showNow && !!lastCluster && Math.abs(at(fraction(new Date(lastCluster[lastCluster.length - 1].recorded_at))).x - at(tNow).x) < 40;
  const summary = sorted.length
    ? `Aujourd'hui, ${sorted.length} check-in${sorted.length > 1 ? 's' : ''} : ${sorted.map((c) => `humeur ${c.mood} à ${time(c.recorded_at)}`).join(', ')}.`
    : "Aujourd'hui, pas encore de check-in.";

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: HEIGHT + 22 }} accessible accessibilityRole="image" accessibilityLabel={summary}>
      {w > 0 && (
        <>
          <Svg width={w} height={HEIGHT}>
            <Path d={`M${p0.x},${p0.y} Q${p1.x},${p1.y} ${p2.x},${p2.y}`} stroke={colors.hairlineStrong} strokeWidth={2} strokeDasharray="1 7" strokeLinecap="round" fill="none" />
            {tNow > 0 && Platform.OS === 'web' && (
              <Path d={`M${p0.x},${p0.y} Q${c1.x},${c1.y} ${end.x},${end.y}`} stroke={colors.now} strokeWidth={3} strokeLinecap="round" fill="none" />
            )}
            {tNow > 0 && Platform.OS !== 'web' && (
              <AnimatedPath
                d={`M${p0.x},${p0.y} Q${c1.x},${c1.y} ${end.x},${end.y}`}
                stroke={colors.now}
                strokeWidth={3}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={`${litLength} ${litLength}`}
                strokeDashoffset={draw.interpolate({ inputRange: [0, 1], outputRange: [litLength, 0] })}
              />
            )}
          </Svg>
          {showNow && tNow > 0 && tNow < 1 && !nowOnLast && <View style={[styles.now, { left: end.x - 7, top: end.y - 7 }]} />}
          {clusters.map((group) => {
            const latest = group[group.length - 1];
            const p = at(fraction(new Date(latest.recorded_at)));
            return (
              <View key={latest.id} style={[styles.point, p.x > w - 60 ? { left: p.x - 57, width: 76, alignItems: 'flex-end' } : { left: p.x - 19 }, { top: p.y - 19 }]}>
                <View style={[styles.disc, group === clusters[clusters.length - 1] && nowOnLast && { borderColor: colors.now }]}>
                  <Text variant="figureXs" color={colors.onAction} tabular>
                    {latest.mood}
                  </Text>
                  {group.length > 1 && (
                    <View style={styles.more}>
                      <Text variant="caption" color={colors.text} tabular>
                        +{group.length - 1}
                      </Text>
                    </View>
                  )}
                </View>
                <Text variant="caption" muted tabular style={{ marginTop: 2 }}>
                  {time(latest.recorded_at)}
                </Text>
              </View>
            );
          })}
          <View style={styles.ends}>
            <Text variant="caption" muted>
              Matin
            </Text>
            <Text variant="caption" muted>
              Nuit
            </Text>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  now: { position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: colors.now, borderWidth: 3, borderColor: colors.ochreHalo },
  point: { position: 'absolute', width: 38, alignItems: 'center' },
  disc: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.background },
  more: { position: 'absolute', right: -10, top: -8, minWidth: 22, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.ochreHalo, alignItems: 'center', justifyContent: 'center' },
  ends: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'space-between' },
});
