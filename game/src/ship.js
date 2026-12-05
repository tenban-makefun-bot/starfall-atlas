// ship.js — the survey ship SS Kestrel: creation and physics.
// One job: move the ship. Thrust with inertia and drift, rotation,
// braking, the star's gravity well, nebula drag, and collisions with
// planets, asteroids and the station. No rendering, no scoring here.

import { NEBULA_SLOW, SCAN, SHIP, STAR, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { insideNebula } from './world.js';

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2, // nose up
    fuel: SHIP.startFuel,
    hull: SHIP.startHull,
    thrusting: false,
    trail: [], // recent positions, for the engine trail render
    invulnerableUntil: 0, // mission-time seconds; brief grace after a hit
  };
}

function clampSpeed(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
}

export function updateShip(state, input, dt) {
  const ship = state.ship;
  const world = state.world;
  ship.thrusting = false;

  if (state.mode !== 'playing') return;

  // Rotation.
  if (input.left) ship.angle -= SHIP.turnRate * dt;
  if (input.right) ship.angle += SHIP.turnRate * dt;

  // Main engine: burns fuel, pushes along the nose.
  if (input.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurnPerSecond * dt);
    ship.thrusting = true;
  }

  // Brake: kills velocity, costs a little fuel.
  if (input.brake && ship.fuel > 0) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const nx = ship.vx / speed;
      const ny = ship.vy / speed;
      const cut = Math.min(speed, SHIP.brakeAccel * dt);
      ship.vx -= nx * cut;
      ship.vy -= ny * cut;
      ship.fuel = Math.max(0, ship.fuel - SHIP.brakeFuelPerSecond * dt);
    }
  }

  // The star's gravity: a gentle pull that grows near the star, and a
  // burn zone that punishes flying too close. Routes past the centre
  // are a real decision, not scenery.
  const sdx = world.star.x - ship.x;
  const sdy = world.star.y - ship.y;
  const sdist = Math.max(120, Math.hypot(sdx, sdy));
  const pull = world.star.gravity / (sdist * sdist);
  ship.vx += (sdx / sdist) * pull * dt;
  ship.vy += (sdy / sdist) * pull * dt;
  if (sdist < world.star.burnRadius && state.time > ship.invulnerableUntil) {
    damageHull(state, world.star.burnPerSecond * dt, 'solar flare burn');
  }

  // Nebula clouds slow the ship: a slow zone on the direct routes.
  const slow = insideNebula(world, ship.x, ship.y) ? NEBULA_SLOW : 1;
  const drag = 1 - SHIP.drag * dt * (slow < 1 ? 2.2 : 1);
  ship.vx *= drag;
  ship.vy *= drag;
  if (slow < 1) {
    ship.vx *= 1 - (1 - slow) * dt * 0.8;
    ship.vy *= 1 - (1 - slow) * dt * 0.8;
  }

  clampSpeed(ship);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // World edge: soft bounce, never a trap.
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_WIDTH - 20) { ship.x = WORLD_WIDTH - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_HEIGHT - 20) { ship.y = WORLD_HEIGHT - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }

  collidePlanets(state, dt);
  collideAsteroids(state, dt);
  dockAtStation(state, dt);

  // Engine trail: keep the last ~26 positions, one per frame.
  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 26) ship.trail.shift();

  if (ship.hull <= 0) {
    ship.hull = 0;
    state.mode = 'gameover';
  }
}

function damageHull(state, amount, cause) {
  const ship = state.ship;
  ship.hull = Math.max(0, ship.hull - amount);
  ship.invulnerableUntil = state.time + 0.6;
  state.shake = Math.min(14, state.shake + 6);
  if (cause) state.lastDamage = cause;
}

function collidePlanets(state, dt) {
  const ship = state.ship;
  for (const planet of state.world.planets) {
    const dx = ship.x - planet.x;
    const dy = ship.y - planet.y;
    const dist = Math.hypot(dx, dy);
    const minDist = planet.radius + SHIP.radius;
    if (dist < minDist && dist > 0.01) {
      const speed = Math.hypot(ship.vx, ship.vy);
      const nx = dx / dist;
      const ny = dy / dist;
      // Push out and bounce, with a speed-dependent hull cost.
      ship.x = planet.x + nx * minDist;
      ship.y = planet.y + ny * minDist;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.6 * into * nx;
        ship.vy -= 1.6 * into * ny;
        if (speed > 170 && state.time > ship.invulnerableUntil) {
          damageHull(state, (speed - 170) * 0.12, `hard landing on ${planet.name}`);
        }
      }
    }
  }
}

function collideAsteroids(state, dt) {
  const ship = state.ship;
  for (const rock of state.world.asteroids) {
    if (!rock.alive) continue;
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const dist = Math.hypot(dx, dy);
    if (dist < rock.r + SHIP.radius) {
      const speed = Math.hypot(ship.vx, ship.vy);
      rock.alive = false;
      state.ore += 3;
      state.particles.push({
        kind: 'burst', x: rock.x, y: rock.y, age: 0, life: 0.5, size: rock.r,
      });
      if (speed > 60 && state.time > ship.invulnerableUntil) {
        damageHull(state, 12, 'asteroid strike');
      }
    }
    rock.rot += rock.spin * dt;
  }
}

function dockAtStation(state, dt) {
  const ship = state.ship;
  const st = state.world.station;
  const dist = Math.hypot(ship.x - st.x, ship.y - st.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  // Slow and close = docked: refuel, patch hull, and — with the beacon —
  // complete the mission.
  if (dist < SCAN.stationDockRadius && speed < 90) {
    state.docked = true;
    ship.fuel = Math.min(SHIP.startFuel, ship.fuel + 40 * dt);
    ship.hull = Math.min(SHIP.startHull, ship.hull + 12 * dt);
    if (state.beaconRecovered && !state.objectives.find((o) => o.id === 'return').done) {
      completeObjective(state, 'return');
      state.mode = 'complete';
      state.completedAt = state.time;
    }
  } else {
    state.docked = false;
  }
}

export function completeObjective(state, id) {
  const objective = state.objectives.find((o) => o.id === id);
  if (objective) objective.done = true;
}
