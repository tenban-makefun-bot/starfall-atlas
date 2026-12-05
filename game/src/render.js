// render.js — everything the pilot sees.
// One job: draw the world (camera space) and the interface (screen
// space) onto the canvas. It reads state, never changes it — the only
// file that knows what a pixel looks like.

import { SHIP, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { formatTime } from './log.js';
import { surveyedCount } from './world.js';

const INK = '#dfe9ff';
const DIM = '#8fa3c8';
const GOLD = '#ffd166';
const OK = '#7ee2a0';
const WARN = '#ff9a5c';
const BAD = '#ff5c5c';
const PANEL = 'rgba(8, 14, 28, 0.78)';
const PANEL_LINE = 'rgba(120, 180, 255, 0.35)';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label, valueText) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = INK;
  ctx.font = 'bold 11px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y - 5);
  ctx.textAlign = 'left';
}

export function render(ctx, state, view) {
  const { width, height } = view;
  ctx.save();
  ctx.clearRect(0, 0, width, height);
  // Deep-space backdrop.
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#070b1a');
  bg.addColorStop(1, '#04050c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const cam = state.camera;
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;

  ctx.save();
  ctx.translate(-cam.x + shakeX, -cam.y + shakeY);
  drawStars(ctx, state, cam, view);
  drawNebulae(ctx, state);
  drawStar(ctx, state);
  drawPlanets(ctx, state, cam, view);
  drawAsteroids(ctx, state);
  drawStationAndDerelict(ctx, state);
  drawPulses(ctx, state);
  drawParticles(ctx, state);
  drawShip(ctx, state);
  ctx.restore();

  if (state.mode === 'title') drawTitle(ctx, state, view);
  else {
    drawHud(ctx, state, view);
    if (state.mapOpen) drawSectorMap(ctx, state, view);
    if (state.mode === 'gameover') drawGameOver(ctx, state, view);
    if (state.mode === 'complete') drawComplete(ctx, state, view);
  }
  ctx.restore();
}

function onScreen(cam, view, x, y, margin) {
  return x > cam.x - margin && x < cam.x + view.width + margin
    && y > cam.y - margin && y < cam.y + view.height + margin;
}

function drawStars(ctx, state, cam, view) {
  for (const s of state.world.stars) {
    const par = [0.25, 0.5, 0.8][s.layer];
    const x = ((s.x - cam.x * par) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH - 40;
    const y = ((s.y - cam.y * par) % WORLD_HEIGHT + WORLD_HEIGHT) % WORLD_HEIGHT - 40;
    if (x < -10 || x > view.width + 10 || y < -10 || y > view.height + 10) continue;
    const tw = 0.55 + 0.45 * Math.sin(state.time * 1.7 + s.twinkle);
    ctx.globalAlpha = tw * (0.35 + s.layer * 0.25);
    ctx.fillStyle = s.layer === 2 ? '#cfe0ff' : '#8fa3c8';
    ctx.fillRect(x, y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawNebulae(ctx, state) {
  for (const n of state.world.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 10, n.x, n.y, n.r);
    g.addColorStop(0, `rgba(${n.hue}, 0.20)`);
    g.addColorStop(1, `rgba(${n.hue}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStar(ctx, state) {
  const s = state.world.star;
  const glow = ctx.createRadialGradient(s.x, s.y, 10, s.x, s.y, 320);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.85)');
  glow.addColorStop(0.25, 'rgba(255, 160, 60, 0.28)');
  glow.addColorStop(1, 'rgba(255, 160, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, 320, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3c9';
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.radius * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = DIM;
  ctx.font = 'bold 13px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('VERIDIAN PRIME', s.x, s.y + s.radius + 24);
  ctx.textAlign = 'left';
}

function drawPlanets(ctx, state, cam, view) {
  for (const p of state.world.planets) {
    if (!onScreen(cam, view, p.x, p.y, p.radius + 120)) continue;
    // Atmosphere glow.
    const glow = ctx.createRadialGradient(p.x, p.y, p.radius * 0.7, p.x, p.y, p.radius * 1.5);
    glow.addColorStop(0, p.sea + '55');
    glow.addColorStop(1, p.sea + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 1.5, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = p.sea;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    // Surface marks (craters / storms / continents).
    ctx.fillStyle = p.land;
    for (const m of p.marks) {
      const mx = p.x + Math.cos(m.angle) * m.dist * p.radius;
      const my = p.y + Math.sin(m.angle) * m.dist * p.radius;
      ctx.beginPath();
      ctx.arc(mx, my, m.r * p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = p.deep;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(p.x - p.radius * 0.25, p.y + p.radius * 0.3, p.radius * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Ice caps on ice worlds.
    if (p.kind === 'Ice world' || p.kind === 'Rogue iceball') {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(p.x, p.y - p.radius * 0.82, p.radius * 0.34, Math.PI, 0);
      ctx.fill();
    }
    // Rings on the gas giant.
    if (p.ring) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(-0.42);
      ctx.strokeStyle = 'rgba(232, 201, 138, 0.85)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 1.7, p.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 240, 200, 0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 1.45, p.radius * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // Surveyed marker.
    if (p.surveyed) {
      ctx.strokeStyle = OK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Name label.
    ctx.fillStyle = p.surveyed ? OK : INK;
    ctx.font = 'bold 13px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(p.surveyed ? `✓ ${p.name.toUpperCase()}` : p.name.toUpperCase(), p.x, p.y - p.radius - 14);
    if (p.anomaly && p.surveyed) {
      ctx.fillStyle = GOLD;
      ctx.font = '11px "Courier New", monospace';
      ctx.fillText(`◆ ${p.anomaly.name}`, p.x, p.y + p.radius + 22);
    }
    ctx.textAlign = 'left';
  }
}

function drawAsteroids(ctx, state) {
  ctx.fillStyle = '#8d8578';
  for (const rock of state.world.asteroids) {
    if (!rock.alive) continue;
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    ctx.beginPath();
    ctx.moveTo(-rock.r, -rock.r * 0.4);
    ctx.lineTo(-rock.r * 0.3, -rock.r);
    ctx.lineTo(rock.r * 0.8, -rock.r * 0.5);
    ctx.lineTo(rock.r, rock.r * 0.4);
    ctx.lineTo(rock.r * 0.2, rock.r);
    ctx.lineTo(-rock.r * 0.8, rock.r * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawStationAndDerelict(ctx, state) {
  const st = state.world.station;
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.strokeStyle = '#9fe8b0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, st.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1d5a34';
  ctx.beginPath();
  ctx.arc(0, 0, st.radius * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fe8b0';
  ctx.fillRect(-st.radius - 16, -5, 16, 10);
  ctx.fillRect(st.radius, -5, 16, 10);
  ctx.fillRect(-5, -st.radius - 16, 10, 16);
  ctx.fillRect(-5, st.radius, 10, 16);
  ctx.restore();
  ctx.fillStyle = '#9fe8b0';
  ctx.font = 'bold 13px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('MERIDIAN GATE', st.x, st.y - st.radius - 14);
  ctx.textAlign = 'left';

  const d = state.world.derelict;
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(0.5);
  ctx.strokeStyle = d.beaconRecovered ? '#8fa3c8' : GOLD;
  ctx.lineWidth = 2;
  ctx.strokeRect(-26, -9, 52, 18);
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(40, -8);
  ctx.lineTo(40, 8);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = d.beaconRecovered ? DIM : GOLD;
  ctx.font = 'bold 13px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(d.beaconRecovered ? 'WAYFARER ✓' : 'WAYFARER — LOST BEACON', d.x, d.y - d.radius - 14);
  ctx.textAlign = 'left';
}

function drawPulses(ctx, state) {
  for (const pulse of state.pulses) {
    const frac = pulse.age / pulse.life;
    ctx.strokeStyle = `rgba(126, 226, 160, ${1 - frac})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pulse.x, pulse.y, 20 + frac * pulse.max, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawParticles(ctx, state) {
  for (const particle of state.particles) {
    const frac = 1 - particle.age / particle.life;
    ctx.fillStyle = `rgba(255, 190, 90, ${frac})`;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size * frac, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShip(ctx, state) {
  const ship = state.ship;
  // Engine trail: fading dots along the recent path.
  for (let i = 0; i < ship.trail.length; i++) {
    const point = ship.trail[i];
    const frac = i / ship.trail.length;
    ctx.fillStyle = `rgba(255, ${Math.floor(140 + 60 * frac)}, 60, ${0.12 + frac * 0.4})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y, 2 + frac * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 10;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flick - 12, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-14 - flick - 12, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  // The Kestrel: a dart with swept fins — one silhouette, readable at a glance.
  ctx.fillStyle = '#e8eefc';
  ctx.strokeStyle = '#ff8c42';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-7, -4);
  ctx.lineTo(-7, 4);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#16233d';
  ctx.beginPath();
  ctx.arc(6, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Scan channel ring while scanning.
  if (state.scan) {
    ctx.strokeStyle = OK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 30, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawHud(ctx, state, view) {
  const ship = state.ship;
  // Top bar.
  panel(ctx, 12, 10, view.width - 24, 54);
  ctx.fillStyle = INK;
  ctx.font = 'bold 16px "Courier New", monospace';
  ctx.fillText('SS KESTREL', 26, 32);
  ctx.font = '12px "Courier New", monospace';
  ctx.fillStyle = DIM;
  ctx.fillText('SURVEY OF THE VERIDIAN REACH', 26, 50);
  bar(ctx, 330, 30, 170, 12, ship.fuel / 100, ship.fuel < 25 ? BAD : GOLD, 'FUEL', `${Math.round(ship.fuel)}%`);
  bar(ctx, 520, 30, 170, 12, ship.hull / 100, ship.hull < 30 ? BAD : OK, 'HULL', `${Math.round(ship.hull)}%`);
  ctx.fillStyle = INK;
  ctx.font = 'bold 15px "Courier New", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`DATA ${state.data}`, view.width - 220, 30);
  ctx.fillText(`ORE ${state.ore}   ◆ ${state.artifacts}`, view.width - 220, 50);
  ctx.fillStyle = DIM;
  ctx.font = '12px "Courier New", monospace';
  ctx.fillText(`T+${formatTime(state.time)}`, view.width - 26, 30);
  ctx.fillText(state.docked ? '● DOCKED' : state.mapOpen ? 'SECTOR MAP' : 'IN FLIGHT', view.width - 26, 50);
  ctx.textAlign = 'left';

  // Objectives, top-left under the bar.
  panel(ctx, 12, 74, 300, 96);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.fillText('MISSION OBJECTIVES', 24, 94);
  ctx.font = '13px "Courier New", monospace';
  state.objectives.forEach((o, i) => {
    const y = 116 + i * 20;
    ctx.fillStyle = o.done ? OK : INK;
    const progress = o.id === 'survey' ? ` (${o.progress}/${o.target})` : '';
    ctx.fillText(`${o.done ? '✓' : '○'} ${o.label}${progress}`, 24, y);
  });

  // Discovery log, right side.
  const logW = 320;
  const logH = 24 + Math.min(6, state.log.length) * 19 + 12;
  panel(ctx, view.width - logW - 12, 74, logW, Math.max(64, logH));
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.fillText('DISCOVERY LOG', view.width - logW, 94);
  ctx.font = '12px "Courier New", monospace';
  state.log.slice(0, 6).forEach((entry, i) => {
    ctx.fillStyle = i === 0 ? INK : DIM;
    const text = `[${formatTime(entry.t)}] ${entry.text}`;
    ctx.fillText(text.length > 40 ? text.slice(0, 40) + '…' : text, view.width - logW, 114 + i * 19);
  });

  // Scan prompt.
  if (state.scanTarget && !state.scan) {
    const target = state.scanTarget.target;
    const label = target.kind === 'planet' || target.name
      ? `PRESS E — SCAN ${target.name.toUpperCase()}`
      : 'PRESS E — SCAN';
    ctx.font = 'bold 16px "Courier New", monospace';
    const w = ctx.measureText(label).width + 28;
    panel(ctx, (view.width - w) / 2, view.height - 96, w, 40);
    ctx.fillStyle = OK;
    ctx.textAlign = 'center';
    ctx.fillText(label, view.width / 2, view.height - 70);
    ctx.textAlign = 'left';
  }
  if (state.scan) {
    const label = `SCANNING ${state.scan.found.target.name.toUpperCase()}… ${Math.round(state.scan.progress * 100)}%`;
    ctx.font = 'bold 16px "Courier New", monospace';
    const w = ctx.measureText(label).width + 28;
    panel(ctx, (view.width - w) / 2, view.height - 96, w, 40);
    ctx.fillStyle = OK;
    ctx.textAlign = 'center';
    ctx.fillText(label, view.width / 2, view.height - 70);
    ctx.textAlign = 'left';
  }

  // Discovery banner.
  if (state.banner) {
    const frac = state.banner.age / state.banner.life;
    const alpha = frac < 0.15 ? frac / 0.15 : frac > 0.75 ? (1 - frac) / 0.25 : 1;
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.font = 'bold 30px "Courier New", monospace';
    const titleW = ctx.measureText(state.banner.title).width;
    ctx.font = '13px "Courier New", monospace';
    const subText = state.banner.sub.length > 84 ? state.banner.sub.slice(0, 84) + '…' : state.banner.sub;
    const subW = ctx.measureText(subText).width;
    const w = Math.max(titleW, subW) + 48;
    panel(ctx, (view.width - w) / 2, 96, w, 76);
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 30px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(state.banner.title, view.width / 2, 128);
    ctx.fillStyle = INK;
    ctx.font = '13px "Courier New", monospace';
    ctx.fillText(subText, view.width / 2, 152);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  // Controls hint, bottom-left.
  ctx.fillStyle = 'rgba(223, 233, 255, 0.75)';
  ctx.font = '12px "Courier New", monospace';
  ctx.fillText('WASD / ARROWS thrust · S brake · E scan · M sector map · P pause', 16, view.height - 16);

  drawMinimap(ctx, state, view);
}

function drawMinimap(ctx, state, view) {
  const w = 210;
  const h = 150;
  const x = view.width - w - 12;
  const y = view.height - h - 12;
  panel(ctx, x, y, w, h);
  const sx = w / WORLD_WIDTH;
  const sy = h / WORLD_HEIGHT;
  ctx.fillStyle = DIM;
  ctx.font = 'bold 11px "Courier New", monospace';
  ctx.fillText('SECTOR', x + 8, y + 15);
  for (const p of state.world.planets) {
    ctx.fillStyle = p.surveyed ? OK : p.sea;
    ctx.beginPath();
    ctx.arc(x + p.x * sx, y + p.y * sy, p.surveyed ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const st = state.world.station;
  ctx.fillStyle = '#9fe8b0';
  ctx.fillRect(x + st.x * sx - 3, y + st.y * sy - 3, 6, 6);
  const d = state.world.derelict;
  ctx.fillStyle = d.beaconRecovered ? DIM : GOLD;
  ctx.fillRect(x + d.x * sx - 3, y + d.y * sy - 3, 6, 6);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(x + state.world.star.x * sx, y + state.world.star.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Viewport rectangle.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + state.camera.x * sx, y + state.camera.y * sy, view.width * sx, view.height * sy);
  // Ship.
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(x + state.ship.x * sx, y + state.ship.y * sy);
  ctx.rotate(state.ship.angle);
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSectorMap(ctx, state, view) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.88)';
  ctx.fillRect(0, 0, view.width, view.height);
  const mapW = Math.min(720, view.width - 120);
  const mapH = mapW * (WORLD_HEIGHT / WORLD_WIDTH);
  const mx = (view.width - mapW) / 2;
  const my = 64;
  panel(ctx, mx - 12, my - 34, mapW + 24, mapH + 96);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 18px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SECTOR MAP — THE VERIDIAN REACH', view.width / 2, my - 12);
  ctx.textAlign = 'left';
  const sx = mapW / WORLD_WIDTH;
  const sy = mapH / WORLD_HEIGHT;
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.25)';
  for (let gx = 0; gx <= 6; gx++) {
    ctx.beginPath();
    ctx.moveTo(mx + (mapW / 6) * gx, my);
    ctx.lineTo(mx + (mapW / 6) * gx, my + mapH);
    ctx.stroke();
  }
  for (const n of state.world.nebulae) {
    ctx.fillStyle = `rgba(${n.hue}, 0.18)`;
    ctx.beginPath();
    ctx.arc(mx + n.x * sx, my + n.y * sy, n.r * sx, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(mx + state.world.star.x * sx, my + state.world.star.y * sy, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = DIM;
  ctx.font = '11px "Courier New", monospace';
  ctx.fillText('VERIDIAN PRIME', mx + state.world.star.x * sx + 16, my + state.world.star.y * sy + 4);
  for (const p of state.world.planets) {
    ctx.fillStyle = p.sea;
    ctx.beginPath();
    ctx.arc(mx + p.x * sx, my + p.y * sy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.surveyed ? OK : INK;
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.fillText(`${p.surveyed ? '✓ ' : ''}${p.name} — ${p.kind}`, mx + p.x * sx + 13, my + p.y * sy + 4);
  }
  const st = state.world.station;
  ctx.fillStyle = '#9fe8b0';
  ctx.fillRect(mx + st.x * sx - 5, my + st.y * sy - 5, 10, 10);
  ctx.fillStyle = INK;
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.fillText('MERIDIAN GATE (home)', mx + st.x * sx + 13, my + st.y * sy + 4);
  const d = state.world.derelict;
  ctx.fillStyle = d.beaconRecovered ? DIM : GOLD;
  ctx.fillRect(mx + d.x * sx - 5, my + d.y * sy - 5, 10, 10);
  ctx.fillText(d.beaconRecovered ? 'WAYFARER ✓' : 'WAYFARER (lost beacon)', mx + d.x * sx + 13, my + d.y * sy + 4);
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(mx + state.ship.x * sx, my + state.ship.y * sy);
  ctx.rotate(state.ship.angle);
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-6, -6);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = DIM;
  ctx.font = '12px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`Surveyed ${surveyedCount(state.world)} / 9 planets · Press M to close`, view.width / 2, my + mapH + 42);
  ctx.textAlign = 'left';
}

function centredLines(ctx, view, y, lines, font, color) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  for (const line of lines) {
    ctx.fillText(line, view.width / 2, y);
    y += 26;
  }
  ctx.textAlign = 'left';
  return y;
}

function drawTitle(ctx, state, view) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.72)';
  ctx.fillRect(0, 0, view.width, view.height);
  let y = view.height * 0.2;
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 54px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('STARFALL ATLAS', view.width / 2, y);
  ctx.textAlign = 'left';
  y += 44;
  y = centredLines(ctx, view, y, ['SURVEY OF THE VERIDIAN REACH'], 'bold 18px "Courier New", monospace', INK);
  y += 18;
  y = centredLines(ctx, view, y, [
    'Pilot the survey ship SS Kestrel across a living sector.',
    'Survey 5 planets, recover the lost beacon from the derelict Wayfarer,',
    'and bring it home to Meridian Gate — before your fuel runs out.',
  ], '15px "Courier New", monospace', DIM);
  y += 30;
  y = centredLines(ctx, view, y, [
    'WASD / ARROWS — thrust & steer      S — brake',
    'E or CLICK — scan a planet in range      M — sector map',
    'Fuel burns on thrust · ice worlds refuel · asteroids hurt',
  ], '14px "Courier New", monospace', INK);
  y += 40;
  ctx.fillStyle = OK;
  ctx.font = 'bold 20px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('— PRESS ENTER OR CLICK TO LAUNCH —', view.width / 2, y);
  ctx.textAlign = 'left';
}

function missionRating(state) {
  const t = state.completedAt ?? state.time;
  if (t < 480 && state.ship.hull > 70) return 'S — FLAWLESS SURVEY';
  if (t < 720 && state.ship.hull > 40) return 'A — FINE SURVEY';
  if (state.ship.hull > 20) return 'B — SURVEY COMPLETE';
  return 'C — SURVEY COMPLETE, SHIP HELD TOGETHER';
}

function drawGameOver(ctx, state, view) {
  ctx.fillStyle = 'rgba(20, 4, 4, 0.78)';
  ctx.fillRect(0, 0, view.width, view.height);
  let y = view.height * 0.3;
  ctx.fillStyle = BAD;
  ctx.font = 'bold 44px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('HULL LOST', view.width / 2, y);
  ctx.textAlign = 'left';
  y += 40;
  y = centredLines(ctx, view, y, [
    `The Kestrel is debris${state.lastDamage ? ` — ${state.lastDamage}` : ''}.`,
    `Surveyed ${surveyedCount(state.world)} planets · ${state.data} DATA banked before the end.`,
  ], '16px "Courier New", monospace', INK);
  y += 30;
  y = centredLines(ctx, view, y, ['PRESS R TO FLY AGAIN'], 'bold 18px "Courier New", monospace', OK);
}

function drawComplete(ctx, state, view) {
  ctx.fillStyle = 'rgba(3, 10, 6, 0.82)';
  ctx.fillRect(0, 0, view.width, view.height);
  let y = view.height * 0.16;
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 44px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('MISSION COMPLETE', view.width / 2, y);
  ctx.textAlign = 'left';
  y += 38;
  y = centredLines(ctx, view, y, [
    'The Reach is charted. The Wayfarer’s beacon is home.',
    missionRating(state),
  ], 'bold 17px "Courier New", monospace', OK);
  y += 24;
  const rows = [
    ['MISSION TIME', formatTime(state.completedAt ?? state.time)],
    ['PLANETS SURVEYED', `${surveyedCount(state.world)} / 9`],
    ['SURVEY DATA', `${state.data}`],
    ['ORE', `${state.ore}`],
    ['ARTIFACTS', `${state.artifacts}`],
    ['FUEL REMAINING', `${Math.round(state.ship.fuel)}%`],
    ['HULL REMAINING', `${Math.round(state.ship.hull)}%`],
  ];
  panel(ctx, view.width / 2 - 260, y, 520, rows.length * 28 + 24);
  ctx.font = '15px "Courier New", monospace';
  rows.forEach(([label, value], i) => {
    ctx.fillStyle = DIM;
    ctx.fillText(label, view.width / 2 - 240, y + 30 + i * 28);
    ctx.fillStyle = INK;
    ctx.textAlign = 'right';
    ctx.fillText(value, view.width / 2 + 240, y + 30 + i * 28);
    ctx.textAlign = 'left';
  });
  y += rows.length * 28 + 48;
  y = centredLines(ctx, view, y, ['PRESS R TO SURVEY AGAIN'], 'bold 16px "Courier New", monospace', OK);
}
