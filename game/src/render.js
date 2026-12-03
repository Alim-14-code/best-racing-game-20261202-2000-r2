// Canvas renderer: night-circuit look — dark grass with texture, asphalt with kerbs
// and edge lines, checkered start/finish, glowing boost pads and pickups, tyre
// stacks, trees, grandstands, skid marks, particles, detailed cars, speed lines,
// and a HUD built to stay readable when the screenshot shrinks to 768x480.
import { VIEW_W, VIEW_H, TOTAL_LAPS, TRACK_HALF_WIDTH } from './config.js';
import { fmtTime, playerPosition } from './world.js';
import { speedKmh } from './car.js';
import { clamp } from './random.js';

/** Camera zoom: pulls out at speed so the player sees the corner coming. */
export function cameraZoom(player) {
  return clamp(0.74 - Math.abs(player.speed) / 640 * 0.24, 0.5, 0.74);
}

/** Draw the whole frame for the current screen. */
export function drawWorld(ctx, world, screen, time) {
  const player = world.player;
  const track = world.track;
  ctx.fillStyle = track.def.sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const zoom = screen === 'title' ? 0.34 : cameraZoom(player);
  const cx = screen === 'title' ? (track.bounds.minX + track.bounds.maxX) / 2 : player.x;
  const cy = screen === 'title' ? (track.bounds.minY + track.bounds.maxY) / 2 : player.y;
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -cy);
  drawGrass(ctx, track);
  drawTrackSurface(ctx, track, time);
  drawScenery(ctx, track);
  drawSkids(ctx, world);
  drawPickups(ctx, world, time);
  drawBoostPads(ctx, track, time);
  drawStartLine(ctx, track);
  for (const car of world.cars) drawCar(ctx, car, time);
  drawParticles(ctx, world);
  ctx.restore();
  if (screen !== 'title') drawSpeedLines(ctx, player);
}

function drawGrass(ctx, track) {
  const b = track.bounds;
  // Fill well beyond the circuit bounds so the camera never shows bare sky.
  ctx.fillStyle = track.def.grassA;
  ctx.fillRect(b.minX - 3000, b.minY - 3000, (b.maxX - b.minX) + 6000, (b.maxY - b.minY) + 6000);
  ctx.fillStyle = track.def.grassB;
  for (let i = 0; i < track.trees.length; i += 1) {
    const t = track.trees[i];
    ctx.beginPath();
    ctx.arc(t.x + 60, t.y + 40, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  // Mow stripes across the infield for texture.
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 60;
  for (let y = b.minY; y < b.maxY; y += 180) {
    ctx.beginPath();
    ctx.moveTo(b.minX, y);
    ctx.lineTo(b.maxX, y);
    ctx.stroke();
  }
}

function drawTrackSurface(ctx, track, time) {
  const pts = track.centre;
  // Outer runoff + kerb band.
  strokeLoop(ctx, pts, TRACK_HALF_WIDTH + 16, '#3a3f4a');
  strokeLoop(ctx, pts, TRACK_HALF_WIDTH + 4, '#c22');
  strokeLoop(ctx, pts, TRACK_HALF_WIDTH, '#2b2f38');
  // Asphalt.
  strokeLoop(ctx, pts, TRACK_HALF_WIDTH - 4, '#33363e');
  // Centre dashes.
  ctx.save();
  ctx.setLineDash([26, 34]);
  ctx.lineDashOffset = -time * 30;
  strokeLoop(ctx, pts, 0, 'rgba(255,255,255,0.35)', 3);
  ctx.restore();
  // Edge lines.
  strokeLoop(ctx, pts, TRACK_HALF_WIDTH - 8, '#f5f5f5', 3);
  strokeLoop(ctx, pts, -(TRACK_HALF_WIDTH - 8), '#f5f5f5', 3);
  // Kerbs on the tight corners: red/white blocks where curvature is high.
  for (let i = 0; i < pts.length; i += 6) {
    if (track.curve[i] < 0.09) continue;
    const a = track.angle[i];
    const nx = Math.cos(a + Math.PI / 2);
    const ny = Math.sin(a + Math.PI / 2);
    const side = (i / 6) % 2 === 0 ? 1 : -1;
    ctx.fillStyle = (Math.floor(i / 6) % 2 === 0) ? '#e23b3b' : '#f2f2f2';
    ctx.fillRect(pts[i][0] + nx * (TRACK_HALF_WIDTH - 2) * side - 5,
      pts[i][1] + ny * (TRACK_HALF_WIDTH - 2) * side - 5, 10, 10);
  }
}

function strokeLoop(ctx, pts, width, color, lineWidth) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (width === 0) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth || 2;
    ctx.stroke();
    return;
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.abs(width) * 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawScenery(ctx, track) {
  for (const s of track.stands) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillStyle = '#232838';
    ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
    ctx.fillStyle = '#ff9f0a';
    ctx.fillRect(-s.w / 2, -s.h / 2, s.w, 8);
    // Crowd dots.
    for (let i = 0; i < 26; i += 1) {
      const px = -s.w / 2 + 8 + ((i * 37) % (s.w - 16));
      const py = -s.h / 2 + 14 + ((i * 23) % (s.h - 20));
      ctx.fillStyle = ['#ff5a5a', '#5ab8ff', '#ffd60a', '#7CFC98', '#f2f2f2'][i % 5];
      ctx.fillRect(px, py, 4, 4);
    }
    ctx.restore();
  }
  for (const t of track.trees) {
    ctx.fillStyle = '#0c2b16';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d5c2e';
    ctx.beginPath();
    ctx.arc(t.x - 3, t.y - 3, t.s * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const t of track.tyres) {
    ctx.fillStyle = '#15181d';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c313a';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.s * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSkids(ctx, world) {
  for (const s of world.skids) {
    ctx.save();
    ctx.globalAlpha = clamp(s.life / 5, 0, 0.55);
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillStyle = '#0a0a0c';
    ctx.fillRect(-14, -9, 26, 4);
    ctx.fillRect(-14, 5, 26, 4);
    ctx.restore();
  }
}

function drawPickups(ctx, world, time) {
  for (const p of world.pickups) {
    if (p.taken) continue;
    const pulse = 1 + Math.sin(time * 5 + p.x) * 0.15;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = p.kind === 'boost' ? '#ff9f0a' : '#64d2ff';
    ctx.beginPath();
    ctx.arc(0, 0, 22 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.kind === 'boost' ? '#ffd60a' : '#0a84ff';
    ctx.beginPath();
    ctx.arc(0, 0, 11 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.kind === 'boost' ? 'N' : 'S', 0, 0);
    ctx.restore();
  }
}

function drawBoostPads(ctx, track, time) {
  for (const pad of track.pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    const glow = 0.5 + Math.sin(time * 6) * 0.25;
    ctx.globalAlpha = glow;
    ctx.fillStyle = '#30d5ff';
    for (let k = -1; k <= 1; k += 1) {
      ctx.beginPath();
      ctx.moveTo(-14 + k * 16, -30);
      ctx.lineTo(2 + k * 16, 0);
      ctx.lineTo(-14 + k * 16, 30);
      ctx.lineTo(-2 + k * 16, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawStartLine(ctx, track) {
  const p = track.centre[0];
  const a = track.angle[0];
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate(a + Math.PI / 2);
  for (let r = -2; r < 2; r += 1) {
    for (let c = -6; c < 6; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#fff';
      ctx.fillRect(c * 9, r * 9, 9, 9);
    }
  }
  ctx.restore();
}

/** Top-down car: body, cockpit, spoiler, wheels, headlights, player marker. */
export function drawCar(ctx, car, time) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle + car.driftAngle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(3, 4, 24, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels (turn visibly when drifting).
  ctx.fillStyle = '#0b0b0d';
  const wy = car.drifting ? 2 : 0;
  ctx.fillRect(-13, -14 + wy, 12, 6);
  ctx.fillRect(6, -14 + wy, 12, 6);
  ctx.fillRect(-13, 8 + wy, 12, 6);
  ctx.fillRect(6, 8 + wy, 12, 6);
  // Body: nose, cockpit, spoiler — silhouette differs by car colour.
  ctx.fillStyle = car.color;
  roundRect(ctx, -22, -11, 44, 22, 7);
  ctx.fill();
  ctx.fillStyle = car.spec ? car.spec.accent : '#fff';
  ctx.fillRect(8, -11, 5, 22);
  ctx.fillStyle = '#101623';
  roundRect(ctx, -6, -7, 16, 14, 4);
  ctx.fill();
  ctx.fillStyle = car.color;
  ctx.fillRect(-24, -13, 5, 26);
  // Headlights.
  ctx.fillStyle = '#fff8c0';
  ctx.fillRect(20, -8, 3, 4);
  ctx.fillRect(20, 4, 3, 4);
  // Shield ring.
  if (car.shield > 0) {
    ctx.strokeStyle = `rgba(100,210,255,${0.4 + Math.sin(time * 8) * 0.2})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // Player marker + name tag.
  if (car.isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(-7, -44);
    ctx.lineTo(7, -44);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(car.x, car.y - 26);
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillText(car.name, 1, 1);
  ctx.fillStyle = car.isPlayer ? '#ffd60a' : '#e8ecf4';
  ctx.fillText(car.name, 0, 0);
  ctx.restore();
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSpeedLines(ctx, player) {
  const spd = Math.abs(player.speed);
  if (spd < 380) return;
  const n = Math.floor((spd - 380) / 22);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < n; i += 1) {
    const a = (i * 2.399) % (Math.PI * 2);
    const r0 = 330;
    const r1 = 380 + (spd - 380) * 0.2;
    const x0 = VIEW_W / 2 + Math.cos(a) * r0;
    const y0 = VIEW_H / 2 + Math.sin(a) * r0;
    const x1 = VIEW_W / 2 + Math.cos(a) * r1;
    const y1 = VIEW_H / 2 + Math.sin(a) * r1;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** HUD: lap, position, speed, boost meter, sector/best lap, minimap, messages. */
export function drawHud(ctx, world, time) {
  const player = world.player;
  const pos = playerPosition(world);
  const lap = clamp(player.lap, 1, TOTAL_LAPS);
  // Top-left: lap + position.
  panel(ctx, 16, 14, 250, 84);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`LAP ${lap}/${TOTAL_LAPS}`, 30, 48);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = pos === 1 ? '#ffd60a' : '#e8ecf4';
  ctx.fillText(`P${pos} / 6`, 30, 80);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#9aa3b2';
  ctx.fillText(world.track.def.name, 150, 48);
  ctx.fillText(player.spec.name, 150, 80);
  // Top-centre: race time + best lap.
  panel(ctx, VIEW_W / 2 - 150, 14, 300, 62);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(fmtTime(world.raceTime), VIEW_W / 2, 42);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#9aa3b2';
  ctx.fillText(`BEST ${fmtTime(player.bestLap)}   LAST ${fmtTime(player.lastLapTime)}`, VIEW_W / 2, 66);
  // Bottom-right: big speed readout + boost meter.
  panel(ctx, VIEW_W - 236, VIEW_H - 118, 220, 102);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(String(speedKmh(player)), VIEW_W - 66, VIEW_H - 52);
  ctx.font = 'bold 16px sans-serif';
  ctx.fillStyle = '#9aa3b2';
  ctx.fillText('km/h', VIEW_W - 30, VIEW_H - 52);
  ctx.fillStyle = '#2c313a';
  ctx.fillRect(VIEW_W - 220, VIEW_H - 40, 188, 10);
  ctx.fillStyle = player.boost > 0 ? '#ff9f0a' : '#30d5ff';
  ctx.fillRect(VIEW_W - 220, VIEW_H - 40, 188 * clamp(player.boostMeter / 100, 0, 1), 10);
  // Drift indicator: lights up while the car is sliding, so the trade-off reads
  // on screen as well as in the skid marks.
  if (player.drifting) {
    ctx.fillStyle = '#ff9f0a';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DRIFT!', VIEW_W - 126, VIEW_H - 128);
  }
  ctx.fillStyle = '#9aa3b2';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(player.boost > 0 ? 'BOOST!' : 'BOOST  [SHIFT]', VIEW_W - 220, VIEW_H - 102);
  // Sector flash.
  if (player.lastSector > 0 && world.raceTime - player.sectorStart < 3) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64d2ff';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`SECTOR ${fmtTime(player.lastSector)}`, VIEW_W / 2, 108);
  }
  // Centre messages (BOOST PAD!, NITRO!, CONTACT!).
  world.messages.forEach((m, i) => {
    ctx.globalAlpha = clamp(1.6 - m.t, 0, 1);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd60a';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(m.text, VIEW_W / 2, 190 + i * 40);
    ctx.globalAlpha = 1;
  });
  drawMinimap(ctx, world);
}

/** Minimap bottom-left: full circuit, dots for all six cars. */
export function drawMinimap(ctx, world) {
  const track = world.track;
  const b = track.bounds;
  const w = 190;
  const h = 130;
  const x0 = 16;
  const y0 = VIEW_H - h - 16;
  panel(ctx, x0, y0, w, h);
  const sx = (w - 24) / (b.maxX - b.minX);
  const sy = (h - 24) / (b.maxY - b.minY);
  const s = Math.min(sx, sy);
  const ox = x0 + 12 + ((w - 24) - (b.maxX - b.minX) * s) / 2;
  const oy = y0 + 12 + ((h - 24) - (b.maxY - b.minY) * s) / 2;
  const px = (x) => ox + (x - b.minX) * s;
  const py = (y) => oy + (y - b.minY) * s;
  ctx.beginPath();
  track.centre.forEach((p, i) => (i === 0 ? ctx.moveTo(px(p[0]), py(p[1])) : ctx.lineTo(px(p[0]), py(p[1]))));
  ctx.closePath();
  ctx.strokeStyle = '#e8ecf4';
  ctx.lineWidth = 4;
  ctx.stroke();
  for (const car of world.cars) {
    ctx.fillStyle = car.isPlayer ? '#ffd60a' : car.color;
    ctx.beginPath();
    ctx.arc(px(car.x), py(car.y), car.isPlayer ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,12,22,0.72)';
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}
