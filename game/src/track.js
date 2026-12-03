// Track geometry: a closed Catmull-Rom loop sampled into a dense centreline, with
// curvature per sample (for AI braking and kerb placement), boost pads on the
// straights, pickup orbs, and deterministic scenery (trees, tyre stacks, grandstands).
import { BOOST_PAD_COUNT, PICKUP_COUNT, TRACK_HALF_WIDTH } from './config.js';
import { makeRng, rngInt } from './random.js';

const SAMPLES = 720;

/** One Catmull-Rom segment point. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build a sampled circuit from a track definition. */
export function buildTrack(def, seed) {
  const pts = def.points;
  const n = pts.length;
  const centre = [];
  const per = Math.floor(SAMPLES / n);
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let j = 0; j < per; j += 1) centre.push(catmullRom(p0, p1, p2, p3, j / per));
  }
  // Cumulative length and tangent / curvature per sample.
  const cum = [0];
  for (let i = 1; i <= centre.length; i += 1) {
    const a = centre[i - 1];
    const b = centre[i % centre.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[centre.length];
  const angle = centre.map((_, i) => {
    const a = centre[(i - 1 + centre.length) % centre.length];
    const b = centre[(i + 1) % centre.length];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  });
  const curve = centre.map((_, i) => {
    const a = angle[(i - 3 + centre.length) % centre.length];
    const b = angle[(i + 3) % centre.length];
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d);
  });
  // Boost pads: sit on the straightest stretches, evenly spread.
  const straights = centre.map((_, i) => i).sort((a, b) => curve[a] - curve[b]);
  const pads = [];
  for (let k = 0; k < BOOST_PAD_COUNT; k += 1) {
    const idx = straights[Math.floor(((k + 0.5) / BOOST_PAD_COUNT) * straights.length * 0.9)];
    pads.push({ index: idx, x: centre[idx][0], y: centre[idx][1], angle: angle[idx], used: 0 });
  }
  // Pickup orbs: spread around the lap, slightly off the racing line.
  const pickups = [];
  for (let k = 0; k < PICKUP_COUNT; k += 1) {
    const idx = Math.floor(((k + 0.5) / PICKUP_COUNT) * centre.length);
    const side = k % 2 === 0 ? 1 : -1;
    const nx = Math.cos(angle[idx] + Math.PI / 2) * 22 * side;
    const ny = Math.sin(angle[idx] + Math.PI / 2) * 22 * side;
    pickups.push({ index: idx, x: centre[idx][0] + nx, y: centre[idx][1] + ny, kind: k % 3 === 2 ? 'shield' : 'boost', taken: false, respawn: 0 });
  }
  // Scenery, seeded so every track looks the same every run.
  const rng = makeRng(seed * 7919 + 13);
  const trees = [];
  const tyres = [];
  const stands = [];
  for (let i = 0; i < centre.length; i += 7) {
    const r = rng();
    const off = (rng() < 0.5 ? -1 : 1) * (TRACK_HALF_WIDTH + 46 + rng() * 260);
    const nx = Math.cos(angle[i] + Math.PI / 2) * off;
    const ny = Math.sin(angle[i] + Math.PI / 2) * off;
    if (r < 0.55) trees.push({ x: centre[i][0] + nx, y: centre[i][1] + ny, s: 14 + rng() * 16 });
    else if (r < 0.72) tyres.push({ x: centre[i][0] + nx * 0.55, y: centre[i][1] + ny * 0.55, s: 10 + rng() * 6 });
  }
  // Grandstands hug the start/finish straight and the longest straight.
  for (const base of [0, Math.floor(centre.length * 0.52)]) {
    for (let k = -2; k <= 2; k += 1) {
      const i = (base + k * 14 + centre.length) % centre.length;
      const off = TRACK_HALF_WIDTH + 95;
      const nx = Math.cos(angle[i] + Math.PI / 2) * off;
      const ny = Math.sin(angle[i] + Math.PI / 2) * off;
      stands.push({ x: centre[i][0] + nx, y: centre[i][1] + ny, angle: angle[i], w: 150, h: 46 });
    }
  }
  // Bounds for the camera and the minimap.
  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
  for (const p of centre) {
    minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
  }
  return {
    def, centre, cum, length, angle, curve, pads, pickups, trees, tyres, stands,
    bounds: { minX: minX - 260, maxX: maxX + 260, minY: minY - 260, maxY: maxY + 260 },
  };
}

/** Nearest centreline sample to (x, y); starts the search near a hint index. */
export function nearestSample(track, x, y, hint) {
  let best = hint;
  let bestD = Infinity;
  // Coarse sweep every 8th sample, then refine around the winner.
  for (let i = 0; i < track.centre.length; i += 8) {
    const dx = track.centre[i][0] - x;
    const dy = track.centre[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  for (let k = -10; k <= 10; k += 1) {
    const i = (best + k + track.centre.length) % track.centre.length;
    const dx = track.centre[i][0] - x;
    const dy = track.centre[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

/** Distance along the lap (0..length) for a sample index. */
export function sampleDistance(track, index) {
  return track.cum[index % track.centre.length];
}

/** Sample index from a distance along the lap. */
export function indexAtDistance(track, dist) {
  const d = ((dist % track.length) + track.length) % track.length;
  let lo = 0;
  let hi = track.cum.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (track.cum[mid] <= d) lo = mid + 1; else hi = mid;
  }
  return Math.max(0, lo - 1);
}
