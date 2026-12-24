"use strict";

/**
 * Soundboard-Fret Pyrometer
 * Initial project scaffold: responsive canvas, centralized state,
 * input listeners, requestAnimationFrame loop, and title screen.
 */

const GAME_STATES = Object.freeze({
  TITLE: "TITLE",
  PLAYING: "PLAYING",
});

// Centralized game state
const gameState = {
  screen: GAME_STATES.TITLE,
  elapsedTime: 0,
  lastTimestamp: 0,
  canvasWidth: 0,
  canvasHeight: 0,
  dpr: 1,
  input: {
    keys: new Set(),
    mouse: {
      x: 0,
      y: 0,
      isDown: false,
      inside: false,
    },
  },
  // Ambient background embers for initial visual feel
  embers: [],
};

// DOM references
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const titleOverlay = document.getElementById("titleOverlay");
const startButton = document.getElementById("startButton");
const hudOverlay = document.getElementById("hudOverlay");
const menuButton = document.getElementById("menuButton");

/**
 * Resizes the canvas to match the viewport while honoring devicePixelRatio.
 */
function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  gameState.dpr = Math.min(window.devicePixelRatio || 1, 2);
  gameState.canvasWidth = Math.max(1, Math.floor(rect.width));
  gameState.canvasHeight = Math.max(1, Math.floor(rect.height));

  canvas.width = Math.floor(gameState.canvasWidth * gameState.dpr);
  canvas.height = Math.floor(gameState.canvasHeight * gameState.dpr);

  ctx.setTransform(gameState.dpr, 0, 0, gameState.dpr, 0, 0);
}

/**
 * Seeds simple ambient ember particles for the canvas backdrop.
 */
function initEmbers(count = 28) {
  gameState.embers = Array.from({ length: count }, () => ({
    x: Math.random() * gameState.canvasWidth,
    y: Math.random() * gameState.canvasHeight,
    radius: 1 + Math.random() * 2.5,
    speedY: 14 + Math.random() * 26,
    driftX: (Math.random() - 0.5) * 16,
    alpha: 0.25 + Math.random() * 0.55,
  }));
}

/**
 * Transitions the centralized game state between screens.
 */
function setScreen(nextScreen) {
  gameState.screen = nextScreen;

  const isTitle = nextScreen === GAME_STATES.TITLE;
  titleOverlay.classList.toggle("hidden", !isTitle);
  hudOverlay.classList.toggle("hidden", isTitle);
  hudOverlay.setAttribute("aria-hidden", String(isTitle));
}

/**
 * Attaches keyboard, mouse, resize, and UI button listeners.
 */
function bindEvents() {
  window.addEventListener("resize", resizeCanvas);

  window.addEventListener("keydown", (event) => {
    gameState.input.keys.add(event.code);

    if (event.code === "Escape" && gameState.screen === GAME_STATES.PLAYING) {
      setScreen(GAME_STATES.TITLE);
    }
  });

  window.addEventListener("keyup", (event) => {
    gameState.input.keys.delete(event.code);
  });

  canvas.addEventListener("mousemove", (event) => {
    const rect = canvas.getBoundingClientRect();
    gameState.input.mouse.x = event.clientX - rect.left;
    gameState.input.mouse.y = event.clientY - rect.top;
    gameState.input.mouse.inside = true;
  });

  canvas.addEventListener("mousedown", () => {
    gameState.input.mouse.isDown = true;
  });

  window.addEventListener("mouseup", () => {
    gameState.input.mouse.isDown = false;
  });

  canvas.addEventListener("mouseleave", () => {
    gameState.input.mouse.inside = false;
  });

  startButton.addEventListener("click", () => {
    setScreen(GAME_STATES.PLAYING);
  });

  menuButton.addEventListener("click", () => {
    setScreen(GAME_STATES.TITLE);
  });
}

/**
 * Updates simulation state each frame.
 */
function update(dt) {
  gameState.elapsedTime += dt;

  const { canvasWidth, canvasHeight, embers } = gameState;
  for (const ember of embers) {
    ember.y -= ember.speedY * dt;
    ember.x += Math.sin(gameState.elapsedTime + ember.radius) * ember.driftX * dt;

    if (ember.y < -10) {
      ember.y = canvasHeight + 10;
      ember.x = Math.random() * canvasWidth;
    }
    if (ember.x < -10) ember.x = canvasWidth + 10;
    if (ember.x > canvasWidth + 10) ember.x = -10;
  }
}

/**
 * Draws the fantasy backdrop and ambient embers.
 */
function renderBackground() {
  const { canvasWidth: w, canvasHeight: h, embers } = gameState;

  const gradient = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
  gradient.addColorStop(0, "#2d1d2e");
  gradient.addColorStop(0.55, "#19111f");
  gradient.addColorStop(1, "#0d0911");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);

  // Subtle decorative horizontal fret lines
  ctx.strokeStyle = "rgba(201, 151, 70, 0.12)";
  ctx.lineWidth = 1;
  const lineCount = 6;
  for (let i = 1; i <= lineCount; i++) {
    const y = (h / (lineCount + 1)) * i;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  for (const ember of embers) {
    ctx.beginPath();
    ctx.arc(ember.x, ember.y, ember.radius, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 168, 76, ${ember.alpha})`;
    ctx.fill();
  }
}

/**
 * Draws the placeholder active game screen (no complete gameplay yet).
 */
function renderPlayingPlaceholder() {
  const { canvasWidth: w, canvasHeight: h, input, elapsedTime } = gameState;
  const pulse = 0.8 + Math.sin(elapsedTime * 3) * 0.2;

  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#f6eedc";
  ctx.font = "600 24px Georgia, serif";
  ctx.fillText("Soundboard-Fret Pyrometer", w * 0.5, h * 0.46);

  ctx.fillStyle = `rgba(255, 174, 82, ${pulse})`;
  ctx.font = "15px system-ui, sans-serif";
  ctx.fillText("Game loop active — ready for gameplay systems", w * 0.5, h * 0.52);

  if (input.keys.size > 0) {
    const activeKeys = Array.from(input.keys).join(", ");
    ctx.fillStyle = "rgba(194, 179, 156, 0.85)";
    ctx.font = "13px monospace";
    ctx.fillText(`Keys: ${activeKeys}`, w * 0.5, h * 0.58);
  }

  if (input.mouse.inside) {
    ctx.beginPath();
    ctx.arc(input.mouse.x, input.mouse.y, input.mouse.isDown ? 14 : 9, 0, Math.PI * 2);
    ctx.strokeStyle = input.mouse.isDown ? "#ffae52" : "rgba(246, 238, 220, 0.6)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Renders the current frame based on the active game state.
 */
function render() {
  renderBackground();

  if (gameState.screen === GAME_STATES.PLAYING) {
    renderPlayingPlaceholder();
  }
}

/**
 * Main game loop driven by requestAnimationFrame.
 */
function gameLoop(timestamp) {
  if (!gameState.lastTimestamp) {
    gameState.lastTimestamp = timestamp;
  }

  const dt = Math.min((timestamp - gameState.lastTimestamp) / 1000, 0.05);
  gameState.lastTimestamp = timestamp;

  update(dt);
  render();

  window.requestAnimationFrame(gameLoop);
}

/**
 * Initializes the application.
 */
function init() {
  resizeCanvas();
  initEmbers();
  bindEvents();
  setScreen(GAME_STATES.TITLE);
  window.requestAnimationFrame(gameLoop);
}

init();
