// Velocity Grand Prix — entry point: game loop, screens (title / countdown /
// race / pause / results), menu picking with mouse and keyboard, and the
// deterministic ?shot= scenes used for screenshots.
import { CARS, TRACKS, VIEW_W, VIEW_H, STEP, TOTAL_LAPS } from './config.js';
import { makeWorld, resetRace, stepWorld, positions, fmtTime, playerPosition,
  SCREEN_TITLE, SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_PAUSED, SCREEN_RESULTS } from './world.js';
import { drawWorld, drawHud, drawCar } from './render.js';
import { makeInput, attachInput, playerDrive, consume } from './input.js';
import { makeAudio, startAudio, updateEngineSound, beepCountdown, chimePickup,
  thudCollision, whooshBoost, toggleMute } from './audio.js';
import { stageShot } from './shots.js';
import { speedKmh } from './car.js';
import { clamp } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const input = makeInput();
attachInput(input, canvas);
const audio = makeAudio();

let trackIndex = 1; // Solar Speedway by default: the fastest-looking circuit.
let carIndex = 0;
let world = makeWorld(TRACKS[trackIndex], CARS[carIndex], seed);
let screen = SCREEN_TITLE;
let last = performance.now();
let acc = 0;
let countdownShown = -1;
let prevBoost = 0;
let prevMessages = 0;

// Menu hit zones, rebuilt every title frame for mouse clicks.
let trackZones = [];
let carZones = [];
let startZone = null;
let againZone = null;
let titleZone = null;

/** Start a race from the title screen. */
function startRace() {
  world = makeWorld(TRACKS[trackIndex], CARS[carIndex], seed + Date.now() % 1000);
  screen = SCREEN_COUNTDOWN;
  world.screen = SCREEN_COUNTDOWN;
  world.countdown = 3.6;
  countdownShown = -1;
  startAudio(audio);
}

/** One fixed step of the active screen. */
function step(dt) {
  if (consume(input, 'mute')) toggleMute(audio);
  if (screen === SCREEN_TITLE) {
    if (consume(input, 'confirm')) { startRace(); return; }
    if (input.keys.has('arrowleft')) { input.keys.delete('arrowleft'); trackIndex = (trackIndex + TRACKS.length - 1) % TRACKS.length; world = makeWorld(TRACKS[trackIndex], CARS[carIndex], seed); }
    if (input.keys.has('arrowright')) { input.keys.delete('arrowright'); trackIndex = (trackIndex + 1) % TRACKS.length; world = makeWorld(TRACKS[trackIndex], CARS[carIndex], seed); }
    if (input.keys.has('arrowup')) { input.keys.delete('arrowup'); carIndex = (carIndex + CARS.length - 1) % CARS.length; world = makeWorld(TRACKS[trackIndex], CARS[carIndex], seed); }
    if (input.keys.has('arrowdown')) { input.keys.delete('arrowdown'); carIndex = (carIndex + 1) % CARS.length; world = makeWorld(TRACKS[trackIndex], CARS[carIndex], seed); }
    if (consume(input, 'clicked')) handleTitleClick();
    return;
  }
  if (screen === SCREEN_COUNTDOWN) {
    world.countdown -= dt;
    const n = Math.ceil(world.countdown);
    if (n !== countdownShown && n >= 0) {
      countdownShown = n;
      beepCountdown(audio, n === 0);
    }
    if (world.countdown <= 0) {
      screen = SCREEN_RACE;
      world.screen = SCREEN_RACE;
      world.raceTime = 0;
      for (const c of world.cars) { c.lapStart = 0; c.sectorStart = 0; }
    }
    return;
  }
  if (screen === SCREEN_RACE) {
    if (consume(input, 'pause')) { screen = SCREEN_PAUSED; world.screen = SCREEN_PAUSED; return; }
    const drive = playerDrive(input);
    if (drive.boost && world.player.boostMeter > 0 && prevBoost <= 0) whooshBoost(audio);
    prevBoost = world.player.boostMeter;
    const before = world.messages.length;
    stepWorld(world, drive, dt);
    if (world.messages.length > before) {
      const latest = world.messages[world.messages.length - 1];
      if (latest && latest.text === 'NITRO!') chimePickup(audio);
      if (latest && latest.text === 'CONTACT!') thudCollision(audio);
    }
    updateEngineSound(audio, world.player.speed, world.player.drifting, true);
    if (world.screen === SCREEN_RESULTS) screen = SCREEN_RESULTS;
    return;
  }
  if (screen === SCREEN_PAUSED) {
    if (consume(input, 'pause') || consume(input, 'confirm')) { screen = SCREEN_RACE; world.screen = SCREEN_RACE; }
    updateEngineSound(audio, 0, false, false);
    return;
  }
  if (screen === SCREEN_RESULTS) {
    if (consume(input, 'confirm')) { resetRace(world); screen = SCREEN_COUNTDOWN; world.countdown = 3.6; countdownShown = -1; }
    if (consume(input, 'clicked')) handleResultsClick();
    if (input.keys.has('t')) { input.keys.delete('t'); screen = SCREEN_TITLE; world.screen = SCREEN_TITLE; }
  }
}

function inZone(x, y, z) {
  return z && x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;
}

function handleTitleClick() {
  const { mouseX: x, mouseY: y } = input;
  trackZones.forEach((z, i) => { if (inZone(x, y, z)) { trackIndex = i; world = makeWorld(TRACKS[trackIndex], CARS[carIndex], seed); } });
  carZones.forEach((z, i) => { if (inZone(x, y, z)) { carIndex = i; world = makeWorld(TRACKS[trackIndex], CARS[carIndex], seed); } });
  if (inZone(x, y, startZone)) startRace();
}

function handleResultsClick() {
  const { mouseX: x, mouseY: y } = input;
  if (inZone(x, y, againZone)) { resetRace(world); screen = SCREEN_COUNTDOWN; world.countdown = 3.6; countdownShown = -1; }
  if (inZone(x, y, titleZone)) { screen = SCREEN_TITLE; world.screen = SCREEN_TITLE; }
}

/** Draw the current screen. */
function draw(time) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (screen === SCREEN_TITLE) {
    drawWorld(ctx, world, SCREEN_TITLE, time);
    drawTitle(ctx);
    return;
  }
  drawWorld(ctx, world, screen, time);
  if (screen === SCREEN_COUNTDOWN) {
    drawHud(ctx, world, time);
    drawCountdown(ctx);
    return;
  }
  if (screen === SCREEN_RACE) {
    drawHud(ctx, world, time);
    return;
  }
  if (screen === SCREEN_PAUSED) {
    drawHud(ctx, world, time);
    dim(ctx);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#c8cfdb';
    ctx.fillText('P / Esc to resume  •  arrows/WASD drive  •  Space drift  •  Shift boost', VIEW_W / 2, VIEW_H / 2 + 34);
    return;
  }
  if (screen === SCREEN_RESULTS) {
    drawHud(ctx, world, time);
    drawResults(ctx);
  }
}

function dim(ctx) {
  ctx.fillStyle = 'rgba(4,6,12,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawCountdown(ctx) {
  const n = Math.ceil(world.countdown);
  const label = n > 0 ? String(n) : 'GO!';
  ctx.textAlign = 'center';
  ctx.fillStyle = n === 0 ? '#30d158' : '#ffd60a';
  ctx.font = 'bold 120px sans-serif';
  ctx.fillText(label, VIEW_W / 2, VIEW_H / 2 - 40);
  // Start lights.
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(VIEW_W / 2 - 60 + i * 60, VIEW_H / 2 + 40, 22, 0, Math.PI * 2);
    ctx.fillStyle = world.countdown < 3.6 - i * 0.9 ? '#ff3b30' : '#3a3f4a';
    if (n === 0) ctx.fillStyle = '#30d158';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = '#e8ecf4';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`${world.track.def.name}  •  ${TOTAL_LAPS} LAPS  •  6 CARS`, VIEW_W / 2, VIEW_H / 2 + 110);
}

function drawTitle(ctx) {
  dim(ctx);
  ctx.textAlign = 'center';
  // Title.
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 74px sans-serif';
  ctx.fillText('VELOCITY', VIEW_W / 2, 108);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('GRAND PRIX', VIEW_W / 2, 158);
  ctx.fillStyle = '#9aa3b2';
  ctx.font = '19px sans-serif';
  ctx.fillText('Three circuits. Three cars. Six racers. One chequered flag.', VIEW_W / 2, 192);
  // Track cards.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('PICK A TRACK  (← → or click)', 90, 238);
  trackZones = TRACKS.map((t, i) => {
    const x = 90 + i * 380;
    const y = 252;
    const w = 350;
    const h = 118;
    const sel = i === trackIndex;
    ctx.fillStyle = sel ? 'rgba(255,214,10,0.16)' : 'rgba(8,12,22,0.72)';
    ctx.strokeStyle = sel ? '#ffd60a' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = sel ? 3 : 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = sel ? '#ffd60a' : '#fff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(t.name, x + 18, y + 36);
    ctx.fillStyle = '#9aa3b2';
    ctx.font = '16px sans-serif';
    ctx.fillText(`${t.tag}  •  ${t.laps} LAPS`, x + 18, y + 64);
    ctx.fillText(t.blurb, x + 18, y + 92);
    return { x, y, w, h };
  });
  // Car cards.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('PICK A CAR  (↑ ↓ or click)', 90, 420);
  carZones = CARS.map((c, i) => {
    const x = 90 + i * 380;
    const y = 434;
    const w = 350;
    const h = 118;
    const sel = i === carIndex;
    ctx.fillStyle = sel ? 'rgba(255,214,10,0.16)' : 'rgba(8,12,22,0.72)';
    ctx.strokeStyle = sel ? '#ffd60a' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = sel ? 3 : 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.stroke();
    // Mini car swatch.
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.roundRect(x + 18, y + 22, 64, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#101623';
    ctx.beginPath();
    ctx.roundRect(x + 36, y + 28, 26, 18, 4);
    ctx.fill();
    ctx.fillStyle = sel ? '#ffd60a' : '#fff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(c.name, x + 98, y + 36);
    ctx.fillStyle = '#9aa3b2';
    ctx.font = '16px sans-serif';
    ctx.fillText(`${c.tag}  •  TOP ${Math.round(c.topSpeed * 0.36)} km/h`, x + 98, y + 64);
    ctx.fillText(c.blurb, x + 18, y + 92);
    return { x, y, w, h };
  });
  // Start button.
  startZone = { x: VIEW_W / 2 - 190, y: 592, w: 380, h: 66 };
  ctx.fillStyle = '#ffd60a';
  ctx.beginPath();
  ctx.roundRect(startZone.x, startZone.y, startZone.w, startZone.h, 14);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('START RACE  ▶', VIEW_W / 2, 636);
  ctx.fillStyle = '#c8cfdb';
  ctx.font = '17px sans-serif';
  ctx.fillText('WASD / arrows to drive  •  Space to drift  •  Shift to boost  •  P to pause  •  M to mute', VIEW_W / 2, 700);
  ctx.fillText('Boost pads glow cyan  •  Grab N for nitro, S for a shield  •  Brake early, win late', VIEW_W / 2, 728);
}

function drawResults(ctx) {
  dim(ctx);
  const order = world.results || positions(world).map((c, i) => ({
    pos: i + 1, name: c.name, color: c.color, isPlayer: c.isPlayer,
    time: c.finishTime, bestLap: c.bestLap,
  }));
  const me = order.find((r) => r.isPlayer);
  ctx.textAlign = 'center';
  ctx.fillStyle = me && me.pos === 1 ? '#ffd60a' : '#fff';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText(me && me.pos === 1 ? 'YOU WIN!' : `P${me ? me.pos : '?'} — RACE OVER`, VIEW_W / 2, 110);
  ctx.fillStyle = '#c8cfdb';
  ctx.font = '20px sans-serif';
  ctx.fillText(`${world.track.def.name}  •  ${TOTAL_LAPS} laps  •  your best lap ${fmtTime(world.player.bestLap)}`, VIEW_W / 2, 148);
  // Results table.
  const x0 = VIEW_W / 2 - 330;
  const y0 = 190;
  ctx.fillStyle = 'rgba(8,12,22,0.8)';
  ctx.beginPath();
  ctx.roundRect(x0, y0, 660, 56 + order.length * 44, 12);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#9aa3b2';
  ctx.fillText('POS', x0 + 24, y0 + 36);
  ctx.fillText('DRIVER', x0 + 110, y0 + 36);
  ctx.fillText('BEST LAP', x0 + 380, y0 + 36);
  ctx.fillText('TIME', x0 + 540, y0 + 36);
  order.forEach((r, i) => {
    const y = y0 + 56 + i * 44;
    ctx.fillStyle = r.isPlayer ? '#ffd60a' : '#fff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`P${r.pos}`, x0 + 24, y + 24);
    ctx.fillStyle = r.color;
    ctx.beginPath();
    ctx.arc(x0 + 88, y + 16, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = r.isPlayer ? '#ffd60a' : '#e8ecf4';
    ctx.fillText(r.name + (r.isPlayer ? '  (YOU)' : ''), x0 + 110, y + 24);
    ctx.fillStyle = '#c8cfdb';
    ctx.font = '20px sans-serif';
    ctx.fillText(fmtTime(r.bestLap), x0 + 380, y + 24);
    ctx.fillText(r.time > 0 ? fmtTime(r.time) : 'DNF', x0 + 540, y + 24);
  });
  againZone = { x: VIEW_W / 2 - 320, y: 640, w: 300, h: 56 };
  titleZone = { x: VIEW_W / 2 + 20, y: 640, w: 300, h: 56 };
  ctx.fillStyle = '#ffd60a';
  ctx.beginPath();
  ctx.roundRect(againZone.x, againZone.y, againZone.w, againZone.h, 12);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(titleZone.x, titleZone.y, titleZone.w, titleZone.h, 12);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RACE AGAIN', VIEW_W / 2 - 170, 676);
  ctx.fillStyle = '#fff';
  ctx.fillText('CHANGE TRACK', VIEW_W / 2 + 170, 676);
  ctx.fillStyle = '#9aa3b2';
  ctx.font = '17px sans-serif';
  ctx.fillText('Enter: race again  •  T: back to the title screen', VIEW_W / 2, 736);
}

/** Main loop with a fixed timestep. */
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  let n = 0;
  while (acc >= STEP && n < 5) {
    step(STEP);
    acc -= STEP;
    n += 1;
  }
  draw(now / 1000);
  requestAnimationFrame(frame);
}

if (shotName) {
  // Screenshot mode: stage the scene once and paint it synchronously, then keep
  // the loop running so the headless capture sees the finished frame.
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  world.screen = staged.screen;
  draw(performance.now() / 1000);
  document.title = `Velocity Grand Prix — ${shotName}`;
  requestAnimationFrame(frame);
} else {
  requestAnimationFrame(frame);
}
