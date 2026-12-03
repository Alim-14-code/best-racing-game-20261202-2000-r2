// Race world: grid, laps, sectors, positions, pickups, collisions, particles and
// skid marks. One world owns the track, the six cars and everything that happens
// between lights-out and the chequered flag.
import { CARS, PLAYER_COLORS, RIVAL_NAMES, SECTORS, TOTAL_LAPS, TRACK_HALF_WIDTH } from './config.js';
import { buildTrack, indexAtDistance, nearestSample, sampleDistance } from './track.js';
import { makeBrain, driveRival } from './ai.js';
import { makeCar, stepCar } from './car.js';
import { makeRng, clamp } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_RESULTS = 'results';

/** Fresh race world for a track + car choice. */
export function makeWorld(trackDef, carDef, seed) {
  const rng = makeRng(seed);
  const track = buildTrack(trackDef, seed);
  const cars = [];
  const grid = [0, 1, 2, 3, 4, 5];
  // Player starts P4 — midfield, so the first lap is a fight, not a parade.
  const order = [1, 3, 0, 5, 2, 4];
  let rivalIdx = 0;
  for (let slot = 0; slot < 6; slot += 1) {
    const isPlayer = order[slot] === 0;
    const spec = isPlayer ? carDef : CARS[(seed + slot) % CARS.length];
    const row = Math.floor(slot / 2);
    const side = slot % 2 === 0 ? -1 : 1;
    const back = -46 - row * 64;
    const idx = indexAtDistance(track, back);
    const cx = track.centre[idx][0];
    const cy = track.centre[idx][1];
    const nx = Math.cos(track.angle[idx] + Math.PI / 2) * 26 * side;
    const ny = Math.sin(track.angle[idx] + Math.PI / 2) * 26 * side;
    const car = makeCar(spec, cx + nx, cy + ny, track.angle[idx], isPlayer,
      isPlayer ? 'YOU' : RIVAL_NAMES[rivalIdx % RIVAL_NAMES.length]);
    if (!isPlayer) rivalIdx += 1;
    car.color = isPlayer ? carDef.color : PLAYER_COLORS[slot];
    car.sample = idx;
    cars.push(car);
  }
  const brains = cars.map((c, i) => (c.isPlayer ? null : makeBrain(rng, 0.45 + (i % 5) * 0.13)));
  return {
    track, cars, brains, rng,
    screen: SCREEN_TITLE, raceTime: 0, countdown: 3.6,
    particles: [], skids: [], messages: [],
    pickups: track.pickups.map((p) => ({ ...p })),
    player: cars.find((c) => c.isPlayer),
    results: null, winner: null, raceOver: false,
    sectorMarks: [0.33, 0.66, 1.0],
  };
}

/** Put every car back on the grid and clear the race clock. */
export function resetRace(world) {
  const fresh = makeWorld(world.track.def, world.player.spec, 1);
  world.cars = fresh.cars;
  world.brains = fresh.brains;
  world.player = fresh.player;
  world.raceTime = 0;
  world.countdown = 3.6;
  world.particles = [];
  world.skids = [];
  world.messages = [];
  world.pickups = fresh.pickups;
  world.results = null;
  world.winner = null;
  world.raceOver = false;
  world.screen = SCREEN_COUNTDOWN;
}

/** Live position of every car, 1..6: finished cars by finish order, the rest by progress. */
export function positions(world) {
  return [...world.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
}

export function playerPosition(world) {
  return positions(world).indexOf(world.player) + 1;
}

function addParticles(world, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = world.rng() * Math.PI * 2;
    const v = speed * (0.4 + world.rng() * 0.8);
    world.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.5 + world.rng() * 0.5, max: 1, color, size: 2 + world.rng() * 4,
    });
  }
}

function lapCrossed(world, car) {
  // The first crossing is the race start (grid sits behind the line), not a
  // completed lap: it opens lap 1 and records no time.
  const isStart = car.lap === 0;
  car.lap += 1;
  if (isStart) {
    car.lapStart = world.raceTime;
    car.sectorStart = world.raceTime;
    return;
  }
  const lapTime = world.raceTime - car.lapStart;
  car.lastLapTime = lapTime;
  if (lapTime > 0 && (car.bestLap === 0 || lapTime < car.bestLap)) car.bestLap = lapTime;
  car.lapStart = world.raceTime;
  car.sectorStart = world.raceTime;
  if (car.isPlayer) {
    world.messages.push({ text: car.lap > TOTAL_LAPS ? 'FINAL LAP' : `LAP ${car.lap}`, t: 0 });
  }
  if (car.lap > TOTAL_LAPS && !car.finished) {
    car.finished = true;
    car.finishTime = world.raceTime;
    if (!world.winner) world.winner = car;
    if (car.isPlayer) addParticles(world, car.x, car.y, '#ffd60a', 40, 260);
  }
}

/** Advance the race one step. `drive` is the player's input; AI drives itself. */
export function stepWorld(world, drive, dt) {
  if (world.screen !== SCREEN_RACE) return;
  world.raceTime += dt;
  const player = world.player;
  for (let i = 0; i < world.cars.length; i += 1) {
    const car = world.cars[i];
    if (car.finished) {
      // Finished cars cruise to the line at parade speed.
      const d = { throttle: 0.4, brake: false, steer: 0, drift: false, boost: false };
      stepCar(car, d, dt, world.track, nearestSample(world.track, car.x, car.y, car.sample));
      continue;
    }
    const near = nearestSample(world.track, car.x, car.y, car.sample);
    car.sample = near.index;
    const input = car.isPlayer
      ? drive
      : driveRival(world.brains[i], car, world.track, dt, world.rng,
        car.totalProgress - player.totalProgress, world.raceTime);
    const events = stepCar(car, input, dt, world.track, near);
    if (events.skidding) {
      const bx = car.x - Math.cos(car.angle) * 16;
      const by = car.y - Math.sin(car.angle) * 16;
      world.skids.push({ x: bx, y: by, angle: car.angle, life: 5 });
      if (world.skids.length > 900) world.skids.splice(0, world.skids.length - 900);
      if (world.rng() < 0.25) addParticles(world, bx, by, '#cfd6e4', 1, 40);
    }
    if (events.hitPad && car.isPlayer) {
      world.messages.push({ text: 'BOOST PAD!', t: 0 });
      addParticles(world, car.x, car.y, '#30d5ff', 14, 200);
    }
    // Lap + sector timing from centreline progress.
    const dist = sampleDistance(world.track, car.sample);
    const prev = car.progress;
    car.progress = dist;
    if (prev > world.track.length * 0.85 && dist < world.track.length * 0.15) {
      lapCrossed(world, car);
    }
    car.totalProgress = (car.lap - 1) * world.track.length + dist + (car.lap === 0 ? 0 : 0);
    if (car.lap === 0) car.totalProgress = dist - world.track.length;
    // Sectors: crossing a sector mark records a split for the player.
    const frac = dist / world.track.length;
    for (let s = 0; s < SECTORS - 1; s += 1) {
      const mark = world.sectorMarks[s];
      if (prev / world.track.length < mark && frac >= mark && car.sectorTimes.length === s) {
        const t = world.raceTime - car.sectorStart;
        car.sectorTimes.push(t);
        car.sectorStart = world.raceTime;
        if (car.isPlayer) car.lastSector = t;
      }
    }
  }
  // Car-to-car bumps: soft push-apart, no pile-ups.
  for (let i = 0; i < world.cars.length; i += 1) {
    for (let j = i + 1; j < world.cars.length; j += 1) {
      const a = world.cars[i];
      const b = world.cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 34 * 34 && d2 > 0.01) {
        const d = Math.sqrt(d2);
        const push = (34 - d) * 0.5;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        if ((a.isPlayer || b.isPlayer) && Math.abs(a.speed - b.speed) > 120) {
          world.messages.push({ text: 'CONTACT!', t: 0 });
        }
      }
    }
  }
  // Pickups: drive through an orb to grab boost or a shield.
  for (const p of world.pickups) {
    if (p.taken) {
      p.respawn -= dt;
      if (p.respawn <= 0) p.taken = false;
      continue;
    }
    const dx = player.x - p.x;
    const dy = player.y - p.y;
    if (dx * dx + dy * dy < 36 * 36) {
      p.taken = true;
      p.respawn = 14;
      if (p.kind === 'boost') {
        player.boost = 1.4;
        player.boostMeter = 100;
        world.messages.push({ text: 'NITRO!', t: 0 });
        addParticles(world, player.x, player.y, '#ff9f0a', 18, 240);
      } else {
        player.shield = 8;
        world.messages.push({ text: 'SHIELD UP', t: 0 });
        addParticles(world, player.x, player.y, '#64d2ff', 18, 200);
      }
    }
  }
  if (player.shield > 0) player.shield -= dt;
  // Particles and message timers.
  for (const pt of world.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vx *= (1 - 2 * dt); pt.vy *= (1 - 2 * dt);
    pt.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const s of world.skids) s.life -= dt;
  world.skids = world.skids.filter((s) => s.life > 0);
  for (const m of world.messages) m.t += dt;
  world.messages = world.messages.filter((m) => m.t < 1.6);
  // Race over when the player finishes and the field settles, or all finish.
  if (player.finished && world.cars.every((c) => c.finished || world.raceTime - c.finishTime > 25)) {
    finishRace(world);
  } else if (world.cars.every((c) => c.finished)) {
    finishRace(world);
  }
}

function finishRace(world) {
  if (world.results) return;
  world.messages = [];
  const order = positions(world);
  world.results = order.map((c, i) => ({
    pos: i + 1, name: c.name, color: c.color, isPlayer: c.isPlayer,
    time: c.finished ? c.finishTime : 0, bestLap: c.bestLap,
  }));
  world.screen = SCREEN_RESULTS;
}

/** Format seconds as M:SS.mmm for the results and HUD. */
export function fmtTime(t) {
  if (!t || t <= 0) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const ms = Math.floor((t - Math.floor(t)) * 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}
