// world.js — builds the Veridian Reach sector from a seed.
// One job: turn a seed into the fixed contents of the map — starfield,
// planets (with their anomalies and surface marks), asteroid belts,
// nebulae, the derelict and the home station. Nothing here moves;
// ship.js owns motion.

import { ANOMALIES, DERELICT, NEBULA_SLOW, PLANETS, STATION, STAR, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { chance, hashString, mulberry32, pick, range } from './random.js';

export function generateSector(seed) {
  const rng = mulberry32(seed);

  // Three parallax star layers: far (slow), mid, near (fast + brighter).
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [420, 240, 110][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng() * WORLD_WIDTH,
        y: rng() * WORLD_HEIGHT,
        layer,
        size: range(rng, 0.6, 1.4 + layer * 0.7),
        twinkle: range(rng, 0, Math.PI * 2),
      });
    }
  }

  const planets = PLANETS.map((def) => {
    const prng = mulberry32(hashString(def.id) ^ seed);
    const anomaly = chance(prng, 0.55) ? pick(prng, ANOMALIES) : null;
    // Surface marks: craters / storms / ice caps, seeded per planet.
    const marks = [];
    const markCount = def.kind === 'Ringed gas giant' ? 5 : 7;
    for (let i = 0; i < markCount; i++) {
      marks.push({
        angle: prng() * Math.PI * 2,
        dist: range(prng, 0.15, 0.8),
        r: range(prng, 0.06, 0.2),
      });
    }
    return {
      ...def,
      anomaly,
      marks,
      surveyed: false,
      discoveredAt: null,
    };
  });

  // Two asteroid belts: one between Thessa and Aurelia, one past Nadir.
  const asteroids = [];
  const belts = [
    { cx: 1750, cy: 1150, rx: 420, ry: 180, count: 46 },
    { cx: 3300, cy: 2150, rx: 380, ry: 160, count: 38 },
    { cx: 3050, cy: 1280, rx: 260, ry: 130, count: 20 },
  ];
  for (const belt of belts) {
    for (let i = 0; i < belt.count; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng());
      asteroids.push({
        x: belt.cx + Math.cos(a) * belt.rx * d,
        y: belt.cy + Math.sin(a) * belt.ry * d,
        r: range(rng, 6, 18),
        rot: rng() * Math.PI * 2,
        spin: range(rng, -0.4, 0.4),
        alive: true,
      });
    }
  }

  const nebulae = [
    { x: 1300, y: 1900, r: 420, hue: '88, 60, 160' },
    { x: 3000, y: 1100, r: 380, hue: '30, 110, 150' },
    { x: 800, y: 2600, r: 340, hue: '160, 60, 90' },
  ];

  return {
    seed,
    stars,
    planets,
    asteroids,
    nebulae,
    station: { ...STATION, name: STATION.name },
    derelict: { ...DERELICT, name: DERELICT.name, beaconRecovered: false },
    star: { ...STAR },
    nebulaSlow: NEBULA_SLOW,
  };
}

export function planetById(world, id) {
  return world.planets.find((p) => p.id === id);
}

export function surveyedCount(world) {
  return world.planets.filter((p) => p.surveyed).length;
}

export function insideNebula(world, x, y) {
  return world.nebulae.some((n) => {
    const dx = x - n.x;
    const dy = y - n.y;
    return dx * dx + dy * dy < n.r * n.r;
  });
}
