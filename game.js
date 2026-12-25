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
  // Interactive soundboard-fret pyrometer machines
  machines: [],
  selectedMachineId: null,
  hoveredMachineId: null,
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
  layoutMachines();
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

    if (gameState.screen !== GAME_STATES.PLAYING) return;

    if (event.code === "Escape") {
      setScreen(GAME_STATES.TITLE);
      return;
    }

    if (event.code === "Digit1") selectMachineByIndex(0);
    if (event.code === "Digit2") selectMachineByIndex(1);
    if (event.code === "Digit3") selectMachineByIndex(2);

    if (event.code === "Tab") {
      event.preventDefault();
      cycleSelectedMachine();
    }

    const selected = getSelectedMachine();
    if (!selected) return;

    if (event.code === "ArrowLeft" || event.code === "KeyA") {
      adjustMachineFret(selected, -1);
    } else if (event.code === "ArrowRight" || event.code === "KeyD") {
      adjustMachineFret(selected, 1);
    } else if (event.code === "Space" || event.code === "Enter") {
      event.preventDefault();
      selected.isActive = !selected.isActive;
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

    if (gameState.screen === GAME_STATES.PLAYING) {
      let hovered = null;
      for (const m of gameState.machines) {
        if (pointInRect(gameState.input.mouse.x, gameState.input.mouse.y, m.bounds)) {
          hovered = m.id;
          break;
        }
      }
      gameState.hoveredMachineId = hovered;
    }
  });

  canvas.addEventListener("mousedown", (event) => {
    gameState.input.mouse.isDown = true;
    const rect = canvas.getBoundingClientRect();
    handleCanvasClick(event.clientX - rect.left, event.clientY - rect.top);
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
 * Draws a faceted glowing crystal cluster with a soft radial aura.
 */
function drawCrystalCluster(x, y, scale, color, t, phase = 0) {
  const glowPulse = 0.78 + Math.sin(t * 2.2 + phase) * 0.22;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Soft aura
  const aura = ctx.createRadialGradient(0, -14, 2, 0, -14, 34);
  aura.addColorStop(0, `rgba(${color}, ${0.38 * glowPulse})`);
  aura.addColorStop(1, `rgba(${color}, 0)`);
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -14, 34, 0, Math.PI * 2);
  ctx.fill();

  const shards = [
    { dx: -9, h: 20, w: 7, tilt: -0.32, shade: 0.78 },
    { dx: 8, h: 18, w: 7, tilt: 0.3, shade: 0.72 },
    { dx: 0, h: 30, w: 9, tilt: 0.04, shade: 1 },
  ];

  for (const s of shards) {
    ctx.save();
    ctx.translate(s.dx, 0);
    ctx.rotate(s.tilt);

    ctx.beginPath();
    ctx.moveTo(-s.w, 0);
    ctx.lineTo(-s.w * 0.55, -s.h * 0.75);
    ctx.lineTo(0, -s.h);
    ctx.lineTo(s.w * 0.6, -s.h * 0.72);
    ctx.lineTo(s.w, 0);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, -s.h, 0, 0);
    grad.addColorStop(0, `rgba(255, 250, 240, ${0.95 * s.shade})`);
    grad.addColorStop(0.4, `rgba(${color}, ${0.9 * s.shade})`);
    grad.addColorStop(1, `rgba(${color}, ${0.35 * s.shade})`);
    ctx.fillStyle = grad;
    ctx.fill();

    // Inner facet highlight
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.35 * s.shade})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -s.h);
    ctx.lineTo(-s.w * 0.15, 0);
    ctx.stroke();

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws a carved wooden workshop bench.
 */
function drawWoodenBench(x, y, width, height) {
  ctx.save();
  ctx.translate(x, y);

  // Drop shadow on floor
  ctx.fillStyle = "rgba(6, 4, 10, 0.45)";
  ctx.beginPath();
  ctx.ellipse(width * 0.5, height + 6, width * 0.52, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  const legW = Math.max(8, width * 0.065);
  const legPositions = [width * 0.08, width - width * 0.08 - legW];
  ctx.fillStyle = "#2b1912";
  for (const lx of legPositions) {
    ctx.fillRect(lx, 12, legW, height - 10);
    ctx.fillStyle = "#3f261b";
    ctx.fillRect(lx, 12, legW * 0.35, height - 10);
    ctx.fillStyle = "#2b1912";
  }

  // Lower stretcher beam
  ctx.fillStyle = "#311d14";
  ctx.fillRect(width * 0.08, height - 18, width * 0.84, 7);

  // Apron beneath tabletop
  ctx.fillStyle = "#3c2318";
  ctx.fillRect(width * 0.04, 10, width * 0.92, 12);

  // Brass corner brackets
  ctx.fillStyle = "#b8863d";
  ctx.fillRect(width * 0.06, 12, 10, 8);
  ctx.fillRect(width * 0.94 - 10, 12, 10, 8);

  // Tabletop surface
  const topGrad = ctx.createLinearGradient(0, -6, 0, 12);
  topGrad.addColorStop(0, "#754b32");
  topGrad.addColorStop(0.5, "#593622");
  topGrad.addColorStop(1, "#3b2215");
  ctx.fillStyle = topGrad;
  ctx.beginPath();
  ctx.roundRect(0, -2, width, 14, 4);
  ctx.fill();

  // Rim highlight
  ctx.strokeStyle = "rgba(255, 204, 138, 0.25)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.lineTo(width - 4, 0);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws a magical kiln station with glowing ember hearth and pyrometer dial.
 */
function drawMagicalKiln(x, y, scale, t, phase = 0) {
  const pulse = 0.85 + Math.sin(t * 3.1 + phase) * 0.15;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Warm floor glow
  const floorGlow = ctx.createRadialGradient(0, 62, 6, 0, 62, 85);
  floorGlow.addColorStop(0, `rgba(255, 130, 52, ${0.28 * pulse})`);
  floorGlow.addColorStop(1, "rgba(255, 130, 52, 0)");
  ctx.fillStyle = floorGlow;
  ctx.beginPath();
  ctx.ellipse(0, 62, 85, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Chimney stack
  ctx.fillStyle = "#2b2430";
  ctx.fillRect(-16, -78, 32, 48);
  ctx.fillStyle = "#3c3242";
  ctx.fillRect(-20, -82, 40, 8);
  ctx.fillStyle = "#b8863d";
  ctx.fillRect(-18, -58, 36, 4);

  // Domed stone body
  const domeGrad = ctx.createLinearGradient(-46, -38, 46, 56);
  domeGrad.addColorStop(0, "#4a3e52");
  domeGrad.addColorStop(0.5, "#2f2636");
  domeGrad.addColorStop(1, "#1e1724");
  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.moveTo(-48, 56);
  ctx.lineTo(-48, 4);
  ctx.arc(0, 4, 48, Math.PI, 0, false);
  ctx.lineTo(48, 56);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(201, 151, 70, 0.45)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Stone base plinth
  ctx.fillStyle = "#241c29";
  ctx.fillRect(-54, 52, 108, 12);

  // Glowing arch hearth
  const hearthGrad = ctx.createRadialGradient(0, 34, 4, 0, 34, 32);
  hearthGrad.addColorStop(0, `rgba(255, 232, 156, ${0.98 * pulse})`);
  hearthGrad.addColorStop(0.45, `rgba(232, 108, 48, ${0.92 * pulse})`);
  hearthGrad.addColorStop(1, "rgba(110, 28, 22, 0.95)");
  ctx.fillStyle = hearthGrad;
  ctx.beginPath();
  ctx.moveTo(-22, 52);
  ctx.lineTo(-22, 24);
  ctx.arc(0, 24, 22, Math.PI, 0, false);
  ctx.lineTo(22, 52);
  ctx.closePath();
  ctx.fill();

  // Iron grate bars
  ctx.strokeStyle = "rgba(28, 18, 22, 0.72)";
  ctx.lineWidth = 2.5;
  for (const bx of [-10, 0, 10]) {
    ctx.beginPath();
    ctx.moveTo(bx, 10);
    ctx.lineTo(bx, 52);
    ctx.stroke();
  }

  // Brass pyrometer dial above hearth
  ctx.fillStyle = "#19121e";
  ctx.beginPath();
  ctx.arc(0, -14, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#c99746";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Animated dial needle
  const angle = -Math.PI * 0.75 + (0.55 + Math.sin(t * 1.4 + phase) * 0.25) * Math.PI * 1.5;
  ctx.strokeStyle = "#ffae52";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(Math.cos(angle) * 10, -14 + Math.sin(angle) * 10);
  ctx.stroke();

  // Center pin
  ctx.fillStyle = "#f6eedc";
  ctx.beginPath();
  ctx.arc(0, -14, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a decorative musical instrument (lute, harp, or viol).
 */
function drawInstrument(type, x, y, scale = 1, rotation = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(scale, scale);

  if (type === "lute") {
    // Neck
    ctx.fillStyle = "#3e2418";
    ctx.fillRect(-3.5, -52, 7, 36);
    // Pegbox
    ctx.fillStyle = "#2b1810";
    ctx.fillRect(-5, -60, 10, 10);
    // Pear body
    const bodyGrad = ctx.createRadialGradient(-4, -2, 3, 0, 2, 22);
    bodyGrad.addColorStop(0, "#c8874a");
    bodyGrad.addColorStop(1, "#6b3c1f");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 2, 16, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    // Soundhole
    ctx.fillStyle = "#22130c";
    ctx.beginPath();
    ctx.arc(0, -2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d9a959";
    ctx.lineWidth = 1;
    ctx.stroke();
    // Strings
    ctx.strokeStyle = "rgba(246, 238, 220, 0.5)";
    ctx.lineWidth = 0.7;
    for (const sx of [-2, 0, 2]) {
      ctx.beginPath();
      ctx.moveTo(sx, -50);
      ctx.lineTo(sx, 14);
      ctx.stroke();
    }
  } else if (type === "harp") {
    // Frame
    ctx.strokeStyle = "#c99746";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-14, 24);
    ctx.lineTo(-14, -26);
    ctx.bezierCurveTo(-4, -36, 14, -28, 18, -14);
    ctx.lineTo(14, 24);
    ctx.closePath();
    ctx.stroke();
    // Strings
    ctx.strokeStyle = "rgba(246, 238, 220, 0.55)";
    ctx.lineWidth = 0.9;
    for (let i = -8; i <= 10; i += 4.5) {
      ctx.beginPath();
      ctx.moveTo(i, 21);
      ctx.lineTo(i, -22 + (i + 8) * 0.25);
      ctx.stroke();
    }
    // Base
    ctx.fillStyle = "#5a3721";
    ctx.fillRect(-18, 22, 36, 6);
  }

  ctx.restore();
}

/**
 * Draws fantasy acoustic machinery: rotating brass gearwheel and tuning fork.
 */
function drawFantasyMachinery(x, y, scale, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Large gear
  ctx.save();
  ctx.rotate(t * 0.35);
  ctx.fillStyle = "#8a622a";
  ctx.strokeStyle = "#c99746";
  ctx.lineWidth = 1.5;
  const teeth = 10;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const r = i % 2 === 0 ? 22 : 17;
    const a = (i * Math.PI) / teeth;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#19111f";
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Secondary meshing gear
  ctx.save();
  ctx.translate(28, -14);
  ctx.rotate(-t * 0.52 + 0.2);
  ctx.fillStyle = "#6e4d22";
  ctx.strokeStyle = "#b5863d";
  ctx.lineWidth = 1.2;
  const smallTeeth = 7;
  ctx.beginPath();
  for (let i = 0; i < smallTeeth * 2; i++) {
    const r = i % 2 === 0 ? 13 : 9.5;
    const a = (i * Math.PI) / smallTeeth;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * Draws overhead brass/copper acoustic pipes with joints.
 */
function drawPipeNetwork(w, h) {
  ctx.save();

  const pipeY = h * 0.14;
  const pipeGrad = ctx.createLinearGradient(0, pipeY - 7, 0, pipeY + 7);
  pipeGrad.addColorStop(0, "#d4a45a");
  pipeGrad.addColorStop(0.45, "#7d5628");
  pipeGrad.addColorStop(1, "#3b2613");

  // Main horizontal overhead pipe
  ctx.fillStyle = pipeGrad;
  ctx.fillRect(0, pipeY - 6, w, 12);

  // Left & right vertical drops toward kilns
  ctx.fillRect(w * 0.12 - 5, pipeY, 10, h * 0.38);
  ctx.fillRect(w * 0.88 - 5, pipeY, 10, h * 0.38);

  // Brass pipe flange rings
  ctx.fillStyle = "#c99746";
  for (const fx of [w * 0.12, w * 0.28, w * 0.5, w * 0.72, w * 0.88]) {
    ctx.fillRect(fx - 3, pipeY - 8, 6, 16);
  }

  ctx.restore();
}

/**
 * Draws suspended acoustic strings arcing softly across the upper workshop.
 */
function drawSuspendedStrings(w, h, t) {
  ctx.save();
  const count = 4;
  for (let i = 0; i < count; i++) {
    const startY = h * (0.07 + i * 0.025);
    const sway = Math.sin(t * (1.2 + i * 0.35) + i) * 3;
    ctx.strokeStyle = `rgba(246, 224, 178, ${0.14 + (count - i) * 0.03})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, startY);
    ctx.quadraticCurveTo(w * 0.5, startY + 26 + i * 8 + sway, w, startY);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws the layered stone/timber workshop wall, arched alcoves, and wooden floor.
 */
function drawWorkshopBackdrop(w, h) {
  const floorY = h * 0.74;

  // Far back wall gradient
  const wallGrad = ctx.createLinearGradient(0, 0, 0, floorY);
  wallGrad.addColorStop(0, "#140e19");
  wallGrad.addColorStop(0.55, "#23192a");
  wallGrad.addColorStop(1, "#2f202c");
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, w, floorY);

  // Subtle recessed arches along the back wall
  const archCount = 3;
  const archSpan = w / archCount;
  for (let i = 0; i < archCount; i++) {
    const cx = archSpan * i + archSpan * 0.5;
    const archW = Math.min(archSpan * 0.62, 220);
    const archTop = h * 0.22;

    ctx.fillStyle = "rgba(12, 8, 16, 0.42)";
    ctx.beginPath();
    ctx.moveTo(cx - archW * 0.5, floorY);
    ctx.lineTo(cx - archW * 0.5, archTop + archW * 0.5);
    ctx.arc(cx, archTop + archW * 0.5, archW * 0.5, Math.PI, 0, false);
    ctx.lineTo(cx + archW * 0.5, floorY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(201, 151, 70, 0.14)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Timber wainscot rail separating wall and floor
  ctx.fillStyle = "#3a241b";
  ctx.fillRect(0, floorY - 12, w, 14);
  ctx.strokeStyle = "rgba(201, 151, 70, 0.22)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, floorY - 12);
  ctx.lineTo(w, floorY - 12);
  ctx.stroke();

  // Floorboards
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
  floorGrad.addColorStop(0, "#332018");
  floorGrad.addColorStop(1, "#180f0d");
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, w, h - floorY);

  // Horizontal plank seams
  ctx.strokeStyle = "rgba(10, 6, 8, 0.35)";
  ctx.lineWidth = 1;
  for (let i = 1; i <= 4; i++) {
    const py = floorY + ((h - floorY) / 5) * i;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(w, py);
    ctx.stroke();
  }
}

/**
 * Draws atmospheric warm lighting pools and a subtle framing vignette.
 */
function drawAtmosphericLighting(w, h, t) {
  const flicker = 0.92 + Math.sin(t * 4.2) * 0.08;

  // Overhead central warm lantern wash
  const wash = ctx.createRadialGradient(w * 0.5, h * 0.18, 12, w * 0.5, h * 0.45, Math.max(w, h) * 0.58);
  wash.addColorStop(0, `rgba(255, 198, 120, ${0.14 * flicker})`);
  wash.addColorStop(0.5, "rgba(232, 111, 58, 0.05)");
  wash.addColorStop(1, "rgba(10, 7, 13, 0)");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);

  // Soft edge vignette so the playfield stays clear
  const vignette = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.32, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, "rgba(8, 5, 12, 0.52)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
}

/**
 * Draws the fantasy acoustic workshop environment and ambient embers.
 */
function renderBackground() {
  const { canvasWidth: w, canvasHeight: h, embers, elapsedTime: t } = gameState;
  const floorY = h * 0.74;
  const propScale = Math.max(0.65, Math.min(1.15, Math.min(w / 1000, h / 650)));

  drawWorkshopBackdrop(w, h);
  drawPipeNetwork(w, h);
  drawSuspendedStrings(w, h, t);

  // Background fantasy machinery mounted near upper corners
  drawFantasyMachinery(w * 0.2, h * 0.31, propScale * 0.9, t);
  drawFantasyMachinery(w * 0.8, h * 0.31, propScale * 0.9, -t);

  // Magical kiln stations framing the left & right sides
  drawMagicalKiln(w * 0.12, floorY - 56 * propScale, propScale, t, 0);
  drawMagicalKiln(w * 0.88, floorY - 56 * propScale, propScale, t, 1.9);

  // Wooden workshop benches positioned cleanly along the lower-mid edges
  const benchW = Math.min(220, w * 0.22);
  const benchH = 54 * propScale;
  drawWoodenBench(w * 0.2, floorY - benchH * 0.45, benchW, benchH);
  drawWoodenBench(w * 0.8 - benchW, floorY - benchH * 0.45, benchW, benchH);

  // Musical instruments resting near/on the benches
  drawInstrument("lute", w * 0.2 + benchW * 0.32, floorY - benchH * 0.55 - 12 * propScale, propScale * 0.75, -0.35);
  drawInstrument("harp", w * 0.8 - benchW * 0.3, floorY - benchH * 0.55 - 22 * propScale, propScale * 0.82, 0.08);

  // Glowing crystal clusters flanking the kilns and benches
  drawCrystalCluster(w * 0.06, floorY + 8, propScale * 0.95, "96, 210, 255", t, 0.3);
  drawCrystalCluster(w * 0.94, floorY + 8, propScale * 0.95, "255, 138, 72", t, 1.7);
  drawCrystalCluster(w * 0.2 + benchW * 0.78, floorY - benchH * 0.48, propScale * 0.62, "148, 226, 255", t, 2.5);
  drawCrystalCluster(w * 0.8 - benchW * 0.78, floorY - benchH * 0.48, propScale * 0.62, "255, 174, 82", t, 0.9);

  // Ambient floating embers
  for (const ember of embers) {
    ctx.beginPath();
    ctx.arc(ember.x, ember.y, ember.radius, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 168, 76, ${ember.alpha})`;
    ctx.fill();
  }

  drawAtmosphericLighting(w, h, t);
}

/**
 * Seeds the three distinct Soundboard-Fret Pyrometer machines.
 */
function initMachines() {
  gameState.machines = [
    {
      id: "aether-lute",
      name: "Aether Lute",
      accentHex: "#5cd2ff",
      accentRgb: "92, 210, 255",
      slot: 0,
      fret: 2,
      minFret: 1,
      maxFret: 7,
      temperature: 140,
      filamentLevel: 2 / 7,
      coreStability: 1,
      isActive: true,
      pulsePhase: 0,
      bounds: { x: 0, y: 0, w: 0, h: 0 },
      controls: {
        minusBtn: { x: 0, y: 0, w: 0, h: 0 },
        plusBtn: { x: 0, y: 0, w: 0, h: 0 },
      },
    },
    {
      id: "hearth-viol",
      name: "Hearth Viol",
      accentHex: "#ffae52",
      accentRgb: "255, 174, 82",
      slot: 1,
      fret: 4,
      minFret: 1,
      maxFret: 7,
      temperature: 280,
      filamentLevel: 4 / 7,
      coreStability: 1,
      isActive: true,
      pulsePhase: 1.4,
      bounds: { x: 0, y: 0, w: 0, h: 0 },
      controls: {
        minusBtn: { x: 0, y: 0, w: 0, h: 0 },
        plusBtn: { x: 0, y: 0, w: 0, h: 0 },
      },
    },
    {
      id: "cinder-harp",
      name: "Cinder Harp",
      accentHex: "#ff6b57",
      accentRgb: "255, 107, 87",
      slot: 2,
      fret: 3,
      minFret: 1,
      maxFret: 7,
      temperature: 210,
      filamentLevel: 3 / 7,
      coreStability: 1,
      isActive: false,
      pulsePhase: 2.8,
      bounds: { x: 0, y: 0, w: 0, h: 0 },
      controls: {
        minusBtn: { x: 0, y: 0, w: 0, h: 0 },
        plusBtn: { x: 0, y: 0, w: 0, h: 0 },
      },
    },
  ];
  gameState.selectedMachineId = gameState.machines[1].id;
}

/**
 * Simple AABB point-in-rectangle collision helper.
 */
function pointInRect(px, py, rect) {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

function getSelectedMachine() {
  return gameState.machines.find((m) => m.id === gameState.selectedMachineId) || null;
}

function selectMachineByIndex(index) {
  const machine = gameState.machines[index];
  if (machine) gameState.selectedMachineId = machine.id;
}

function cycleSelectedMachine() {
  if (gameState.machines.length === 0) return;
  const idx = gameState.machines.findIndex((m) => m.id === gameState.selectedMachineId);
  const next = (idx + 1) % gameState.machines.length;
  gameState.selectedMachineId = gameState.machines[next].id;
}

/**
 * Updates a machine's fret level and simple static temperature display.
 */
function adjustMachineFret(machine, delta) {
  const next = Math.max(machine.minFret, Math.min(machine.maxFret, machine.fret + delta));
  machine.fret = next;
  machine.filamentLevel = next / machine.maxFret;
  machine.temperature = 60 + next * 55;
}

/**
 * Computes responsive collision bounds and control hitboxes for all machines.
 */
function layoutMachines() {
  const { canvasWidth: w, canvasHeight: h } = gameState;
  const floorY = h * 0.74;
  const propScale = Math.max(0.65, Math.min(1.15, Math.min(w / 1000, h / 650)));
  const benchH = 54 * propScale;
  const benchTopY = floorY - benchH * 0.45 - 2;

  const machineW = Math.min(168, Math.max(122, w * 0.165));
  const machineH = Math.min(164, Math.max(126, h * 0.25));
  const centerXs = [w * 0.29, w * 0.5, w * 0.71];

  for (const m of gameState.machines) {
    const x = centerXs[m.slot] - machineW * 0.5;
    const y = benchTopY - machineH + 2;
    m.bounds = { x, y, w: machineW, h: machineH };

    const btnSize = Math.max(20, Math.min(26, machineW * 0.17));
    const btnY = y + machineH - btnSize - 10;
    m.controls.minusBtn = { x: x + 12, y: btnY, w: btnSize, h: btnSize };
    m.controls.plusBtn = { x: x + machineW - btnSize - 12, y: btnY, w: btnSize, h: btnSize };
  }
}

/**
 * Handles mouse click selection and fret button interaction on machines.
 */
function handleCanvasClick(mx, my) {
  if (gameState.screen !== GAME_STATES.PLAYING) return;

  for (const m of gameState.machines) {
    if (pointInRect(mx, my, m.controls.minusBtn)) {
      gameState.selectedMachineId = m.id;
      adjustMachineFret(m, -1);
      return;
    }
    if (pointInRect(mx, my, m.controls.plusBtn)) {
      gameState.selectedMachineId = m.id;
      adjustMachineFret(m, 1);
      return;
    }
    if (pointInRect(mx, my, m.bounds)) {
      if (gameState.selectedMachineId === m.id) {
        m.isActive = !m.isActive;
      } else {
        gameState.selectedMachineId = m.id;
      }
      return;
    }
  }
}

/**
 * Draws a single Soundboard-Fret Pyrometer machine.
 */
function drawPyrometerMachine(m, isHovered, isSelected, t) {
  const { x, y, w, h } = m.bounds;
  const activeFactor = m.isActive ? 1 : 0.28;
  const pulse = 0.85 + Math.sin(t * (2.6 + m.fret * 0.4) + m.pulsePhase) * 0.15;

  ctx.save();

  // Selection / hover highlight halo
  if (isSelected || isHovered) {
    ctx.strokeStyle = isSelected ? m.accentHex : "rgba(246, 238, 220, 0.5)";
    ctx.lineWidth = isSelected ? 3 : 2;
    ctx.shadowColor = isSelected ? m.accentHex : "rgba(255, 255, 255, 0.25)";
    ctx.shadowBlur = isSelected ? 16 : 8;
    ctx.beginPath();
    ctx.roundRect(x - 4, y - 4, w + 8, h + 8, 12);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // Machine chassis (dark lacquered wood + brass frame)
  const bodyGrad = ctx.createLinearGradient(x, y, x, y + h);
  bodyGrad.addColorStop(0, "#3b241d");
  bodyGrad.addColorStop(0.55, "#26171a");
  bodyGrad.addColorStop(1, "#180f14");
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();

  ctx.strokeStyle = isSelected ? "#f6eedc" : "#b8863d";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Top header plate / machine name
  ctx.fillStyle = "#f6eedc";
  ctx.font = `600 ${Math.max(10, Math.min(12, w * 0.08))}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.fillText(m.name, x + w * 0.5, y + 18);

  // Fragile crystal core inside glass dome
  const coreX = x + w * 0.34;
  const coreY = y + h * 0.44;
  const coreR = Math.min(22, w * 0.14);

  const domeGlow = ctx.createRadialGradient(coreX, coreY, 2, coreX, coreY, coreR * 1.5);
  domeGlow.addColorStop(0, `rgba(${m.accentRgb}, ${0.55 * activeFactor * pulse})`);
  domeGlow.addColorStop(1, `rgba(${m.accentRgb}, 0)`);
  ctx.fillStyle = domeGlow;
  ctx.beginPath();
  ctx.arc(coreX, coreY, coreR * 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Glass enclosure ring
  ctx.fillStyle = "rgba(18, 14, 24, 0.8)";
  ctx.beginPath();
  ctx.arc(coreX, coreY, coreR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(218, 232, 245, 0.35)";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Diamond crystal core
  ctx.fillStyle = `rgba(${m.accentRgb}, ${0.9 * activeFactor})`;
  ctx.beginPath();
  ctx.moveTo(coreX, coreY - coreR * 0.65);
  ctx.lineTo(coreX + coreR * 0.46, coreY);
  ctx.lineTo(coreX, coreY + coreR * 0.65);
  ctx.lineTo(coreX - coreR * 0.46, coreY);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = `rgba(255, 255, 255, ${0.55 * activeFactor})`;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Vertical colored filament indicator tube
  const filX = x + w * 0.62;
  const filY = y + 28;
  const filW = 12;
  const filH = h * 0.38;

  ctx.fillStyle = "#120c14";
  ctx.beginPath();
  ctx.roundRect(filX, filY, filW, filH, 6);
  ctx.fill();

  const fillH = filH * m.filamentLevel * activeFactor;
  ctx.fillStyle = `rgba(${m.accentRgb}, ${0.92 * pulse})`;
  ctx.beginPath();
  ctx.roundRect(filX + 2, filY + filH - fillH + 2, filW - 4, Math.max(0, fillH - 4), 4);
  ctx.fill();

  ctx.strokeStyle = "#c99746";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(filX, filY, filW, filH, 6);
  ctx.stroke();

  // Temperature readout box
  const tempX = x + w * 0.78;
  const tempY = y + h * 0.44;
  ctx.textAlign = "center";
  ctx.fillStyle = m.isActive ? m.accentHex : "rgba(194, 179, 156, 0.55)";
  ctx.font = `700 ${Math.max(11, Math.min(13, w * 0.088))}px monospace`;
  ctx.fillText(`${m.isActive ? m.temperature : "--"}°`, tempX, tempY + 2);
  ctx.fillStyle = "rgba(194, 179, 156, 0.75)";
  ctx.font = "9px system-ui, sans-serif";
  ctx.fillText(m.isActive ? "ACTIVE" : "IDLE", tempX, tempY + 15);

  // Fretboard indicator dots
  const fretY = y + h * 0.72;
  const fretStartX = x + 16;
  const fretSpan = w - 32;
  ctx.strokeStyle = "rgba(201, 151, 70, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(fretStartX, fretY);
  ctx.lineTo(fretStartX + fretSpan, fretY);
  ctx.stroke();

  for (let i = 1; i <= m.maxFret; i++) {
    const fx = fretStartX + ((i - 1) / (m.maxFret - 1)) * fretSpan;
    const isLit = i <= m.fret && m.isActive;
    ctx.beginPath();
    ctx.arc(fx, fretY, isLit ? 4 : 2.8, 0, Math.PI * 2);
    ctx.fillStyle = isLit ? m.accentHex : "rgba(255, 255, 255, 0.18)";
    ctx.fill();
  }

  // Fret adjustment buttons (- / +)
  const drawBtn = (rect, label) => {
    ctx.fillStyle = isSelected ? "#3d2820" : "#281a18";
    ctx.strokeStyle = isSelected ? m.accentHex : "#b8863d";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f6eedc";
    ctx.font = "bold 14px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 0.5);
  };

  drawBtn(m.controls.minusBtn, "-");
  drawBtn(m.controls.plusBtn, "+");

  // Fret label between buttons
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#f6eedc";
  ctx.font = "600 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`FRET ${m.fret}/${m.maxFret}`, x + w * 0.5, m.controls.minusBtn.y + m.controls.minusBtn.h * 0.68);

  ctx.restore();
}

/**
 * Draws the central workbench and all pyrometer machines.
 */
function renderMachines() {
  const { canvasWidth: w, canvasHeight: h, elapsedTime: t } = gameState;
  const floorY = h * 0.74;
  const propScale = Math.max(0.65, Math.min(1.15, Math.min(w / 1000, h / 650)));
  const benchH = 54 * propScale;

  // Central wooden workbench supporting the middle pyrometer
  const centerBenchW = Math.min(240, w * 0.24);
  drawWoodenBench(w * 0.5 - centerBenchW * 0.5, floorY - benchH * 0.45, centerBenchW, benchH);

  for (const m of gameState.machines) {
    drawPyrometerMachine(
      m,
      m.id === gameState.hoveredMachineId,
      m.id === gameState.selectedMachineId,
      t
    );
  }
}

/**
 * Draws the interactive cursor reticle and selected-machine status readout.
 */
function renderPlayingUI() {
  const { canvasWidth: w, canvasHeight: h, input } = gameState;
  const selected = getSelectedMachine();

  ctx.save();
  if (selected) {
    const barW = Math.min(520, w * 0.9);
    const barH = 38;
    const barX = (w - barW) * 0.5;
    const barY = h - barH - 16;

    ctx.fillStyle = "rgba(20, 13, 24, 0.86)";
    ctx.strokeStyle = "rgba(201, 151, 70, 0.55)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f6eedc";
    ctx.font = "12px system-ui, sans-serif";
    ctx.fillText(
      `Selected: ${selected.name}  |  Fret ${selected.fret}/${selected.maxFret}  |  [1-3 / Tab] Select  ·  [A/D or -/+] Fret  ·  [Space] Toggle`,
      w * 0.5,
      barY + barH * 0.5
    );
  }

  // Interactive arcane cursor reticle
  if (input.mouse.inside) {
    const r = input.mouse.isDown ? 13 : 9;
    ctx.beginPath();
    ctx.arc(input.mouse.x, input.mouse.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = gameState.hoveredMachineId ? "#ffae52" : "rgba(246, 238, 220, 0.7)";
    ctx.lineWidth = 1.8;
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
    renderMachines();
    renderPlayingUI();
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
  initMachines();
  resizeCanvas();
  initEmbers();
  bindEvents();
  setScreen(GAME_STATES.TITLE);
  window.requestAnimationFrame(gameLoop);
}

init();
