// main.js — boot and the game loop.
// One job: own the state, wire input to updates, and run the fixed
// timestep loop. Everything else lives in its own file.

import { SHOT_SEED, STATION } from './config.js';
import { generateSector } from './world.js';
import { createShip, updateShip } from './ship.js';
import { bindInput, consumeEdges, createInput } from './input.js';
import { nearestScannable, startScan, updatePulses, updateScan } from './scan.js';
import { addLog, createObjectives } from './log.js';
import { ensureAudio, playDiscoveryChime, playDock, playScanPing, playThud, setThrustHum } from './audio.js';
import { render } from './render.js';
import { runShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : (Date.now() % 100000) + 1;

const view = { width: window.innerWidth, height: window.innerHeight };

function createState() {
  const world = generateSector(seed);
  return {
    mode: 'title',
    time: 0,
    world,
    ship: createShip(STATION.x + 140, STATION.y),
    camera: { x: 0, y: 0 },
    input: createInput(),
    log: [],
    objectives: createObjectives(),
    data: 0,
    ore: 0,
    artifacts: 0,
    scans: 0,
    scan: null,
    scanTarget: null,
    pulses: [],
    particles: [],
    banner: null,
    mapOpen: false,
    docked: false,
    beaconRecovered: false,
    completedAt: null,
    lastDamage: null,
    shake: 0,
    frozen: false,
    shotMode: false,
  };
}

const state = createState();

function resize() {
  view.width = window.innerWidth;
  view.height = window.innerHeight;
  canvas.width = view.width;
  canvas.height = view.height;
}
window.addEventListener('resize', resize);
resize();

function toWorld(sx, sy) {
  return { x: sx + state.camera.x, y: sy + state.camera.y };
}
bindInput(state.input, canvas, toWorld);

function updateCamera() {
  const ship = state.ship;
  const tx = Math.max(0, Math.min(4200 - view.width, ship.x - view.width / 2));
  const ty = Math.max(0, Math.min(3000 - view.height, ship.y - view.height / 2));
  // Smooth follow; snap when the camera is far off (first frame).
  if (Math.abs(state.camera.x - tx) > view.width) state.camera.x = tx;
  else state.camera.x += (tx - state.camera.x) * 0.08;
  if (Math.abs(state.camera.y - ty) > view.height) state.camera.y = ty;
  else state.camera.y += (ty - state.camera.y) * 0.08;
}

function handleEdges() {
  const input = state.input;
  if (state.mode === 'title' && (input.confirmPressed || input.mouseClicked)) {
    ensureAudio();
    state.mode = 'playing';
    addLog(state, 'Departed Meridian Gate. Survey the Reach.');
  } else if ((state.mode === 'gameover' || state.mode === 'complete') && input.confirmPressed) {
    restart();
  } else if (state.mode === 'playing') {
    if (input.mapPressed) state.mapOpen = !state.mapOpen;
    if (input.pausePressed) state.mode = 'paused';
    if (input.scanPressed && !state.scan) {
      const found = nearestScannable(state);
      if (found) {
        if (startScan(state, found)) playScanPing();
      }
    }
    if (input.mouseClicked) {
      const found = nearestScannable(state);
      if (found && !state.scan) {
        if (startScan(state, found)) playScanPing();
      }
    }
  } else if (state.mode === 'paused' && input.pausePressed) {
    state.mode = 'playing';
  }
  consumeEdges(input);
}

function restart() {
  const fresh = createState();
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
  state.mode = 'playing';
}

const STEP = 1 / 60;
let accumulator = 0;
let last = performance.now();

function tick(now) {
  requestAnimationFrame(tick);
  if (state.frozen) {
    render(ctx, state, view);
    return;
  }
  const frame = Math.min(0.1, (now - last) / 1000);
  last = now;
  accumulator += frame;
  let steps = 0;
  while (accumulator >= STEP && steps < 5) {
    step(STEP);
    accumulator -= STEP;
    steps++;
  }
  if (steps === 5) accumulator = 0;
  render(ctx, state, view);
}

function step(dt) {
  handleEdges();
  if (state.mode === 'playing') {
    const wasDocked = state.docked;
    const hullBefore = state.ship.hull;
    updateShip(state, state.input, dt);
    updateScan(state, dt);
    state.scanTarget = state.scan ? null : nearestScannable(state);
    state.time += dt;
    if (state.banner && state.banner.age < dt && state.banner.title.includes('SURVEYED')) {
      playDiscoveryChime();
    }
    if (state.docked && !wasDocked) playDock();
    if (state.ship.hull < hullBefore) playThud();
    setThrustHum(state.ship.thrusting && state.ship.fuel > 0);
    updateCamera();
  }
  updatePulses(state, dt);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
}

// Screenshot mode: build the composed frame once, render it, freeze.
// The page is then a still image of the game — exactly what the
// screenshot captures.
if (shotName) {
  state.mode = 'playing';
  runShot(state, shotName, view);
  render(ctx, state, view);
  document.title = `Starfall Atlas — shot ${shotName}`;
} else {
  updateCamera();
  render(ctx, state, view);
  requestAnimationFrame(tick);
}
