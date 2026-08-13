/** Gauge full-scale steps in tokens/sec. */
export const SCALES = [50, 100, 200, 400, 800, 1600, 3200];

/** Smallest scale that fits the value with headroom. */
export function pickScale(value: number): number {
  return SCALES.find((s) => value * 1.1 <= s) ?? SCALES[SCALES.length - 1];
}

/** Square-root mapping, like speedtest dials: more resolution at the low end. */
export function gaugeFraction(value: number, max: number): number {
  if (!(value > 0) || !(max > 0)) return 0;
  return Math.min(1, Math.sqrt(value / max));
}

export const START_DEG = 135;
export const SWEEP_DEG = 270;

export function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const rad = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

/** SVG arc path from fraction a to b of the sweep. */
export function arcPath(cx: number, cy: number, r: number, a: number, b: number): string {
  const [x1, y1] = polar(cx, cy, r, START_DEG + SWEEP_DEG * a);
  const [x2, y2] = polar(cx, cy, r, START_DEG + SWEEP_DEG * b);
  const large = SWEEP_DEG * (b - a) > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/** Tick values for a scale: 0 plus evenly spaced points in value space. */
export function ticks(max: number): number[] {
  return [0, 0.05, 0.1, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f));
}
