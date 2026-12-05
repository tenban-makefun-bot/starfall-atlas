// config.js — tuning constants and the Veridian Reach sector definition.
// One job: every number the game balances on lives here, so a balance
// change never touches physics, rendering or scanning code.

export const WORLD_WIDTH = 4200;
export const WORLD_HEIGHT = 3000;

export const SHIP = {
  radius: 14,
  thrustAccel: 300, // px / s^2 while the main engine burns
  turnRate: 3.4, // rad / s
  brakeAccel: 220, // px / s^2
  drag: 0.12, // 1 / s velocity damping in open space
  maxSpeed: 430,
  fuelBurnPerSecond: 6, // thrusting
  brakeFuelPerSecond: 2,
  scanFuelCost: 2,
  startFuel: 100,
  startHull: 100,
};

export const STAR = {
  x: 2100,
  y: 1500,
  radius: 92,
  gravity: 52000, // pull strength; falls off with distance squared
  burnRadius: 150, // inside this, hull takes heat damage
  burnPerSecond: 6,
};

export const SCAN = {
  range: 230, // px from a planet's centre (planet radius + margin)
  channelSeconds: 1.2,
  stationDockRadius: 150,
};

export const NEBULA_SLOW = 0.55; // speed multiplier inside a nebula cloud

// The nine survey targets. Positions are hand-placed for good map
// composition (a spread that rewards long routes) and fixed, so every
// run of the same seed shows the same Reach.
export const PLANETS = [
  {
    id: 'thessa', name: 'Thessa', kind: 'Ice world',
    x: 950, y: 700, radius: 64,
    sea: '#bfe6f2', land: '#7fb8cc', deep: '#3d7f99',
    ring: false, resource: { type: 'fuel', amount: 25, label: '+25 FUEL (melted ice)' },
    flavour: 'Cryovolcanoes vent methane across a frozen nitrogen sea.',
  },
  {
    id: 'varkesh', name: 'Varkesh', kind: 'Volcanic world',
    x: 1500, y: 430, radius: 58,
    sea: '#e8632c', land: '#8a2f14', deep: '#3d1408',
    ring: false, resource: { type: 'ore', amount: 40, label: '+40 ORE (obsidian flows)' },
    flavour: 'Lava rivers braid the night side; the crust never quite sets.',
  },
  {
    id: 'aurelia', name: 'Aurelia', kind: 'Ocean world',
    x: 2100, y: 820, radius: 72,
    sea: '#2f7fc9', land: '#3fae7a', deep: '#123f6e',
    ring: false, resource: { type: 'data', amount: 120, label: '+120 DATA (tide-locked biosignatures)' },
    flavour: 'One ocean, no land above a metre — and something sings below.',
  },
  {
    id: 'kargath', name: 'Kargath', kind: 'Desert world',
    x: 2650, y: 1400, radius: 66,
    sea: '#d9a45b', land: '#a8763a', deep: '#5e3d1c',
    ring: false, resource: { type: 'ore', amount: 35, label: '+35 ORE (dune-buried alloys)' },
    flavour: 'Glass dunes from an ancient impact; the wind still sorts them.',
  },
  {
    id: 'halcyon', name: 'Halcyon', kind: 'Ringed gas giant',
    x: 3350, y: 700, radius: 112,
    sea: '#e8c98a', land: '#c98f4e', deep: '#7a4a22',
    ring: true, resource: { type: 'data', amount: 150, label: '+150 DATA (storm-system telemetry)' },
    flavour: 'A storm wider than Thessa has raged here for three centuries.',
  },
  {
    id: 'nadir', name: 'Nadir', kind: 'Barren rock',
    x: 3650, y: 1900, radius: 52,
    sea: '#9a9a92', land: '#6e6e66', deep: '#3a3a36',
    ring: false, resource: { type: 'ore', amount: 30, label: '+30 ORE (nickel-iron regolith)' },
    flavour: 'Crater on crater. Nothing lives here; everything is recorded.',
  },
  {
    id: 'solenne', name: 'Solenne', kind: 'Verdant world',
    x: 2900, y: 2350, radius: 70,
    sea: '#2fae6e', land: '#1d7a4c', deep: '#0d4a2c',
    ring: false, resource: { type: 'data', amount: 130, label: '+130 DATA (canopy bio-acoustics)' },
    flavour: 'A single forest covers the equator; its canopy hums at dawn.',
  },
  {
    id: 'orpheus', name: 'Orpheus', kind: 'Crystal world',
    x: 1700, y: 2150, radius: 56,
    sea: '#b48ae0', land: '#7a4fc0', deep: '#3d2270',
    ring: false, resource: { type: 'artifact', amount: 1, label: '+1 ARTIFACT (resonant crystal)' },
    flavour: 'The whole crust is one lattice. It rings when the star flares.',
  },
  {
    id: 'terminus', name: 'Terminus', kind: 'Rogue iceball',
    x: 3900, y: 2650, radius: 48,
    sea: '#cfe0ea', land: '#8fa8ba', deep: '#4a6a80',
    ring: false, resource: { type: 'data', amount: 90, label: '+90 DATA (deep-field telemetry)' },
    flavour: 'No star claims it. Its ice remembers a sun that died.',
  },
];

export const STATION = { x: 420, y: 1500, radius: 46, name: 'Meridian Gate' };
export const DERELICT = { x: 3450, y: 2550, radius: 40, name: 'Wayfarer' };

export const ANOMALIES = [
  { name: 'Cryovolcano field', bonus: 60 },
  { name: 'Ancient ruins', bonus: 80 },
  { name: 'Magnetar shard', bonus: 70 },
  { name: 'Living reef', bonus: 90 },
  { name: 'Gravity lens', bonus: 50 },
  { name: 'Silent monolith', bonus: 100 },
];

export const OBJECTIVES = [
  { id: 'survey', label: 'Survey 5 planets', target: 5 },
  { id: 'beacon', label: 'Recover the lost beacon', target: 1 },
  { id: 'return', label: 'Return to Meridian Gate', target: 1 },
];

export const SHOT_SEED = 1;
