import { Time } from 'lightweight-charts';
import { Candle } from '../types/indicators';
import { DetectedPattern } from './types';
import { neonLineColor, NEON_PATTERN_LINE_COLORS } from './patternMeta';

/** Stable id for one drawn chart pattern (all of its lines). */
export function chartPatternDismissKey(pattern: DetectedPattern): string {
  return `${pattern.scale ?? 'major'}:${pattern.id}:${pattern.startIndex}:${pattern.endIndex}`;
}

export function filterDismissedChartPatterns(
  patterns: DetectedPattern[],
  dismissed: ReadonlySet<string>,
): DetectedPattern[] {
  if (dismissed.size === 0) return patterns;
  return patterns.filter((p) => p.category !== 'chart' || !dismissed.has(chartPatternDismissKey(p)));
}

/** Highest vertex — X sits just above this so it does not sit on the candles. */
export function chartPatternDismissAnchor(
  pattern: DetectedPattern,
): { time: number; price: number } | null {
  const lines = pattern.geometry?.lines;
  if (!lines?.length) return null;
  let time = lines[0].from.time;
  let price = -Infinity;
  for (const line of lines) {
    for (const pt of [line.from, line.to]) {
      if (pt.price >= price) {
        price = pt.price;
        time = pt.time;
      }
    }
  }
  return Number.isFinite(price) ? { time, price } : null;
}

export interface PatternLineOverlay {
  id: string;
  label: string;
  color: string;
  dashed: boolean;
  lineWidth: number;
  points: Array<{ time: Time; value: number }>;
}

const CANDLE_MARKER_COLOR = {
  bullish: '#00FF66',
  bearish: '#FF1744',
  neutral: '#00F5FF',
};

/** Full display name for chart annotations — never truncate/abbreviate. */
export function patternAnnotationLabel(pattern: DetectedPattern): string {
  const base = pattern.label.trim();
  if (!base) return pattern.id;
  if (pattern.scale === 'nested') return `${base} (nested)`;
  return base;
}

/** Build lightweight-charts line overlays — hot pink / purple neon geometry */
export function buildPatternLineOverlays(
  candles: Candle[],
  patterns: DetectedPattern[],
): PatternLineOverlay[] {
  const chartPatterns = patterns
    .filter((p) => p.category === 'chart' && p.geometry?.lines.length)
    .slice(0, 12);

  const overlays: PatternLineOverlay[] = [];

  for (const pattern of chartPatterns) {
    const nested = pattern.scale === 'nested';
    for (const [i, line] of (pattern.geometry?.lines ?? []).entries()) {
      if (line.from.time === line.to.time && line.from.price === line.to.price) continue;
      const color = neonLineColor(line.role, i, pattern.scale);
      overlays.push({
        id: `${pattern.scale ?? 'major'}-${pattern.id}-${pattern.startIndex}-${line.role}-${i}`,
        label: nested ? `${pattern.label} (nested)` : pattern.label,
        color,
        dashed: nested || line.role === 'neckline',
        lineWidth: nested
          ? 2
          : line.role === 'horizontal' || line.role === 'neckline' ? 4 : 3,
        points: [
          { time: line.from.time as Time, value: line.from.price },
          { time: line.to.time as Time, value: line.to.price },
        ],
      });
    }
  }

  return overlays.slice(-20);
}

export interface PatternCandleMarker {
  time: Time;
  position: 'aboveBar' | 'belowBar';
  shape: 'arrowUp' | 'arrowDown' | 'circle';
  color: string;
  /** Shape-only marker text — names render as callouts, not cramped bar tags. */
  text: string;
  price?: number;
}

/** Mark completion point for chart patterns (shape only; name is a callout). */
export function buildPatternPeakMarkers(
  candles: Candle[],
  patterns: DetectedPattern[],
): PatternCandleMarker[] {
  const markers: PatternCandleMarker[] = [];
  const chartPatterns = patterns.filter((p) => p.category === 'chart').slice(0, 3);

  for (const pattern of chartPatterns) {
    if (pattern.geometry?.markerIndex != null) {
      const c = candles[pattern.geometry.markerIndex];
      if (c) {
        markers.push({
          time: c.time as Time,
          position: pattern.direction === 'bullish' ? 'belowBar' : 'aboveBar',
          shape: 'circle',
          color: NEON_PATTERN_LINE_COLORS.purple,
          text: '',
          price: pattern.geometry.markerPrice,
        });
      }
    }
  }

  return markers.slice(-6);
}

/** Mark recent candlestick pattern hits (shape only; name is a callout). */
export function buildCandlestickMarkers(
  candles: Candle[],
  patterns: DetectedPattern[],
): PatternCandleMarker[] {
  return patterns
    .filter((p) => p.category === 'candlestick')
    .slice(0, 6)
    .map((p) => {
      const c = candles[p.endIndex];
      const price = c ? (p.direction === 'bullish' ? c.low : c.high) : undefined;
      return {
        time: p.time as Time,
        position: p.direction === 'bullish' ? 'belowBar' as const : 'aboveBar' as const,
        shape: p.direction === 'bullish' ? 'arrowUp' as const : p.direction === 'bearish' ? 'arrowDown' as const : 'circle' as const,
        color: CANDLE_MARKER_COLOR[p.direction],
        text: '',
        price,
      };
    });
}

export interface PatternCalloutSpec {
  id: string;
  label: string;
  time: number;
  price: number;
  color: string;
  /** Prefer label above (bearish/peak) or below (bullish) the candle tip. */
  side: 'above' | 'below';
  category: PatternCategoryForCallout;
}

type PatternCategoryForCallout = 'candlestick' | 'chart';

/**
 * Callout descriptors for pattern annotations (full names + leader anchors).
 * Candlesticks first (max 6), then chart peak markers (max 3).
 */
export function buildPatternCallouts(
  candles: Candle[],
  patterns: DetectedPattern[],
): PatternCalloutSpec[] {
  const callouts: PatternCalloutSpec[] = [];

  for (const p of patterns.filter((x) => x.category === 'candlestick').slice(0, 6)) {
    const c = candles[p.endIndex];
    if (!c) continue;
    const above = p.direction !== 'bullish';
    callouts.push({
      id: `candle:${p.id}:${p.endIndex}`,
      label: patternAnnotationLabel(p),
      time: p.time,
      price: above ? c.high : c.low,
      color: CANDLE_MARKER_COLOR[p.direction],
      side: above ? 'above' : 'below',
      category: 'candlestick',
    });
  }

  for (const pattern of patterns.filter((p) => p.category === 'chart').slice(0, 3)) {
    if (pattern.geometry?.markerIndex == null) continue;
    const c = candles[pattern.geometry.markerIndex];
    if (!c) continue;
    const price = pattern.geometry.markerPrice ?? (pattern.direction === 'bullish' ? c.low : c.high);
    const above = pattern.direction !== 'bullish';
    callouts.push({
      id: `chart:${chartPatternDismissKey(pattern)}`,
      label: patternAnnotationLabel(pattern),
      time: c.time,
      price,
      color: NEON_PATTERN_LINE_COLORS.purple,
      side: above ? 'above' : 'below',
      category: 'chart',
    });
  }

  return callouts;
}

export interface PatternCalloutLayoutInput {
  id: string;
  label: string;
  color: string;
  side: 'above' | 'below';
  /** Candle tip in pane pixels. */
  anchorX: number;
  anchorY: number;
  category: PatternCategoryForCallout;
}

export interface PatternCalloutLayout {
  id: string;
  label: string;
  color: string;
  category: PatternCategoryForCallout;
  /** Tip of the candle (leader start). */
  anchorX: number;
  anchorY: number;
  /** Label box top-left. */
  boxX: number;
  boxY: number;
  boxW: number;
  boxH: number;
  /** Leader end on the label edge. */
  tipX: number;
  tipY: number;
}

const LABEL_PAD_X = 8;
const LABEL_PAD_Y = 5;
const CHAR_W = 6.2;
const LABEL_H = 20;
const LEADER_GAP = 10;
const SIDE_OFFSET = 14;
const STACK_GAP = 4;
const EDGE_PAD = 4;

function estimateLabelWidth(label: string, compact: boolean): number {
  const len = Math.max(label.length, 4);
  const charW = compact ? 5.4 : CHAR_W;
  return Math.min(compact ? 148 : 200, Math.ceil(len * charW) + LABEL_PAD_X * 2);
}

function boxesOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
  gap = STACK_GAP,
): boolean {
  return !(
    a.x + a.w + gap <= b.x
    || b.x + b.w + gap <= a.x
    || a.y + a.h + gap <= b.y
    || b.y + b.h + gap <= a.y
  );
}

/**
 * Place callout boxes beside candles with short leader lines.
 * Stacks vertically when several patterns fire near the same bar.
 */
export function layoutPatternCallouts(
  inputs: PatternCalloutLayoutInput[],
  pane: { width: number; height: number },
  opts?: { compact?: boolean },
): PatternCalloutLayout[] {
  const compact = opts?.compact ?? pane.width < 480;
  const placed: PatternCalloutLayout[] = [];

  const sorted = [...inputs].sort((a, b) => a.anchorX - b.anchorX || a.anchorY - b.anchorY);

  for (const item of sorted) {
    const boxW = estimateLabelWidth(item.label, compact);
    const boxH = LABEL_H;
    const preferRight = item.anchorX < pane.width * 0.62;
    let boxX = preferRight
      ? item.anchorX + SIDE_OFFSET
      : item.anchorX - SIDE_OFFSET - boxW;
    let boxY = item.side === 'above'
      ? item.anchorY - LEADER_GAP - boxH
      : item.anchorY + LEADER_GAP;

    boxX = Math.max(EDGE_PAD, Math.min(boxX, pane.width - boxW - EDGE_PAD));
    boxY = Math.max(EDGE_PAD, Math.min(boxY, pane.height - boxH - EDGE_PAD));

    // Nudge away from overlapping labels (stack along the preferred vertical side).
    let guard = 0;
    while (guard < 24) {
      const self = { x: boxX, y: boxY, w: boxW, h: boxH };
      const hit = placed.find((p) => boxesOverlap(self, { x: p.boxX, y: p.boxY, w: p.boxW, h: p.boxH }));
      if (!hit) break;
      const step = boxH + STACK_GAP;
      if (item.side === 'above') {
        boxY = hit.boxY - step;
        if (boxY < EDGE_PAD) {
          boxY = hit.boxY + step;
          if (boxY + boxH > pane.height - EDGE_PAD) break;
        }
      } else {
        boxY = hit.boxY + step;
        if (boxY + boxH > pane.height - EDGE_PAD) {
          boxY = hit.boxY - step;
          if (boxY < EDGE_PAD) break;
        }
      }
      guard += 1;
    }

    boxY = Math.max(EDGE_PAD, Math.min(boxY, pane.height - boxH - EDGE_PAD));

    const tipX = preferRight ? boxX : boxX + boxW;
    const tipY = boxY + boxH / 2;

    placed.push({
      id: item.id,
      label: item.label,
      color: item.color,
      category: item.category,
      anchorX: item.anchorX,
      anchorY: item.anchorY,
      boxX,
      boxY,
      boxW,
      boxH,
      tipX,
      tipY,
    });
  }

  return placed;
}
