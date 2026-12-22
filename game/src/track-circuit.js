// Sambal Circuit GP — circuit geometry.
// The track is a closed Catmull-Rom spline through hand-placed control
// points: a wide start straight along the south edge, a fast eastern
// sweeper, a terraced northern hairpin, and a twisty coffee-grove west
// side. Everything else (physics, AI, laps, minimap) reads progress
// along this one sampled centreline, so there is a single source of truth.

export const WORLD = { w: 2700, h: 2050 };
export const ROAD_HALF = 96;          // half the asphalt width, world px
export const KERB_HALF = 112;         // asphalt + batik kerb band

const CONTROL_POINTS = [
  [900, 1560], [1350, 1545], [1780, 1460], [2080, 1260], [2190, 980],
  [2050, 720], [1720, 640], [1500, 470], [1180, 390], [850, 430],
  [620, 620], [600, 900], [760, 1130], [560, 1330], [520, 1520],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the spline densely, then build the arc-length table every other
// system uses. s = 0 is the start/finish line on the southern straight.
export function buildCircuit() {
  const pts = [];
  const n = CONTROL_POINTS.length;
  const perSegment = 90;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i + n - 1) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) {
      pts.push(catmullRom(p0, p1, p2, p3, j / perSegment));
    }
  }
  const samples = [];
  let length = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[(i + 1) % pts.length];
    const seg = Math.hypot(nx - x, ny - y);
    samples.push({ x, y, s: length, seg, angle: Math.atan2(ny - y, nx - x) });
    length += seg;
  }
  return { samples, length };
}

export const CIRCUIT = buildCircuit();
export const TRACK_LENGTH = CIRCUIT.length;

// Point + heading at arc distance s (wraps), with a lateral offset where
// positive means left of the racing direction.
export function pointAt(s, lateral = 0) {
  const L = TRACK_LENGTH;
  const wrapped = ((s % L) + L) % L;
  const samples = CIRCUIT.samples;
  let lo = 0, hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].s <= wrapped) lo = mid; else hi = mid - 1;
  }
  const a = samples[lo];
  const b = samples[(lo + 1) % samples.length];
  const t = a.seg > 0 ? (wrapped - a.s) / a.seg : 0;
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  const angle = a.angle;
  return {
    x: x + Math.cos(angle - Math.PI / 2) * lateral,
    y: y + Math.sin(angle - Math.PI / 2) * lateral,
    angle,
    index: lo,
  };
}

// Nearest centreline sample to a world point. Searches a window around the
// kart's last known index (karts move continuously), falling back to a
// coarse full scan when the window looks wrong (respawn, staging).
export function nearestOnTrack(x, y, hintIndex = -1) {
  const samples = CIRCUIT.samples;
  const n = samples.length;
  let best = -1, bestD2 = Infinity;
  const scan = (from, to) => {
    for (let i = from; i <= to; i++) {
      const p = samples[((i % n) + n) % n];
      const d2 = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d2 < bestD2) { bestD2 = d2; best = ((i % n) + n) % n; }
    }
  };
  if (hintIndex >= 0) scan(hintIndex - 70, hintIndex + 70);
  if (best < 0 || bestD2 > 320 * 320) {
    best = -1; bestD2 = Infinity;
    for (let i = 0; i < n; i += 4) {
      const p = samples[i];
      const d2 = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d2 < bestD2) { bestD2 = d2; best = i; }
    }
    scan(best - 6, best + 6);
  }
  const p = samples[best];
  const dx = x - p.x, dy = y - p.y;
  const lateral = dx * Math.cos(p.angle - Math.PI / 2) +
                  dy * Math.sin(p.angle - Math.PI / 2);
  return { s: p.s, index: best, dist: Math.sqrt(bestD2), lateral, angle: p.angle };
}

// The coffee-grove shortcut: a dirt chord cutting the northern hairpin.
// Riding it maps progress between its two endpoints, so it is a legal,
// faster line — but narrow, bumpy and lined with coffee bushes.
export const SHORTCUT = (() => {
  const a = pointAt(TRACK_LENGTH * 0.40, 0);
  const b = pointAt(TRACK_LENGTH * 0.60, 0);
  const mid = {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2 + 195,
  };
  return {
    sA: TRACK_LENGTH * 0.40,
    sB: TRACK_LENGTH * 0.60,
    points: [{ x: a.x, y: a.y }, mid, { x: b.x, y: b.y }],
    halfWidth: 52,
  };
})();

function distanceToSegment(px, py, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y;
  const len2 = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / len2));
  const cx = a.x + vx * t, cy = a.y + vy * t;
  return { dist: Math.hypot(px - cx, py - cy), t };
}

// If (x,y) is on the shortcut dirt, report the track progress it stands
// for; otherwise null. The chord is shorter than the hairpin it skips.
export function shortcutProgress(x, y) {
  const [a, m, b] = SHORTCUT.points;
  const first = distanceToSegment(x, y, a, m);
  const second = distanceToSegment(x, y, m, b);
  let t;
  if (first.dist <= second.dist) {
    if (first.dist > SHORTCUT.halfWidth) return null;
    t = first.t * 0.5;
  } else {
    if (second.dist > SHORTCUT.halfWidth) return null;
    t = 0.5 + second.t * 0.5;
  }
  return SHORTCUT.sA + (SHORTCUT.sB - SHORTCUT.sA) * t;
}

// Starting grid: two-wide staggered slots behind the finish line, pole
// position closest to the line on the racing side.
export function gridSlot(slot) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -42 : 42;
  const s = -70 - row * 86 - (slot % 2) * 26;
  const p = pointAt(s, side);
  return { x: p.x, y: p.y, angle: p.angle, s };
}

// Item crate rows and boost pads, placed by lap fraction so they sit on
// straights and corner exits where a driver can actually aim for them.
export function crateRows() {
  const rows = [];
  const fractions = [0.035, 0.21, 0.38, 0.63, 0.82];
  for (const f of fractions) {
    for (const lateral of [-52, 0, 52]) {
      const p = pointAt(TRACK_LENGTH * f, lateral);
      rows.push({ x: p.x, y: p.y, s: TRACK_LENGTH * f, taken: 0, bob: Math.random() * 6 });
    }
  }
  return rows;
}

export function boostPads() {
  const pads = [];
  const spots = [
    [0.13, -30], [0.30, 34], [0.52, -36], [0.71, 30], [0.90, -28], [0.965, 0],
  ];
  for (const [f, lateral] of spots) {
    const p = pointAt(TRACK_LENGTH * f, lateral);
    pads.push({ x: p.x, y: p.y, angle: p.angle, s: TRACK_LENGTH * f });
  }
  return pads;
}

// Deterministic scenery scatter (mulberry32) so the world looks the same
// on every load and in every screenshot.
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function angleDifference(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
