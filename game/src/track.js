// Dock 7 Circuit — the track. A closed Catmull-Rom loop through the harbour
// control points, resampled to evenly spaced points so every car, checkpoint,
// boost pad and the minimap share one source of truth: distance along the track.
import { CHECKPOINTS_PER_LAP, METRES_PER_PIXEL, TRACK_HALF_WIDTH } from './config.js';

// Control points of the harbour loop (world pixels, 3600 x 2600). The start
// straight runs along the container yard at the bottom; the Crane Hairpin is
// the tight right-hander at the top-right; the S-curves thread the silos.
const CONTROL_POINTS = [
  [420, 1980], [950, 1980], [1500, 1980], [2050, 1960], [2520, 1860],
  [2880, 1680], [3050, 1380], [3000, 1060], [2780, 800], [2480, 640],
  [2120, 560], [1700, 560], [1320, 500], [1010, 620], [860, 900],
  [900, 1240], [760, 1560], [560, 1780],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildCentreline() {
  const n = CONTROL_POINTS.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let s = 0; s < 24; s++) raw.push(catmullRom(p0, p1, p2, p3, s / 24));
  }
  // Resample to even 8 px spacing so distance along the track is uniform.
  const pts = [];
  let acc = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i], b = raw[(i + 1) % raw.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let walked = acc;
    while (walked + 8 <= d) {
      const t = (walked + 8 - acc) / d;
      pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      walked += 8;
    }
    acc = walked - d;
    if (acc < 0) acc = 0;
  }
  return pts;
}

export const CENTRELINE = buildCentreline();
export const TRACK_POINT_COUNT = CENTRELINE.length;
export const TRACK_LENGTH_PX = TRACK_POINT_COUNT * 8;
export const TRACK_LENGTH_KM = (TRACK_LENGTH_PX * METRES_PER_PIXEL) / 1000;
export const TRACK_LENGTH_M = Math.round(TRACK_LENGTH_KM * 1000);

// Cumulative distance, tangent angle and curvature at every centreline point.
// Angle first, in its own pass: curvature reads ANGLE[i+3], which does not
// exist yet while the angle pass is still running.
export const DIST = [];
export const ANGLE = [];
export const CURVE = [];
for (let i = 0; i < TRACK_POINT_COUNT; i++) {
  DIST.push(i * 8);
  const a = CENTRELINE[(i - 2 + TRACK_POINT_COUNT) % TRACK_POINT_COUNT];
  const b = CENTRELINE[(i + 2) % TRACK_POINT_COUNT];
  ANGLE.push(Math.atan2(b[1] - a[1], b[0] - a[0]));
}
for (let i = 0; i < TRACK_POINT_COUNT; i++) {
  const a1 = ANGLE[(i - 3 + TRACK_POINT_COUNT) % TRACK_POINT_COUNT];
  const a2 = ANGLE[(i + 3) % TRACK_POINT_COUNT];
  let turn = a2 - a1;
  while (turn > Math.PI) turn -= 2 * Math.PI;
  while (turn < -Math.PI) turn += 2 * Math.PI;
  CURVE.push(Math.abs(turn));
}

export function pointAt(distance) {
  const d = ((distance % TRACK_LENGTH_PX) + TRACK_LENGTH_PX) % TRACK_LENGTH_PX;
  const i = Math.floor(d / 8) % TRACK_POINT_COUNT;
  const f = (d - i * 8) / 8;
  const a = CENTRELINE[i], b = CENTRELINE[(i + 1) % TRACK_POINT_COUNT];
  return {
    x: a[0] + (b[0] - a[0]) * f,
    y: a[1] + (b[1] - a[1]) * f,
    angle: ANGLE[i],
    curve: CURVE[i],
    index: i,
  };
}

// Nearest centreline point to (x, y). The race is won and lost here: lap
// progress, checkpoints, off-track slowdown and the minimap all use it.
export function nearestOnTrack(x, y, hintIndex) {
  const span = 90;
  let best = -1, bestD2 = Infinity;
  const start = hintIndex == null ? 0 : hintIndex;
  const count = hintIndex == null ? TRACK_POINT_COUNT : span * 2 + 1;
  for (let k = 0; k < count; k++) {
    const i = hintIndex == null ? k : (start - span + k + TRACK_POINT_COUNT) % TRACK_POINT_COUNT;
    const p = CENTRELINE[i];
    const d2 = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  const p = CENTRELINE[best];
  const lateral = (x - p[0]) * Math.cos(ANGLE[best] + Math.PI / 2) + (y - p[1]) * Math.sin(ANGLE[best] + Math.PI / 2);
  return { index: best, distance: best * 8, lateral, offTrack: Math.abs(lateral) > TRACK_HALF_WIDTH, distPx: Math.sqrt(bestD2) };
}

// 8 checkpoints per lap, evenly spaced, so cutting a corner skips a gate and
// the lap never counts. The start/finish gate is checkpoint 0.
export const CHECKPOINT_DISTANCES = [];
for (let c = 0; c < CHECKPOINTS_PER_LAP; c++) {
  CHECKPOINT_DISTANCES.push((c / CHECKPOINTS_PER_LAP) * TRACK_LENGTH_PX);
}

// 3 boost pads: the container straight, the harbour exit, and the silo run.
export const BOOST_PADS = [
  { distance: TRACK_LENGTH_PX * 0.13, width: 150, label: 'BOOST 1' },
  { distance: TRACK_LENGTH_PX * 0.47, width: 150, label: 'BOOST 2' },
  { distance: TRACK_LENGTH_PX * 0.78, width: 150, label: 'BOOST 3' },
];

export function padAt(distance) {
  for (const pad of BOOST_PADS) {
    let d = ((distance - pad.distance) % TRACK_LENGTH_PX + TRACK_LENGTH_PX) % TRACK_LENGTH_PX;
    if (d < pad.width) return pad;
  }
  return null;
}

export function worldBounds() {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of CENTRELINE) {
    minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
  }
  return { minX: minX - 260, minY: minY - 260, maxX: maxX + 260, maxY: maxY + 260 };
}
