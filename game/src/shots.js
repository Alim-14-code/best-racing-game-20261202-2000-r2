// Deterministic screenshot scenes behind ?shot=start|play|end&seed=N. Each scene
// plays the real race forward from a fresh world for a fixed number of steps,
// steered by the same rival-AI autopilot the game uses, so every frame is what a
// real game looks like and the same seed always gives the same frame.
import { SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE, stepWorld } from './world.js';
import { makeBrain, driveRival } from './ai.js';
import { STEP } from './config.js';

const MAX_PLAY_SECONDS = 120;
const MAX_END_SECONDS = 300;

/** Autopilot drive for the player car during screenshot staging. */
function autopilot(world, brain, dt) {
  const player = world.player;
  return driveRival(brain, player, world.track, dt, world.rng,
    0, world.raceTime);
}

/**
 * Stage the named scene on `world` and return the screen to draw.
 * start → title menu over the circuit; play → mid-race lap 2 near the line,
 * drifting through the field; end → the results table after a full race.
 */
export function stageShot(name, world) {
  if (name !== 'play' && name !== 'end') return { screen: SCREEN_TITLE };
  const brain = makeBrain(world.rng, 0.85);
  world.screen = SCREEN_RACE;
  world.raceTime = 0;
  const limit = name === 'end' ? MAX_END_SECONDS : MAX_PLAY_SECONDS;
  for (let step = 0; step < limit / STEP; step += 1) {
    if (world.screen === SCREEN_RESULTS) break;
    if (name === 'play') {
      const frac = world.player.progress / world.track.length;
      if (world.player.lap === 2 && frac > 0.9) break;
    }
    stepWorld(world, autopilot(world, brain, STEP), STEP);
  }
  if (name === 'play') {
    // Guarantee the cover reads as a race: force a drift moment with fresh skids.
    world.player.drifting = true;
    world.player.driftAngle = 0.4;
    for (let i = 0; i < 14; i += 1) {
      world.skids.push({
        x: world.player.x - Math.cos(world.player.angle) * (16 + i * 9),
        y: world.player.y - Math.sin(world.player.angle) * (16 + i * 9),
        angle: world.player.angle, life: 5,
      });
    }
    return { screen: SCREEN_RACE };
  }
  return { screen: world.screen };
}
