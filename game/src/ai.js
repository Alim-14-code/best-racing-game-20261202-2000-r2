// Rival AI: each rival chases a look-ahead point on the centreline with its own
// lateral offset and skill, brakes for corners by reading curvature ahead, makes
// mistakes (wobbles, wide lines, occasional spins), and rubber-bands to the player
// so the field stays close for the whole race instead of spreading out.
import { clamp, angleDiff, makeRng } from './random.js';
import { indexAtDistance, sampleDistance } from './track.js';

/** Per-rival brain: skill 0..1, aggression, and a mistake timer. */
export function makeBrain(rng, skill) {
  return {
    skill,
    aggression: 0.5 + rng() * 0.5,
    lateral: (rng() - 0.5) * 56,
    lookAhead: 150 + skill * 120,
    mistakeTimer: 4 + rng() * 8,
    wobble: 0,
    targetSpeed: 0,
  };
}

/**
 * Steer one rival for a step. Returns a drive object like the player's input.
 * `playerGap` is the rival's totalProgress minus the player's (negative = behind).
 */
export function driveRival(brain, car, track, dt, rng, playerGap, raceTime) {
  // Rubber-band: behind the player the rival finds extra pace, ahead it eases off.
  const band = clamp(-playerGap / 900, -0.16, 0.22);
  // Corner speed: read the curvature ahead and brake early for tight bends.
  let worst = 0;
  for (let d = 40; d < 420; d += 40) {
    const idx = indexAtDistance(track, sampleDistance(track, car.sample) + d);
    worst = Math.max(worst, track.curve[idx]);
  }
  const cornerCap = clamp(640 - worst * 2600, 210, 640);
  const skillCap = car.spec.topSpeed * (0.82 + brain.skill * 0.16);
  brain.targetSpeed = Math.min(cornerCap, skillCap) * (1 + band);
  // Mistakes: every few seconds a rival wobbles wide or, rarely, spins.
  brain.mistakeTimer -= dt;
  if (brain.mistakeTimer <= 0) {
    brain.mistakeTimer = 5 + rng() * 9;
    brain.wobble = (rng() - 0.5) * 1.6;
    if (rng() < 0.12 * (1.1 - brain.skill)) car.spin = 0.7;
  }
  brain.wobble *= Math.max(0, 1 - 1.4 * dt);
  // Aim at a point ahead on the line, offset to this rival's racing line.
  const ahead = indexAtDistance(track, sampleDistance(track, car.sample) + brain.lookAhead);
  const tx = track.centre[ahead][0];
  const ty = track.centre[ahead][1];
  const nx = Math.cos(track.angle[ahead] + Math.PI / 2);
  const ny = Math.sin(track.angle[ahead] + Math.PI / 2);
  const aimX = tx + nx * brain.lateral + brain.wobble * 60;
  const aimY = ty + ny * brain.lateral;
  const want = Math.atan2(aimY - car.y, aimX - car.x);
  const diff = angleDiff(want, car.angle);
  const steer = clamp(diff * 2.4, -1, 1);
  const throttle = car.speed < brain.targetSpeed ? 1 : 0;
  const brake = car.speed > brain.targetSpeed + 60;
  // Rivals drift the hairpins too, when they are quick enough.
  const drift = worst > 0.16 && brain.skill > 0.55 && car.speed > 300 && Math.abs(steer) > 0.4;
  return { throttle, brake, steer, drift, boost: false };
}
