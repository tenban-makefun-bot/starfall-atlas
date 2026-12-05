// input.js — keyboard and mouse, nothing else.
// One job: translate browser events into the game's input state
// (thrust / turn / brake / scan / map / pause) and a click position
// the game can act on. No game logic lives here.

export function createInput() {
  return {
    thrust: false,
    left: false,
    right: false,
    brake: false,
    scanPressed: false, // edge-triggered: consumed by the game loop
    mapPressed: false,
    pausePressed: false,
    confirmPressed: false,
    mouseX: 0,
    mouseY: 0,
    mouseClicked: false, // edge-triggered, with world coords attached
    clickWorldX: 0,
    clickWorldY: 0,
  };
}

const KEYMAP = {
  KeyW: 'thrust', ArrowUp: 'thrust',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyS: 'brake', ArrowDown: 'brake',
};

export function bindInput(input, canvas, toWorld) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const action = KEYMAP[event.code];
    if (action) {
      input[action] = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyE') input.scanPressed = true;
    if (event.code === 'KeyM') input.mapPressed = true;
    if (event.code === 'KeyP' || event.code === 'Escape') input.pausePressed = true;
    if (event.code === 'Enter' || event.code === 'Space') input.confirmPressed = true;
    if (event.code === 'KeyR') input.confirmPressed = true;
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (action) input[action] = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
    const world = toWorld(input.mouseX, input.mouseY);
    input.clickWorldX = world.x;
    input.clickWorldY = world.y;
    input.mouseClicked = true;
  });
  // Losing focus must never leave a key stuck on.
  window.addEventListener('blur', () => {
    input.thrust = false;
    input.left = false;
    input.right = false;
    input.brake = false;
  });
}

export function consumeEdges(input) {
  input.scanPressed = false;
  input.mapPressed = false;
  input.pausePressed = false;
  input.confirmPressed = false;
  input.mouseClicked = false;
}
