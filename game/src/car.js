// Car physics: one model for the player and every rival. Acceleration, braking,
// steering that bites harder at low speed, drift (hold Space while steering: the
// car slides, leaves skid marks, scrubs speed in but launches out), boost, and
// grass that punishes running wide. Cars are points with a heading and a drift angle.
import { clamp, wrapAngle } from './random.js';
import { TRACK_HALF_WIDTH } from './config.js';

/** Fresh car state on the grid, staggered behind the start line. */
export function makeCar(spec, x, y, angle, isPlayer, name) {
  return {
    spec, name, isPlayer,
    x, y, angle, speed: 0, driftAngle: 0, drifting: false,
    lap: 0, progress: 0, totalProgress: 0, sample: 0,
    offTrack: false, boost: 0, boostMeter: 100, shield: 0,
    finished: false, finishTime: 0, lastLapTime: 0, bestLap: 0,
    lapStart: 0, sectorStart: 0, sectorTimes: [], lastSector: 0,
    skidLeft: 0, skidRight: 0, spin: 0, mistake: 0,
  };
}

/**
 * Advance one car a step. `drive` is { throttle, brake, steer, drift, boost } in
 * [-1, 1] (steer) / booleans. Returns events: { skidding, hitPad } for effects.
 */
export function stepCar(car, drive, dt, track, nearest) {
  const s = car.spec;
  const events = { skidding: false, hitPad: false };
  if (car.spin > 0) {
    car.spin -= dt;
    car.angle += dt * 6;
    car.speed *= (1 - 2.4 * dt);
  } else {
    const onTrack = nearest.dist <= TRACK_HALF_WIDTH;
    car.offTrack = !onTrack;
    // Acceleration: throttle builds speed, grass caps it hard.
    const top = car.boost > 0 ? s.topSpeed * 1.45 : s.topSpeed;
    const cap = onTrack ? top : top * 0.42;
    if (drive.throttle > 0) car.speed += s.accel * drive.throttle * dt * (car.speed < 0 ? 2.2 : 1);
    if (drive.brake) car.speed -= 520 * dt;
    if (car.speed > cap) car.speed = Math.max(cap, car.speed - 900 * dt);
    if (car.speed < -140) car.speed = -140;
    if (!drive.throttle && !drive.brake) car.speed -= Math.sign(car.speed) * Math.min(Math.abs(car.speed), 140 * dt);
    // Steering: sharper at low speed, grip scales the bite.
    const spd = Math.abs(car.speed);
    const steerAuthority = clamp(spd / 220, 0, 1) * s.turn * s.grip;
    car.angle += drive.steer * steerAuthority * dt * (car.speed < 0 ? -1 : 1);
    car.angle = wrapAngle(car.angle);
    // Drift: hold drift while steering at speed. Slides the nose out, scrubs a
    // little speed mid-corner, then the car grips and fires out.
    const wantDrift = drive.drift && spd > 220 && drive.steer !== 0;
    if (wantDrift) {
      car.drifting = true;
      car.driftAngle = clamp(car.driftAngle + drive.steer * 2.6 * dt, -0.55, 0.55);
      car.speed -= 46 * dt;
      events.skidding = true;
    } else {
      car.drifting = false;
      car.driftAngle *= Math.max(0, 1 - 8 * dt);
    }
    // Boost: burns the meter fast, pads and pickups refill it.
    if (drive.boost && car.boostMeter > 0 && car.speed > 60) {
      car.boost = Math.max(car.boost, 0.9);
      car.boostMeter = Math.max(0, car.boostMeter - 55 * dt);
    }
    if (car.boost > 0) car.boost = Math.max(0, car.boost - dt);
    if (!drive.boost) car.boostMeter = Math.min(100, car.boostMeter + 7 * dt);
  }
  // Move along the heading plus the drift slide.
  const heading = car.angle + car.driftAngle;
  car.x += Math.cos(heading) * car.speed * dt;
  car.y += Math.sin(heading) * car.speed * dt;
  // Boost pads: crossing one fires a burst and refills the meter.
  for (const pad of track.pads) {
    const dx = car.x - pad.x;
    const dy = car.y - pad.y;
    if (dx * dx + dy * dy < 42 * 42 && car.boost <= 0.1) {
      car.boost = 1.1;
      car.boostMeter = Math.min(100, car.boostMeter + 35);
      events.hitPad = true;
    }
  }
  return events;
}

/** Speed in km/h for the HUD (world units tuned so 600 u/s reads ~216 km/h). */
export function speedKmh(car) {
  return Math.max(0, Math.round(Math.abs(car.speed) * 0.36));
}
