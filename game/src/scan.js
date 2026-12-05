// scan.js — surveying planets, the derelict beacon and scan pulses.
// One job: turn "the ship is close and the pilot scans" into a
// discovery. A scan takes a 1.2 s channel; when it lands, the planet
// pays its resource, an anomaly pays a bonus, the log records it and
// a banner announces it. Scanning is the game's verb.

import { SCAN, SHIP } from './config.js';
import { completeObjective } from './ship.js';
import { addLog, refreshSurveyObjective } from './log.js';

export function nearestScannable(state) {
  const ship = state.ship;
  let best = null;
  let bestDist = Infinity;
  for (const planet of state.world.planets) {
    if (planet.surveyed) continue;
    const dist = Math.hypot(ship.x - planet.x, ship.y - planet.y);
    if (dist < SCAN.range && dist < bestDist) {
      best = { kind: 'planet', target: planet, dist };
      bestDist = dist;
    }
  }
  const derelict = state.world.derelict;
  if (!derelict.beaconRecovered) {
    const dist = Math.hypot(ship.x - derelict.x, ship.y - derelict.y);
    if (dist < SCAN.range && dist < bestDist) {
      best = { kind: 'derelict', target: derelict, dist };
      bestDist = dist;
    }
  }
  return best;
}

export function startScan(state, found) {
  if (state.scan || !found) return false;
  if (state.ship.fuel < SHIP.scanFuelCost) {
    addLog(state, 'SCAN FAILED — fuel too low to run the array.');
    return false;
  }
  state.ship.fuel = Math.max(0, state.ship.fuel - SHIP.scanFuelCost);
  state.scan = { found, progress: 0 };
  state.pulses.push({ x: found.target.x, y: found.target.y, age: 0, life: 1.4, max: SCAN.range + 60 });
  return true;
}

export function updateScan(state, dt) {
  if (!state.scan) return;
  state.scan.progress += dt / SCAN.channelSeconds;
  if (state.scan.progress >= 1) {
    const { found } = state.scan;
    state.scan = null;
    if (found.kind === 'planet') applySurvey(state, found.target);
    else applyBeaconRecovery(state, found.target);
  }
}

function applySurvey(state, planet) {
  planet.surveyed = true;
  planet.discoveredAt = state.time;
  const resource = planet.resource;
  if (resource.type === 'fuel') state.ship.fuel = Math.min(SHIP.startFuel, state.ship.fuel + resource.amount);
  if (resource.type === 'ore') state.ore += resource.amount;
  if (resource.type === 'data') state.data += resource.amount;
  if (resource.type === 'artifact') state.artifacts += resource.amount;
  state.scans += 1;

  let bannerSub = `${planet.kind} — ${planet.flavour}`;
  addLog(state, `SURVEYED ${planet.name} (${planet.kind}). ${resource.label}.`);
  if (planet.anomaly) {
    state.data += planet.anomaly.bonus;
    addLog(state, `ANOMALY on ${planet.name}: ${planet.anomaly.name} — +${planet.anomaly.bonus} DATA.`);
    bannerSub += ` Anomaly: ${planet.anomaly.name}.`;
  }
  state.banner = { title: `${planet.name.toUpperCase()} SURVEYED`, sub: bannerSub, age: 0, life: 3.2 };
  state.pulses.push({ x: planet.x, y: planet.y, age: 0, life: 1.2, max: planet.radius + 130 });
  refreshSurveyObjective(state);
}

function applyBeaconRecovery(state, derelict) {
  derelict.beaconRecovered = true;
  state.beaconRecovered = true;
  state.data += 100;
  addLog(state, 'BEACON RECOVERED from the derelict Wayfarer — +100 DATA. Return to Meridian Gate.');
  state.banner = {
    title: 'LOST BEACON RECOVERED',
    sub: 'The Wayfarer’s black box is aboard. Bring it home to Meridian Gate.',
    age: 0, life: 3.6,
  };
  completeObjective(state, 'beacon');
  state.pulses.push({ x: derelict.x, y: derelict.y, age: 0, life: 1.2, max: 220 });
}

export function updatePulses(state, dt) {
  for (const pulse of state.pulses) pulse.age += dt;
  state.pulses = state.pulses.filter((p) => p.age < p.life);
  for (const particle of state.particles) particle.age += dt;
  state.particles = state.particles.filter((p) => p.age < p.life);
  if (state.banner) {
    state.banner.age += dt;
    if (state.banner.age >= state.banner.life) state.banner = null;
  }
}
