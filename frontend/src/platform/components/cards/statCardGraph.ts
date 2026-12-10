/**
 * Stat-card background-graph geometry. Pure helpers that turn a numeric series
 * into SVG primitives for the `line` and `bar` background modes (donut uses a
 * CSS conic-gradient driven by `graphPercent`, so it needs no helper).
 *
 * All output is in a fixed 100×40 user space; the card renders it into an
 * absolutely-positioned <svg preserveAspectRatio="none"> that stretches to fill.
 */

export interface Sparkline {
  /** `points` for a <polyline>. */
  line: string;
  /** `d` for a closed <path> area fill. */
  area: string;
}

export interface BarRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const W = 100;
const H = 40;

/** Build line + area geometry from a series (empty when < 2 points). */
export function sparkline(data: readonly number[] | undefined, w = W, h = H): Sparkline {
  if (!data || data.length < 2) return { line: "", area: "" };
  const max = Math.max(...data);
  const min = Math.min(...data);
  const span = max - min || 1;
  const step = w / (data.length - 1);
  const pts = data.map((v, i) => {
    const x = +(i * step).toFixed(2);
    const y = +(h - ((v - min) / span) * h).toFixed(2);
    return `${x},${y}`;
  });
  const line = pts.join(" ");
  const area = `M${pts.join(" L")} L${w},${h} L0,${h} Z`;
  return { line, area };
}

/** Build bar rects from a series (empty when no points). */
export function barRects(
  data: readonly number[] | undefined,
  w = W,
  h = H,
  gapRatio = 0.25,
): BarRect[] {
  if (!data || data.length === 0) return [];
  const max = Math.max(...data) || 1;
  const slot = w / data.length;
  const bw = slot * (1 - gapRatio);
  return data.map((v, i) => {
    const bh = Math.max(1, (v / max) * h);
    return {
      x: +(i * slot + (slot - bw) / 2).toFixed(2),
      y: +(h - bh).toFixed(2),
      width: +bw.toFixed(2),
      height: +bh.toFixed(2),
    };
  });
}
