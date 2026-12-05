// shots.js — deterministic screenshot states.
// One job: drive the game into a composed, frozen frame for each
// screenshot, using the same simulation and survey functions real
// play uses — never by painting over the canvas. A shot runs a fixed
// number of 1/60 s ticks with scripted inputs, then the frame is
// frozen, so every render of the same shot is byte-identical.

import { SHOT_SEED } from './config.js';
import { nearestScannable, startScan } from './scan.js';
import { addLog, refreshSurveyObjective } from './log.js';
import { updateShip } from './ship.js';
import { updatePulses, updateScan } from './scan.js';

function simulateTicks(state, seconds, script) {
  const dt = 1 / 60;
  const ticks = Math.round(seconds * 60);
  for (let i = 0; i < ticks; i++) {
    const input = script(i * dt, state) || {};
    updateShip(state, input, dt);
    updateScan(state, dt);
    updatePulses(state, dt);
    state.time += dt;
    if (state.mode !== 'playing') break;
  }
}

function settleCamera(state, view) {
  const ship = state.ship;
  state.camera.x = Math.max(0, Math.min(4200 - view.width, ship.x - view.width / 2));
  state.camera.y = Math.max(0, Math.min(3000 - view.height, ship.y - view.height / 2));
}

export function runShot(state, name, view) {
  state.mode = 'playing';
  state.shotMode = true;
  const ship = state.ship;
  const world = state.world;

  if (name === 'survey') {
    // Composed flight frame: the Kestrel burns toward the ringed giant
    // Halcyon, two planets already surveyed and logged. The ship is
    // placed (not flown) so the composition is exact every run; the
    // trail arc behind it is the flight it just made.
    ship.x = 3050; ship.y = 950; ship.vx = 210; ship.vy = -140;
    ship.angle = Math.atan2(700 - 950, 3350 - 3050);
    ship.thrusting = true;
    ship.trail = [];
    for (let i = 0; i < 26; i++) {
      const f = i / 25;
      ship.trail.push({
        x: 3050 - f * 260 + f * f * 60,
        y: 950 + f * 150 - f * f * 40,
      });
    }
    world.planets.find((p) => p.id === 'thessa').surveyed = true;
    world.planets.find((p) => p.id === 'aurelia').surveyed = true;
    refreshSurveyObjective(state);
    state.data = 270; state.ore = 40;
    ship.fuel = 82;
    state.time = 148;
    addLog(state, 'Departed Meridian Gate. Fuel 82%. Reach is quiet.');
    state.time = 165;
    addLog(state, 'SURVEYED Thessa (Ice world). +25 FUEL (melted ice).');
    state.time = 182;
    addLog(state, 'SURVEYED Aurelia (Ocean world). +120 DATA (tide-locked biosignatures).');
    addLog(state, 'ANOMALY on Aurelia: Living reef — +90 DATA.');
    state.time = 187;
    state.scanTarget = nearestScannable(state);
  } else if (name === 'scan') {
    // Parked off Thessa mid-scan: channel ring at ~80%, pulse
    // expanding, discovery banner up.
    ship.x = 1010; ship.y = 800; ship.vx = 0; ship.vy = 0;
    ship.angle = Math.atan2(700 - 800, 950 - 1010);
    world.planets.find((p) => p.id === 'aurelia').surveyed = true;
    refreshSurveyObjective(state);
    state.data = 120;
    state.time = 74;
    addLog(state, 'Approaching Thessa. Ice world, cryovolcanoes venting.');
    state.time = 96;
    addLog(state, 'SURVEYED Aurelia (Ocean world). +120 DATA (tide-locked biosignatures).');
    const found = nearestScannable(state);
    startScan(state, found);
    simulateTicks(state, 1.0, () => ({}));
    state.banner = {
      title: 'CRYOVOLCANO FIELD FOUND',
      sub: 'Thessa — Ice world. Anomaly: Cryovolcano field. +60 DATA on survey.',
      age: 0.4, life: 3.2,
    };
    state.scanTarget = null;
  } else if (name === 'map') {
    // Sector map open, ship mid-sector with three surveys done.
    ship.x = 2100; ship.y = 1150; ship.vx = 0; ship.vy = 0;
    for (const id of ['thessa', 'aurelia', 'varkesh']) {
      world.planets.find((p) => p.id === id).surveyed = true;
    }
    refreshSurveyObjective(state);
    state.data = 390; state.ore = 40;
    state.time = 268;
    addLog(state, 'SURVEYED Thessa (Ice world). +25 FUEL (melted ice).');
    state.time = 295;
    addLog(state, 'SURVEYED Aurelia (Ocean world). +120 DATA (tide-locked biosignatures).');
    state.time = 310;
    addLog(state, 'SURVEYED Varkesh (Volcanic world). +40 ORE (obsidian flows).');
    state.mapOpen = true;
    state.scanTarget = nearestScannable(state);
  } else if (name === 'complete') {
    // Mission complete: beacon home, docked at Meridian Gate.
    for (const p of world.planets) p.surveyed = true;
    world.derelict.beaconRecovered = true;
    state.beaconRecovered = true;
    state.data = 1240; state.ore = 105; state.artifacts = 1;
    state.time = 642;
    state.completedAt = 642;
    ship.x = 420; ship.y = 1500; ship.vx = 0; ship.vy = 0;
    ship.fuel = 61; ship.hull = 78;
    state.objectives.forEach((o) => { o.done = true; o.progress = o.target; });
    state.docked = true;
    addLog(state, 'SURVEYED Terminus (Rogue iceball). +90 DATA (deep-field telemetry).');
    addLog(state, 'BEACON RECOVERED from the derelict Wayfarer — +100 DATA.');
    addLog(state, 'DOCKED at Meridian Gate. Beacon delivered. Mission complete.');
    state.mode = 'complete';
    state.scanTarget = null;
  }

  settleCamera(state, view);
  state.frozen = true;
}

export function shotSeed() {
  return SHOT_SEED;
}
