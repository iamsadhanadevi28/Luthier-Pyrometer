"use strict";

/**
 * Soundboard-Fret Pyrometer
 * Initial project scaffold: responsive canvas, centralized state,
 * input listeners, requestAnimationFrame loop, and title screen.
 */

const GAME_STATES = Object.freeze({
  TITLE: "TITLE",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  GAME_OVER: "GAME_OVER",
  LEVEL_COMPLETE: "LEVEL_COMPLETE",
});

const FILAMENT_COLORS = [
  { name: "Azure", hex: "#5cd2ff", rgb: "92, 210, 255" },
  { name: "Amber", hex: "#ffae52", rgb: "255, 174, 82" },
  { name: "Crimson", hex: "#ff6b57", rgb: "255, 107, 87" },
  { name: "Emerald", hex: "#5ae09a", rgb: "90, 224, 154" },
];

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
  particles: [],
  screenShake: 0,
  muted: false,
  muteBtn: { x: 0, y: 0, w: 0, h: 0 },
  // Interactive soundboard-fret pyrometer machines
  currentLevel: 1,
  levelTitle: "Level 1 — Apprentice Attunement",
  machines: [],
  selectedMachineId: null,
  hoveredMachineId: null,
  hoveredControl: null,
  draggingFretMachineId: null,
  score: 0,
  cyclesCompleted: 0,
  targetCycles: 4,
  laneCyclesCompleted: { LEFT: 0, RIGHT: 0 },
  laneTargetCycles: 3,
  failedMachineName: "",
  retryBtn: { x: 0, y: 0, w: 0, h: 0 },
  continueBtn: { x: 0, y: 0, w: 0, h: 0 },
  resumeBtn: { x: 0, y: 0, w: 0, h: 0 },
  mainMenuBtn: { x: 0, y: 0, w: 0, h: 0 },
  // Ambient temperature cycle system (balanced medium-difficulty intro)
  ambientCycle: {
    phase: "EXPANSION",
    timer: 0,
    duration: 13,
    transition: 1, // 1 = expansion (warm), 0 = contraction (cool)
  },
  // Independent per-lane temperature cycles for Level 2
  laneCycles: {
    LEFT: { phase: "EXPANSION", timer: 0, duration: 8.5, transition: 1 },
    RIGHT: { phase: "CONTRACTION", timer: 2.5, duration: 7.5, transition: 0 },
  },
  // Level 2 dissonant string tension obstacles (one per lane)
  dissonantStrings: {
    LEFT: { lane: "LEFT", tension: 0.25, rate: 0.052, blocked: false, blockTimer: 0, sootheBtn: { x: 0, y: 0, w: 0, h: 0 } },
    RIGHT: { lane: "RIGHT", tension: 0.4, rate: 0.058, blocked: false, blockTimer: 0, sootheBtn: { x: 0, y: 0, w: 0, h: 0 } },
  },
  // Level 1 interactive tutorial state
  tutorial: {
    active: true,
    step: 0,
    completed: false,
    successText: "",
    successTimer: 0,
    skipBtn: { x: 0, y: 0, w: 0, h: 0 },
  },
};

const TUTORIAL_STEPS = [
  {
    title: "Step 1/4: Select a Machine",
    text: "Click Hearth Viol (right) or press 2 / Tab to select it.",
    targetMachineId: "hearth-viol",
    targetControl: null,
  },
  {
    title: "Step 2/4: Adjust the Fret",
    text: "Click + (or press D / →) on Hearth Viol to warm its kiln.",
    targetMachineId: "hearth-viol",
    targetControl: "plusBtn",
  },
  {
    title: "Step 3/4: Match Filament Color",
    text: "Click Aether Lute's Color button (or W / S) to match Azure (TGT).",
    targetMachineId: "aether-lute",
    targetControl: "colorBtn",
  },
  {
    title: "Step 4/4: Regulate Temperature",
    text: "Keep matched machines in the green safe zone to complete 1 cycle!",
    targetMachineId: null,
    targetControl: null,
  },
];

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

  window.addEventListener("blur", () => {
    gameState.input.keys.clear();
    gameState.input.mouse.isDown = false;
    gameState.draggingFretMachineId = null;
  });

  window.addEventListener("keydown", (event) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "Tab"].includes(event.code)) {
      event.preventDefault();
    }

    gameState.input.keys.add(event.code);

    // Update burst particles & subtle screen shake
  if (gameState.screenShake > 0) {
    gameState.screenShake = Math.max(0, gameState.screenShake - dt * 24);
  }
  for (let i = gameState.particles.length - 1; i >= 0; i--) {
    const p = gameState.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 65 * dt;
    p.life -= dt;
    if (p.life <= 0) gameState.particles.splice(i, 1);
  }

  if (gameState.screen !== GAME_STATES.PLAYING) return;

  updateTutorial(dt);

  // Advance ambient temperature cycle (Level 1 single cycle, Level 2 independent lane cycles)
  const cycle = gameState.ambientCycle;
  cycle.timer += dt;
  if (cycle.timer >= cycle.duration) {
    cycle.timer -= cycle.duration;
    cycle.phase = cycle.phase === "EXPANSION" ? "CONTRACTION" : "EXPANSION";
  }
  const targetTrans = cycle.phase === "EXPANSION" ? 1 : 0;
  cycle.transition += (targetTrans - cycle.transition) * Math.min(1, dt * 1.4);

  if (gameState.currentLevel === 2) {
    for (const laneKey of ["LEFT", "RIGHT"]) {
      const lc = gameState.laneCycles[laneKey];
      lc.timer += dt;
      if (lc.timer >= lc.duration) {
        lc.timer -= lc.duration;
        lc.phase = lc.phase === "EXPANSION" ? "CONTRACTION" : "EXPANSION";
      }
      const lt = lc.phase === "EXPANSION" ? 1 : 0;
      lc.transition += (lt - lc.transition) * Math.min(1, dt * 2.0);

      // Update dissonant string tension obstacle
      const ds = gameState.dissonantStrings[laneKey];
      if (ds.blocked) {
        ds.blockTimer -= dt;
        if (ds.blockTimer <= 0) {
          ds.blocked = false;
          ds.blockTimer = 0;
          ds.tension = 0.32;
          playTone(392, "sine", 0.22, 0.04);
        }
      } else {
        ds.tension = Math.min(1, ds.tension + ds.rate * dt);
        if (ds.tension >= 1) {
          ds.blocked = true;
          ds.blockTimer = 4.2;
          gameState.screenShake = 6;
          playTone(138.6, "sawtooth", 0.35, 0.06);
        }
      }
    }
  }
  const ambientDriftRate = cycle.phase === "EXPANSION" ? 5.5 : -4.8;

  const tutorialProtectsCore =
    gameState.currentLevel === 1 &&
    gameState.tutorial.active &&
    gameState.tutorial.step < 3;

  // Continuous kiln temperature regulation while holding Left/A or Right/D
  const selected = getSelectedMachine();
  if (selected && selected.isActive && selected.coreHealth > 0) {
    const cooling = gameState.input.keys.has("ArrowLeft") || gameState.input.keys.has("KeyA");
    const heating = gameState.input.keys.has("ArrowRight") || gameState.input.keys.has("KeyD");
    if (cooling && !heating) {
      selected.kilnTemp = Math.max(60, selected.kilnTemp - 65 * dt);
      selected.temperature = Math.round(selected.kilnTemp);
    } else if (heating && !cooling) {
      selected.kilnTemp = Math.min(460, selected.kilnTemp + 65 * dt);
      selected.temperature = Math.round(selected.kilnTemp);
    }
  }

    if (event.code === "KeyM") {
      gameState.muted = !gameState.muted;
      return;
    }
    if (event.code === "Escape" || event.code === "KeyP") {
      if (gameState.screen === GAME_STATES.PLAYING) {
        gameState.screen = GAME_STATES.PAUSED;
      } else if (gameState.screen === GAME_STATES.PAUSED) {
        gameState.screen = GAME_STATES.PLAYING;
      } else if (gameState.screen === GAME_STATES.GAME_OVER || gameState.screen === GAME_STATES.LEVEL_COMPLETE) {
        setScreen(GAME_STATES.TITLE);
      }
      return;
    }

    if (gameState.screen === GAME_STATES.GAME_OVER && (event.code === "KeyR" || event.code === "Enter")) {
      restartLevel();
      return;
    }

    if (event.repeat) return;

    if (event.code === "Digit1") selectMachineByIndex(0);
    if (event.code === "Digit2") selectMachineByIndex(1);
    if (event.code === "Digit3") selectMachineByIndex(2);
    if (event.code === "Digit4") selectMachineByIndex(3);
    if (event.code === "KeyQ" && gameState.currentLevel === 2) {
      const leftM = gameState.machines.find((m) => m.lane === "LEFT");
      if (leftM) gameState.selectedMachineId = leftM.id;
    }
    if (event.code === "KeyE" && gameState.currentLevel === 2) {
      const rightM = gameState.machines.find((m) => m.lane === "RIGHT");
      if (rightM) gameState.selectedMachineId = rightM.id;
    }
    if (event.code === "KeyF" && gameState.currentLevel === 2) {
      const sel = getSelectedMachine();
      if (sel && sel.lane) sootheLaneString(sel.lane);
    }

    if (event.code === "Tab") {
      cycleSelectedMachine();
    }

    const selected = getSelectedMachine();
    if (!selected) return;

    if (event.code === "ArrowLeft" || event.code === "KeyA") {
      adjustMachineFret(selected, -1);
    } else if (event.code === "ArrowRight" || event.code === "KeyD") {
      adjustMachineFret(selected, 1);
    } else if (event.code === "ArrowUp" || event.code === "KeyW") {
      cycleMachineColor(selected, 1);
    } else if (event.code === "ArrowDown" || event.code === "KeyS") {
      cycleMachineColor(selected, -1);
    } else if (event.code === "Space" || event.code === "Enter") {
      if (selected.coreHealth > 0) {
        selected.isActive = !selected.isActive;
        setMachineFeedback(selected, selected.isActive ? "ACTIVE" : "PAUSED", "#f6eedc");
      }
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
      const mx = gameState.input.mouse.x;
      const my = gameState.input.mouse.y;

      let hovered = null;
      let hoveredCtrl = null;
      for (const m of gameState.machines) {
        if (pointInRect(mx, my, m.controls.minusBtn)) hoveredCtrl = { machineId: m.id, key: "minus" };
        else if (pointInRect(mx, my, m.controls.plusBtn)) hoveredCtrl = { machineId: m.id, key: "plus" };
        else if (pointInRect(mx, my, m.controls.colorBtn)) hoveredCtrl = { machineId: m.id, key: "color" };

        if (pointInRect(mx, my, m.bounds)) {
          hovered = m.id;
          break;
        }
      }
      gameState.hoveredMachineId = hovered;
      gameState.hoveredControl = hoveredCtrl;
    }
  });

  canvas.addEventListener("mousedown", (event) => {
    gameState.input.mouse.isDown = true;
    const rect = canvas.getBoundingClientRect();
    handleCanvasClick(event.clientX - rect.left, event.clientY - rect.top);
  });

  window.addEventListener("mouseup", () => {
    gameState.input.mouse.isDown = false;
    gameState.draggingFretMachineId = null;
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
 * Optional lightweight Web Audio API synthesizer for string feedback.
 */
let audioCtx = null;
function playTone(freq, type = "sine", duration = 0.16, gainValue = 0.05) {
  if (gameState.muted) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(gainValue, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch {
    // Ignore if audio is blocked by browser policy
  }
}

function spawnBurst(x, y, color, count = 12) {
  if (gameState.particles.length > 90) return;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = 40 + Math.random() * 85;
    gameState.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 18,
      life: 0.45 + Math.random() * 0.35,
      maxLife: 0.8,
      radius: 2 + Math.random() * 2.5,
      color,
    });
  }
}

function sootheLaneString(laneKey) {
  const s = gameState.dissonantStrings[laneKey];
  if (!s || s.blocked) return;
  s.tension = Math.max(0, s.tension - 0.32);
  playTone(laneKey === "LEFT" ? 440 : 523.25, "triangle", 0.2, 0.06);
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

  // Update burst particles & subtle screen shake
  if (gameState.screenShake > 0) {
    gameState.screenShake = Math.max(0, gameState.screenShake - dt * 24);
  }
  for (let i = gameState.particles.length - 1; i >= 0; i--) {
    const p = gameState.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 65 * dt;
    p.life -= dt;
    if (p.life <= 0) gameState.particles.splice(i, 1);
  }

  if (gameState.screen !== GAME_STATES.PLAYING) return;

  updateTutorial(dt);

  // Advance ambient temperature cycle (Level 1 single cycle, Level 2 independent lane cycles)
  const cycle = gameState.ambientCycle;
  cycle.timer += dt;
  if (cycle.timer >= cycle.duration) {
    cycle.timer -= cycle.duration;
    cycle.phase = cycle.phase === "EXPANSION" ? "CONTRACTION" : "EXPANSION";
  }
  const targetTrans = cycle.phase === "EXPANSION" ? 1 : 0;
  cycle.transition += (targetTrans - cycle.transition) * Math.min(1, dt * 1.4);

  if (gameState.currentLevel === 2) {
    for (const laneKey of ["LEFT", "RIGHT"]) {
      const lc = gameState.laneCycles[laneKey];
      lc.timer += dt;
      if (lc.timer >= lc.duration) {
        lc.timer -= lc.duration;
        lc.phase = lc.phase === "EXPANSION" ? "CONTRACTION" : "EXPANSION";
      }
      const lt = lc.phase === "EXPANSION" ? 1 : 0;
      lc.transition += (lt - lc.transition) * Math.min(1, dt * 2.0);

      // Update dissonant string tension obstacle
      const ds = gameState.dissonantStrings[laneKey];
      if (ds.blocked) {
        ds.blockTimer -= dt;
        if (ds.blockTimer <= 0) {
          ds.blocked = false;
          ds.blockTimer = 0;
          ds.tension = 0.32;
          playTone(392, "sine", 0.22, 0.04);
        }
      } else {
        ds.tension = Math.min(1, ds.tension + ds.rate * dt);
        if (ds.tension >= 1) {
          ds.blocked = true;
          ds.blockTimer = 4.2;
          gameState.screenShake = 6;
          playTone(138.6, "sawtooth", 0.35, 0.06);
        }
      }
    }
  }
  const ambientDriftRate = cycle.phase === "EXPANSION" ? 5.5 : -4.8;

  const tutorialProtectsCore =
    gameState.currentLevel === 1 &&
    gameState.tutorial.active &&
    gameState.tutorial.step < 3;

  // Continuous kiln temperature regulation while holding Left/A or Right/D
  const selected = getSelectedMachine();
  if (selected && selected.isActive && selected.coreHealth > 0) {
    const cooling = gameState.input.keys.has("ArrowLeft") || gameState.input.keys.has("KeyA");
    const heating = gameState.input.keys.has("ArrowRight") || gameState.input.keys.has("KeyD");
    if (cooling && !heating) {
      selected.kilnTemp = Math.max(60, selected.kilnTemp - 65 * dt);
      selected.temperature = Math.round(selected.kilnTemp);
    } else if (heating && !cooling) {
      selected.kilnTemp = Math.min(460, selected.kilnTemp + 65 * dt);
      selected.temperature = Math.round(selected.kilnTemp);
    }
  }

  for (const m of gameState.machines) {
    if (m.feedbackTimer > 0) {
      m.feedbackTimer = Math.max(0, m.feedbackTimer - dt);
    }

    if (m.coreHealth <= 0) {
      m.status = "SHATTERED";
      m.isActive = false;
      continue;
    }

    if (!m.isActive) {
      m.status = "IDLE";
      m.kilnTemp = Math.max(80, m.kilnTemp - 10 * dt);
      continue;
    }

    // Temperature drifts gently toward the fret setting + ambient (or per-lane in Level 2) cycle
    const fretTargetTemp = 90 + (m.fret - 1) * 55;
    let drift = ambientDriftRate;
    if (gameState.currentLevel === 2 && m.lane && gameState.laneCycles[m.lane]) {
      const lc = gameState.laneCycles[m.lane];
      drift = lc.phase === "EXPANSION" ? 8.2 : -7.2;
    }
    m.kilnTemp += (fretTargetTemp - m.kilnTemp) * 0.75 * dt + drift * dt;
    m.kilnTemp = Math.max(60, Math.min(460, m.kilnTemp));
    m.temperature = Math.round(m.kilnTemp);

    const colorMatches = m.currentColorIndex === m.targetColorIndex;
    const isOverheat = m.kilnTemp > m.targetTempMax;
    const isCold = m.kilnTemp < m.targetTempMin;

    if (isOverheat) {
      const excess = m.kilnTemp - m.targetTempMax;
      m.status = excess > 25 ? "MELTING!" : "OVERHEAT";
      m.isMelting = excess > 25 || m.coreHealth < 50;
      if (!tutorialProtectsCore) {
        m.coreHealth = Math.max(0, m.coreHealth - (8 + excess * 0.14) * dt);
        if (m.coreHealth <= 0) {
          m.status = "SHATTERED";
          m.isActive = false;
          gameState.failedMachineName = m.name;
          gameState.screen = GAME_STATES.GAME_OVER;
          return;
        }
      }
    } else if (!colorMatches) {
      m.isMelting = false;
      m.status = "MISMATCH";
      if (!tutorialProtectsCore) m.coreHealth = Math.max(0, m.coreHealth - 3.2 * dt);
    } else if (isCold) {
      m.isMelting = false;
      m.status = "COLD";
    } else {
      m.isMelting = false;
      m.status = "REGULATED";
      // Gentle core recovery while successfully regulated
      m.coreHealth = Math.min(100, m.coreHealth + 3.5 * dt);
      m.regulationProgress += 0.2 * dt;
      if (m.regulationProgress >= 1) {
        m.regulationProgress = 0;
        m.coreHealth = Math.min(100, m.coreHealth + 10);
        gameState.score += 100;
        gameState.cyclesCompleted += 1;
        if (gameState.currentLevel === 2 && m.lane) {
          gameState.laneCyclesCompleted[m.lane] += 1;
          const bothDone =
            gameState.laneCyclesCompleted.LEFT >= gameState.laneTargetCycles &&
            gameState.laneCyclesCompleted.RIGHT >= gameState.laneTargetCycles;
          if (bothDone) {
            gameState.screen = GAME_STATES.LEVEL_COMPLETE;
            return;
          }
        } else if (gameState.cyclesCompleted >= gameState.targetCycles) {
          gameState.screen = GAME_STATES.LEVEL_COMPLETE;
          return;
        }
        assignNewTarget(m);
        setMachineFeedback(m, "REGULATED! +100", "#5ae09a");
      }
    }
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

  // Overhead central lantern wash shifting with ambient Expansion / Contraction cycle
  const trans = gameState.ambientCycle.transition;
  const r = Math.round(110 + trans * 145);
  const g = Math.round(185 + trans * 13);
  const b = Math.round(255 - trans * 135);
  const wash = ctx.createRadialGradient(w * 0.5, h * 0.18, 12, w * 0.5, h * 0.45, Math.max(w, h) * 0.58);
  wash.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.15 * flicker})`);
  wash.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.04)`);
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
function setMachineFeedback(machine, text, color) {
  machine.feedbackText = text;
  machine.feedbackColor = color;
  machine.feedbackTimer = 1.25;
}

function assignNewTarget(machine) {
  const nextColor = (machine.targetColorIndex + 1 + Math.floor(Math.random() * (FILAMENT_COLORS.length - 1))) % FILAMENT_COLORS.length;
  machine.targetColorIndex = nextColor;
  const centerTemp = 150 + Math.floor(Math.random() * 5) * 45;
  machine.targetTempMin = centerTemp - 30;
  machine.targetTempMax = centerTemp + 30;
  machine.accentHex = FILAMENT_COLORS[machine.currentColorIndex].hex;
  machine.accentRgb = FILAMENT_COLORS[machine.currentColorIndex].rgb;
}

function cycleMachineColor(machine, delta = 1) {
  if (machine.coreHealth <= 0) return;
  const len = FILAMENT_COLORS.length;
  machine.currentColorIndex = (machine.currentColorIndex + delta + len) % len;
  const color = FILAMENT_COLORS[machine.currentColorIndex];
  machine.accentHex = color.hex;
  machine.accentRgb = color.rgb;

  if (machine.currentColorIndex === machine.targetColorIndex) {
    setMachineFeedback(machine, `${color.name} MATCH!`, "#5ae09a");
    playTone(587.33, "triangle", 0.22, 0.06);
    spawnBurst(machine.bounds.x + machine.bounds.w * 0.5, machine.bounds.y + machine.bounds.h * 0.4, color.hex, 12);
  } else {
    setMachineFeedback(machine, `${color.name} (MISMATCH)`, "#ffae52");
    playTone(293.66, "sine", 0.12, 0.04);
  }
}

function initMachines() {
  const makeMachine = (id, name, slot, targetColorIndex, currentColorIndex, fret, targetTempMin, targetTempMax, isActive, pulsePhase) => {
    const color = FILAMENT_COLORS[currentColorIndex];
    const startTemp = 90 + (fret - 1) * 55;
    return {
      id,
      name,
      accentHex: color.hex,
      accentRgb: color.rgb,
      targetColorIndex,
      currentColorIndex,
      slot,
      fret,
      minFret: 1,
      maxFret: 7,
      kilnTemp: startTemp,
      temperature: startTemp,
      targetTempMin,
      targetTempMax,
      filamentLevel: fret / 7,
      coreHealth: 100,
      regulationProgress: 0,
      status: isActive ? "MISMATCH" : "IDLE",
      feedbackText: "",
      feedbackColor: "#f6eedc",
      feedbackTimer: 0,
      isActive,
      pulsePhase,
      bounds: { x: 0, y: 0, w: 0, h: 0 },
      controls: {
        minusBtn: { x: 0, y: 0, w: 0, h: 0 },
        plusBtn: { x: 0, y: 0, w: 0, h: 0 },
        colorBtn: { x: 0, y: 0, w: 0, h: 0 },
      },
    };
  };

  // Level 1: two calm, beginner-friendly pyrometers with generous safe temperature ranges
  gameState.currentLevel = 1;
  gameState.levelTitle = "Level 1 — Apprentice Attunement";
  gameState.machines = [
    makeMachine("aether-lute", "Aether Lute", 0, 0, 1, 3, 170, 260, true, 0),
    makeMachine("hearth-viol", "Hearth Viol", 1, 1, 1, 2, 200, 290, true, 1.4),
  ];
  gameState.selectedMachineId = gameState.machines[0].id;
  gameState.score = 0;
  gameState.cyclesCompleted = 0;
  gameState.laneCyclesCompleted = { LEFT: 0, RIGHT: 0 };
  gameState.dissonantStrings.LEFT = { lane: "LEFT", tension: 0.25, rate: 0.052, blocked: false, blockTimer: 0, sootheBtn: { x: 0, y: 0, w: 0, h: 0 } };
  gameState.dissonantStrings.RIGHT = { lane: "RIGHT", tension: 0.4, rate: 0.058, blocked: false, blockTimer: 0, sootheBtn: { x: 0, y: 0, w: 0, h: 0 } };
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
 * Updates a machine's fret level and gives immediate temperature adjustment feedback.
 */
function adjustMachineFret(machine, delta) {
  if (machine.coreHealth <= 0) return;
  const next = Math.max(machine.minFret, Math.min(machine.maxFret, machine.fret + delta));
  if (next === machine.fret) return;
  machine.fret = next;
  machine.filamentLevel = next / machine.maxFret;
  machine.kilnTemp = Math.max(60, Math.min(460, machine.kilnTemp + delta * 18));
  machine.temperature = Math.round(machine.kilnTemp);
  if (gameState.currentLevel === 2 && machine.lane && gameState.dissonantStrings[machine.lane]) {
    const ds = gameState.dissonantStrings[machine.lane];
    if (!ds.blocked) ds.tension = Math.max(0, ds.tension - 0.14);
  }
  setMachineFeedback(machine, delta > 0 ? "HEAT UP ▲" : "COOL DOWN ▼", delta > 0 ? "#ffae52" : "#5cd2ff");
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

  const count = gameState.machines.length;
  const machineW = count === 4 ? Math.min(162, Math.max(120, w * 0.165)) : Math.min(198, Math.max(146, w * 0.19));
  const machineH = count === 4 ? Math.min(190, Math.max(150, h * 0.29)) : Math.min(204, Math.max(162, h * 0.31));
  const centerXs =
    count === 4
      ? [w * 0.18, w * 0.36, w * 0.64, w * 0.82]
      : count === 2
        ? [w * 0.34, w * 0.66]
        : [w * 0.28, w * 0.5, w * 0.72];

  for (const m of gameState.machines) {
    const x = centerXs[m.slot] - machineW * 0.5;
    const y = benchTopY - machineH + 2;
    m.bounds = { x, y, w: machineW, h: machineH };

    const btnSize = Math.max(20, Math.min(24, machineW * 0.15));
    const btnY = y + machineH - btnSize - 10;
    m.controls.minusBtn = { x: x + 10, y: btnY, w: btnSize, h: btnSize };
    m.controls.plusBtn = { x: x + machineW - btnSize - 10, y: btnY, w: btnSize, h: btnSize };
    m.controls.colorBtn = { x: x + machineW * 0.5 - 32, y: btnY, w: 64, h: btnSize };
  }
}

/**
 * Handles mouse click selection, color cycling, and fret button interaction on machines.
 */
function restartLevel() {
  initMachines();
  layoutMachines();
  gameState.failedMachineName = "";
  gameState.ambientCycle.phase = "EXPANSION";
  gameState.ambientCycle.timer = 0;
  gameState.ambientCycle.transition = 1;
  gameState.tutorial.active = false;
  gameState.tutorial.completed = true;
  setScreen(GAME_STATES.PLAYING);
}

function startLevel2() {
  gameState.currentLevel = 2;
  gameState.levelTitle = "Level 2 — Split-Lane Resonant Forge";
  gameState.targetCycles = 6;
  gameState.score = 0;
  gameState.cyclesCompleted = 0;
  gameState.laneCyclesCompleted = { LEFT: 0, RIGHT: 0 };
  gameState.dissonantStrings.LEFT = { lane: "LEFT", tension: 0.25, rate: 0.052, blocked: false, blockTimer: 0, sootheBtn: { x: 0, y: 0, w: 0, h: 0 } };
  gameState.dissonantStrings.RIGHT = { lane: "RIGHT", tension: 0.4, rate: 0.058, blocked: false, blockTimer: 0, sootheBtn: { x: 0, y: 0, w: 0, h: 0 } };
  gameState.ambientCycle.phase = "EXPANSION";
  gameState.ambientCycle.timer = 0;
  gameState.ambientCycle.duration = 9.5;
  gameState.ambientCycle.transition = 1;
  gameState.tutorial.active = false;
  gameState.tutorial.completed = true;

  const make = (id, name, lane, slot, targetColorIndex, currentColorIndex, fret, targetTempMin, targetTempMax, pulsePhase) => {
    const color = FILAMENT_COLORS[currentColorIndex];
    const startTemp = 90 + (fret - 1) * 55;
    return {
      id, name, lane, accentHex: color.hex, accentRgb: color.rgb,
      targetColorIndex, currentColorIndex, slot, fret, minFret: 1, maxFret: 7,
      kilnTemp: startTemp, temperature: startTemp, targetTempMin, targetTempMax,
      filamentLevel: fret / 7, coreHealth: 100, regulationProgress: 0,
      status: "MISMATCH", isMelting: false, feedbackText: "", feedbackColor: "#f6eedc",
      feedbackTimer: 0, isActive: true, pulsePhase,
      bounds: { x: 0, y: 0, w: 0, h: 0 },
      controls: { minusBtn: { x: 0, y: 0, w: 0, h: 0 }, plusBtn: { x: 0, y: 0, w: 0, h: 0 }, colorBtn: { x: 0, y: 0, w: 0, h: 0 } },
    };
  };

  // Split-lane Level 2: 2 machines in Left Lane, 2 machines in Right Lane
  gameState.machines = [
    make("aether-lute", "Aether Lute", "LEFT", 0, 0, 2, 2, 165, 225, 0),
    make("lumen-viol", "Lumen Viol", "LEFT", 1, 3, 1, 4, 215, 275, 1.1),
    make("ember-lyre", "Ember Lyre", "RIGHT", 2, 1, 0, 3, 200, 260, 2.2),
    make("cinder-harp", "Cinder Harp", "RIGHT", 3, 2, 3, 5, 255, 315, 3.3),
  ];
  gameState.selectedMachineId = gameState.machines[0].id;
  layoutMachines();
  setScreen(GAME_STATES.PLAYING);
}

function handleCanvasClick(mx, my) {
  if (gameState.screen === GAME_STATES.PAUSED) {
    if (pointInRect(mx, my, gameState.resumeBtn)) {
      gameState.screen = GAME_STATES.PLAYING;
    } else if (pointInRect(mx, my, gameState.retryBtn)) {
      restartLevel();
    } else if (pointInRect(mx, my, gameState.mainMenuBtn)) {
      setScreen(GAME_STATES.TITLE);
    }
    return;
  }
  if (gameState.screen === GAME_STATES.GAME_OVER) {
    if (pointInRect(mx, my, gameState.retryBtn)) {
      restartLevel();
    }
    return;
  }
  if (gameState.screen === GAME_STATES.LEVEL_COMPLETE) {
    if (pointInRect(mx, my, gameState.retryBtn)) {
      restartLevel();
    } else if (pointInRect(mx, my, gameState.continueBtn)) {
      startLevel2();
    }
    return;
  }
  // Update burst particles & subtle screen shake
  if (gameState.screenShake > 0) {
    gameState.screenShake = Math.max(0, gameState.screenShake - dt * 24);
  }
  for (let i = gameState.particles.length - 1; i >= 0; i--) {
    const p = gameState.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 65 * dt;
    p.life -= dt;
    if (p.life <= 0) gameState.particles.splice(i, 1);
  }

  if (gameState.screen !== GAME_STATES.PLAYING) return;

  updateTutorial(dt);

  // Advance ambient temperature cycle (Level 1 single cycle, Level 2 independent lane cycles)
  const cycle = gameState.ambientCycle;
  cycle.timer += dt;
  if (cycle.timer >= cycle.duration) {
    cycle.timer -= cycle.duration;
    cycle.phase = cycle.phase === "EXPANSION" ? "CONTRACTION" : "EXPANSION";
  }
  const targetTrans = cycle.phase === "EXPANSION" ? 1 : 0;
  cycle.transition += (targetTrans - cycle.transition) * Math.min(1, dt * 1.4);

  if (gameState.currentLevel === 2) {
    for (const laneKey of ["LEFT", "RIGHT"]) {
      const lc = gameState.laneCycles[laneKey];
      lc.timer += dt;
      if (lc.timer >= lc.duration) {
        lc.timer -= lc.duration;
        lc.phase = lc.phase === "EXPANSION" ? "CONTRACTION" : "EXPANSION";
      }
      const lt = lc.phase === "EXPANSION" ? 1 : 0;
      lc.transition += (lt - lc.transition) * Math.min(1, dt * 2.0);

      // Update dissonant string tension obstacle
      const ds = gameState.dissonantStrings[laneKey];
      if (ds.blocked) {
        ds.blockTimer -= dt;
        if (ds.blockTimer <= 0) {
          ds.blocked = false;
          ds.blockTimer = 0;
          ds.tension = 0.32;
          playTone(392, "sine", 0.22, 0.04);
        }
      } else {
        ds.tension = Math.min(1, ds.tension + ds.rate * dt);
        if (ds.tension >= 1) {
          ds.blocked = true;
          ds.blockTimer = 4.2;
          gameState.screenShake = 6;
          playTone(138.6, "sawtooth", 0.35, 0.06);
        }
      }
    }
  }
  const ambientDriftRate = cycle.phase === "EXPANSION" ? 5.5 : -4.8;

  const tutorialProtectsCore =
    gameState.currentLevel === 1 &&
    gameState.tutorial.active &&
    gameState.tutorial.step < 3;

  // Continuous kiln temperature regulation while holding Left/A or Right/D
  const selected = getSelectedMachine();
  if (selected && selected.isActive && selected.coreHealth > 0) {
    const cooling = gameState.input.keys.has("ArrowLeft") || gameState.input.keys.has("KeyA");
    const heating = gameState.input.keys.has("ArrowRight") || gameState.input.keys.has("KeyD");
    if (cooling && !heating) {
      selected.kilnTemp = Math.max(60, selected.kilnTemp - 65 * dt);
      selected.temperature = Math.round(selected.kilnTemp);
    } else if (heating && !cooling) {
      selected.kilnTemp = Math.min(460, selected.kilnTemp + 65 * dt);
      selected.temperature = Math.round(selected.kilnTemp);
    }
  }

  for (const m of gameState.machines) {
    // Check Skip Tutorial button first
    if (gameState.currentLevel === 1 && gameState.tutorial.active && !gameState.tutorial.completed) {
      if (pointInRect(mx, my, gameState.tutorial.skipBtn)) {
        gameState.tutorial.active = false;
        gameState.tutorial.completed = true;
        return;
      }
    }

    // Level 2: check SOOTHE string buttons and blocked lane collision
    if (gameState.currentLevel === 2) {
      for (const laneKey of ["LEFT", "RIGHT"]) {
        const ds = gameState.dissonantStrings[laneKey];
        if (pointInRect(mx, my, ds.sootheBtn)) {
          sootheLaneString(laneKey);
          return;
        }
      }
      if (m.lane && gameState.dissonantStrings[m.lane].blocked && pointInRect(mx, my, m.bounds)) {
        setMachineFeedback(m, "ROUTE BLOCKED!", "#ff6b57");
        playTone(110, "sawtooth", 0.15, 0.04);
        return;
      }
    }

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
    if (pointInRect(mx, my, m.controls.colorBtn)) {
      gameState.selectedMachineId = m.id;
      cycleMachineColor(m, 1);
      return;
    }
    if (pointInRect(mx, my, m.bounds)) {
      if (gameState.selectedMachineId === m.id && m.coreHealth > 0) {
        m.isActive = !m.isActive;
        setMachineFeedback(m, m.isActive ? "ACTIVE" : "PAUSED", "#f6eedc");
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
  const cycleTrans = gameState.ambientCycle.transition;
  const pulseSpeed = 1.9 + m.fret * 0.35 + cycleTrans * 1.4;
  const pulseAmp = 0.09 + cycleTrans * 0.11;
  const pulse = 0.9 - pulseAmp * 0.5 + Math.sin(t * pulseSpeed + m.pulsePhase) * pulseAmp;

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

  // Glowing cracks when core health drops below 75%
  if (m.coreHealth < 75) {
    const severity = 1 - m.coreHealth / 75;
    ctx.strokeStyle = m.isMelting
      ? `rgba(255, 92, 62, ${0.65 + Math.sin(t * 10) * 0.3})`
      : `rgba(255, 224, 160, ${0.4 + severity * 0.5})`;
    ctx.lineWidth = 1.2 + severity * 0.8;
    ctx.beginPath();
    ctx.moveTo(coreX - coreR * 0.1, coreY - coreR * 0.5);
    ctx.lineTo(coreX + coreR * 0.12, coreY - coreR * 0.08);
    ctx.lineTo(coreX - coreR * 0.18, coreY + coreR * 0.28);
    if (m.coreHealth < 40) {
      ctx.moveTo(coreX + coreR * 0.12, coreY - coreR * 0.08);
      ctx.lineTo(coreX + coreR * 0.34, coreY + coreR * 0.2);
    }
    ctx.stroke();
  }

  // Pulsing red warning ring when overheating / melting
  if (m.status === "OVERHEAT" || m.status === "MELTING!") {
    const warnPulse = 0.5 + Math.sin(t * (m.isMelting ? 12 : 6)) * 0.45;
    ctx.strokeStyle = `rgba(255, 84, 62, ${warnPulse})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(coreX, coreY, coreR + 4, 0, Math.PI * 2);
    ctx.stroke();
  }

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

  // Temperature readout & status
  const tempX = x + w * 0.79;
  const tempY = y + h * 0.36;
  const targetColor = FILAMENT_COLORS[m.targetColorIndex];
  const currentColor = FILAMENT_COLORS[m.currentColorIndex];

  let statusColor = "rgba(194, 179, 156, 0.75)";
  if (m.status === "REGULATED") statusColor = "#5ae09a";
  else if (m.status === "OVERHEAT" || m.status === "SHATTERED") statusColor = "#ff6b57";
  else if (m.status === "MISMATCH") statusColor = "#ffae52";
  else if (m.status === "COLD") statusColor = "#5cd2ff";

  ctx.textAlign = "center";
  ctx.fillStyle = m.isActive ? currentColor.hex : "rgba(194, 179, 156, 0.55)";
  ctx.font = `700 ${Math.max(11, Math.min(13, w * 0.085))}px monospace`;
  ctx.fillText(`${m.temperature}°`, tempX, tempY);
  ctx.fillStyle = statusColor;
  ctx.font = "700 8.5px system-ui, sans-serif";
  ctx.fillText(m.status, tempX, tempY + 12);

  // Target filament color swatch indicator
  ctx.fillStyle = "rgba(194, 179, 156, 0.85)";
  ctx.font = "8.5px system-ui, sans-serif";
  ctx.fillText("TGT", tempX - 9, tempY + 28);
  ctx.beginPath();
  ctx.arc(tempX + 10, tempY + 25, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = targetColor.hex;
  ctx.fill();
  ctx.strokeStyle = "#f6eedc";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Safe temperature range bar (60° to 460°)
  const barX = x + 12;
  const barW = w - 24;
  const tempBarY = y + h * 0.63;
  const mapTemp = (val) => Math.max(0, Math.min(1, (val - 60) / 400));

  ctx.fillStyle = "rgba(12, 8, 16, 0.85)";
  ctx.fillRect(barX, tempBarY, barW, 7);

  // Safe zone highlight
  const minPos = mapTemp(m.targetTempMin) * barW;
  const maxPos = mapTemp(m.targetTempMax) * barW;
  ctx.fillStyle = "rgba(90, 224, 154, 0.45)";
  ctx.fillRect(barX + minPos, tempBarY, Math.max(4, maxPos - minPos), 7);

  // Current temp needle
  const curPos = mapTemp(m.kilnTemp) * barW;
  ctx.fillStyle = m.status === "OVERHEAT" ? "#ff6b57" : "#f6eedc";
  ctx.fillRect(barX + curPos - 1.5, tempBarY - 2, 3, 11);

  // Core health bar
  const hpBarY = tempBarY + 12;
  ctx.fillStyle = "rgba(12, 8, 16, 0.85)";
  ctx.fillRect(barX, hpBarY, barW, 5);
  const hpRatio = Math.max(0, m.coreHealth / 100);
  ctx.fillStyle = hpRatio > 0.5 ? "#5ae09a" : hpRatio > 0.25 ? "#ffae52" : "#ff6b57";
  ctx.fillRect(barX, hpBarY, barW * hpRatio, 5);

  // Regulation progress sliver along the bottom edge of the chassis
  if (m.regulationProgress > 0 && m.status === "REGULATED") {
    ctx.fillStyle = "#5ae09a";
    ctx.fillRect(x + 6, y + 2, (w - 12) * m.regulationProgress, 3);
  }

  // Fret adjustment buttons (- / +) and Color cycle button
  const drawBtn = (rect, label, borderColor, ctrlKey) => {
    const isBtnHovered =
      gameState.hoveredControl &&
      gameState.hoveredControl.machineId === m.id &&
      gameState.hoveredControl.key === ctrlKey;

    ctx.fillStyle = isBtnHovered ? "#563829" : isSelected ? "#3d2820" : "#281a18";
    ctx.strokeStyle = isBtnHovered ? "#f6eedc" : borderColor || (isSelected ? currentColor.hex : "#b8863d");
    ctx.lineWidth = isBtnHovered ? 1.8 : 1.2;
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f6eedc";
    ctx.font = label.length > 1 ? "700 9.5px system-ui, sans-serif" : "bold 14px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 0.5);
  };

  drawBtn(m.controls.minusBtn, "-", null, "minus");
  drawBtn(m.controls.colorBtn, currentColor.name.toUpperCase(), currentColor.hex, "color");
  drawBtn(m.controls.plusBtn, "+", null, "plus");

  // Immediate floating feedback text above machine
  if (m.feedbackTimer > 0 && m.feedbackText) {
    const alpha = Math.min(1, m.feedbackTimer * 1.6);
    const lift = (1.25 - m.feedbackTimer) * 14;
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "center";
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.fillStyle = `rgba(0, 0, 0, ${alpha * 0.7})`;
    ctx.fillText(m.feedbackText, x + w * 0.5 + 1, y - 8 - lift + 1);
    ctx.fillStyle = m.feedbackColor;
    ctx.globalAlpha = alpha;
    ctx.fillText(m.feedbackText, x + w * 0.5, y - 8 - lift);
    ctx.globalAlpha = 1;
  }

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

  // Central wooden workbench supporting the middle pyrometer (or split-lane divider in Level 2)
  if (gameState.currentLevel === 2) {
    // Lane ambient floor glows
    const leftGlow = ctx.createRadialGradient(w * 0.27, floorY, 10, w * 0.27, floorY, w * 0.24);
    leftGlow.addColorStop(0, "rgba(92, 210, 255, 0.14)");
    leftGlow.addColorStop(1, "rgba(92, 210, 255, 0)");
    ctx.fillStyle = leftGlow;
    ctx.fillRect(0, floorY - 120, w * 0.5, 160);

    const rightGlow = ctx.createRadialGradient(w * 0.73, floorY, 10, w * 0.73, floorY, w * 0.24);
    rightGlow.addColorStop(0, "rgba(255, 107, 87, 0.14)");
    rightGlow.addColorStop(1, "rgba(255, 107, 87, 0)");
    ctx.fillStyle = rightGlow;
    ctx.fillRect(w * 0.5, floorY - 120, w * 0.5, 160);

    // Central brass-and-timber divider column
    ctx.fillStyle = "#2b1d28";
    ctx.fillRect(w * 0.5 - 6, h * 0.16, 12, floorY - h * 0.16 + 18);
    ctx.strokeStyle = "#c99746";
    ctx.lineWidth = 1.6;
    ctx.strokeRect(w * 0.5 - 6, h * 0.16, 12, floorY - h * 0.16 + 18);

    // Extra Level 2 machinery flanking the divider
    drawFantasyMachinery(w * 0.5 - 48, h * 0.24, propScale * 0.65, t * 1.4);
    drawFantasyMachinery(w * 0.5 + 48, h * 0.24, propScale * 0.65, -t * 1.4);

    // Twin lane benches
    const laneBenchW = w * 0.4;
    drawWoodenBench(w * 0.07, floorY - benchH * 0.45, laneBenchW, benchH);
    drawWoodenBench(w * 0.53, floorY - benchH * 0.45, laneBenchW, benchH);

    // Lane header labels
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.fillStyle = "rgba(92, 210, 255, 0.88)";
    ctx.fillText("LEFT LANE · AETHER KILN", w * 0.27, h * 0.22);
    ctx.fillStyle = "rgba(255, 140, 96, 0.88)";
    ctx.fillText("RIGHT LANE · CINDER KILN", w * 0.73, h * 0.22);
    ctx.restore();
  } else {
    const centerBenchW = Math.min(240, w * 0.24);
    drawWoodenBench(w * 0.5 - centerBenchW * 0.5, floorY - benchH * 0.45, centerBenchW, benchH);
  }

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

  // Level 1 title display banner at top center
  const bannerW = Math.min(360, w * 0.78);
  const bannerH = 44;
  const bannerX = (w - bannerW) * 0.5;
  const bannerY = 14;
  ctx.fillStyle = "rgba(20, 13, 24, 0.84)";
  ctx.strokeStyle = "rgba(201, 151, 70, 0.55)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(bannerX, bannerY, bannerW, bannerH, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#f6eedc";
  ctx.font = "600 14px Georgia, serif";
  ctx.fillText(gameState.levelTitle, w * 0.5, bannerY + 16);
  ctx.fillStyle = "rgba(255, 198, 120, 0.85)";
  ctx.font = "10.5px system-ui, sans-serif";
  ctx.fillText("Match each TGT color & keep temperature in the green safe zone", w * 0.5, bannerY + 32);

  // Objective Progress HUD indicator (top-left corner)
  const objW = 156;
  const objH = 42;
  const objX = 14;
  const objY = 58;
  ctx.fillStyle = "rgba(20, 13, 24, 0.86)";
  ctx.strokeStyle = "#5ae09a";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(objX, objY, objW, objH, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#5ae09a";
  ctx.font = "700 10.5px system-ui, sans-serif";
  const objLabel =
    gameState.currentLevel === 2
      ? `L: ${gameState.laneCyclesCompleted.LEFT}/${gameState.laneTargetCycles} · R: ${gameState.laneCyclesCompleted.RIGHT}/${gameState.laneTargetCycles}`
      : `OBJECTIVE: ${gameState.cyclesCompleted} / ${gameState.targetCycles}`;
  ctx.fillText(objLabel, objX + objW * 0.5, objY + 15);

  const objBarW = objW - 22;
  const objBarX = objX + 11;
  const objBarY = objY + 29;
  ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
  ctx.fillRect(objBarX, objBarY, objBarW, 5);
  ctx.fillStyle = "#5ae09a";
  ctx.fillRect(objBarX, objBarY, objBarW * Math.min(1, gameState.cyclesCompleted / gameState.targetCycles), 5);

  // Level 2 Dual-Lane independent status HUD badges
  if (gameState.currentLevel === 2) {
    const lanes = [
      { key: "LEFT", label: "LEFT LANE", x: w * 0.27, color: "#5cd2ff" },
      { key: "RIGHT", label: "RIGHT LANE", x: w * 0.73, color: "#ff8c60" },
    ];
    for (const lane of lanes) {
      const lm = gameState.machines.filter((m) => m.lane === lane.key);
      if (lm.length === 0) continue;
      const minHp = Math.round(Math.min(...lm.map((m) => m.coreHealth)));
      const avgProg = Math.round((lm.reduce((s, m) => s + m.regulationProgress, 0) / lm.length) * 100);
      const isUnstable = lm.some((m) => m.status === "OVERHEAT" || m.status === "MELTING!");
      const badgeW = 210;
      const badgeH = 26;
      const bx = lane.x - badgeW * 0.5;
      const by = h * 0.245;

      ctx.fillStyle = isUnstable ? "rgba(68, 18, 22, 0.9)" : "rgba(20, 14, 26, 0.85)";
      ctx.strokeStyle = isUnstable ? "#ff6b57" : lane.color;
      ctx.lineWidth = isUnstable ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.roundRect(bx, by, badgeW, badgeH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = isUnstable ? "#ff9e8e" : "#f6eedc";
      ctx.font = "600 10.5px system-ui, sans-serif";
      const lc = gameState.laneCycles[lane.key];
      const isExp = lc.phase === "EXPANSION";
      const phaseTag = isExp ? "▲ EXP" : "▼ CON";
      const statusText = isUnstable
        ? `⚠ ${lane.label} UNSTABLE · HP ${minHp}%`
        : `${lane.label} · ${phaseTag} · HP ${minHp}% · ${avgProg}%`;
      ctx.fillText(statusText, lane.x, by + badgeH * 0.5 - 2);

      // Animated per-lane cycle gauge sliver along bottom of badge
      const gW = badgeW - 16;
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      ctx.fillRect(bx + 8, by + badgeH - 5, gW, 3);
      ctx.fillStyle = isExp ? "#ffae52" : "#5cd2ff";
      ctx.fillRect(bx + 8, by + badgeH - 5, gW * Math.min(1, lc.timer / lc.duration), 3);

      // Dissonant string tension meter + SOOTHE button
      const ds = gameState.dissonantStrings[lane.key];
      const strY = h * 0.345;
      const startX = lane.key === "LEFT" ? w * 0.08 : w * 0.54;
      const endX = lane.key === "LEFT" ? w * 0.46 : w * 0.92;
      const isCrit = ds.tension > 0.72 || ds.blocked;
      const vibAmp = ds.blocked ? 10 : 2 + ds.tension * 7;
      const vib = Math.sin(gameState.elapsedTime * (16 + ds.tension * 26)) * vibAmp;

      ctx.save();
      ctx.strokeStyle = ds.blocked ? "#ff4d4d" : isCrit ? "#ff884d" : "rgba(246, 224, 178, 0.65)";
      ctx.lineWidth = ds.blocked ? 3.5 : 1.5 + ds.tension * 1.5;
      ctx.beginPath();
      ctx.moveTo(startX, strY);
      ctx.quadraticCurveTo(lane.x, strY + vib, endX, strY);
      ctx.stroke();

      // Tension bar & clickable SOOTHE button
      const tBarW = 112;
      const tBarH = 18;
      const tBarX = lane.x - 90;
      const tBarY = by + badgeH + 6;
      ctx.fillStyle = "rgba(20, 14, 26, 0.88)";
      ctx.strokeStyle = isCrit ? "#ff6b57" : "rgba(201, 151, 70, 0.55)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(tBarX, tBarY, tBarW, tBarH, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = ds.blocked ? "#ff4d4d" : isCrit ? "#ffae52" : "#5ae09a";
      ctx.fillRect(tBarX + 2, tBarY + 2, (tBarW - 4) * (ds.blocked ? 1 : ds.tension), tBarH - 4);
      ctx.fillStyle = "#f6eedc";
      ctx.font = "700 9px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        ds.blocked ? `BLOCKED ${ds.blockTimer.toFixed(1)}s` : `TENSION ${Math.round(ds.tension * 100)}%`,
        tBarX + tBarW * 0.5,
        tBarY + tBarH * 0.5 + 0.5
      );

      const sBtnW = 62;
      const sBtnX = tBarX + tBarW + 6;
      ds.sootheBtn = { x: sBtnX, y: tBarY, w: sBtnW, h: tBarH };
      ctx.fillStyle = ds.blocked ? "#3a1e20" : "#2f2a38";
      ctx.strokeStyle = ds.blocked ? "#ff6b57" : "#c99746";
      ctx.beginPath();
      ctx.roundRect(sBtnX, tBarY, sBtnW, tBarH, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ds.blocked ? "#ff9e8e" : "#f6eedc";
      ctx.fillText(ds.blocked ? "WAIT" : "SOOTHE [F]", sBtnX + sBtnW * 0.5, tBarY + tBarH * 0.5 + 0.5);
      ctx.restore();
    }
  }

  // Ambient Temperature Cycle HUD indicator (top-right corner)
  const cycle = gameState.ambientCycle;
  const isExpansion = cycle.phase === "EXPANSION";
  const phaseColor = isExpansion ? "#ffae52" : "#5cd2ff";
  const hudW = 148;
  const hudH = 42;
  const hudX = w - hudW - 14;
  const hudY = 58;
  ctx.fillStyle = "rgba(20, 13, 24, 0.86)";
  ctx.strokeStyle = phaseColor;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(hudX, hudY, hudW, hudH, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = phaseColor;
  ctx.font = "700 11px system-ui, sans-serif";
  ctx.fillText(isExpansion ? "▲ EXPANSION" : "▼ CONTRACTION", hudX + hudW * 0.5, hudY + 15);

  const progW = hudW - 22;
  const progX = hudX + 11;
  const progY = hudY + 29;
  ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
  ctx.fillRect(progX, progY, progW, 5);
  ctx.fillStyle = phaseColor;
  ctx.fillRect(progX, progY, progW * (cycle.timer / cycle.duration), 5);

  // Audio Mute / Unmute toggle button (below phase panel)
  const mBtnW = 86;
  const mBtnH = 24;
  const mBtnX = w - mBtnW - 14;
  const mBtnY = hudY + hudH + 8;
  gameState.muteBtn = { x: mBtnX, y: mBtnY, w: mBtnW, h: mBtnH };
  ctx.fillStyle = gameState.muted ? "rgba(58, 28, 30, 0.9)" : "rgba(24, 20, 32, 0.88)";
  ctx.strokeStyle = gameState.muted ? "#ff6b57" : "rgba(201, 151, 70, 0.65)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(mBtnX, mBtnY, mBtnW, mBtnH, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = gameState.muted ? "#ff9e8e" : "#f6eedc";
  ctx.font = "700 10px system-ui, sans-serif";
  ctx.fillText(gameState.muted ? "🔇 MUTED [M]" : "🔊 SFX [M]", mBtnX + mBtnW * 0.5, mBtnY + mBtnH * 0.5 + 0.5);

  if (selected) {
    const barW = Math.min(620, w * 0.94);
    const barH = 52;
    const barX = (w - barW) * 0.5;
    const barY = h - barH - 14;

    ctx.fillStyle = "rgba(20, 13, 24, 0.88)";
    ctx.strokeStyle = "rgba(201, 151, 70, 0.58)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const selCur = FILAMENT_COLORS[selected.currentColorIndex];
    const selTgt = FILAMENT_COLORS[selected.targetColorIndex];
    ctx.fillStyle = "#f6eedc";
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.fillText(
      `Score: ${gameState.score}  |  ${selected.name}: ${selected.temperature}° (Safe ${selected.targetTempMin}°–${selected.targetTempMax}°)  |  Core ${Math.round(selected.coreHealth)}%  |  ${selCur.name} → ${selTgt.name}`,
      w * 0.5,
      barY + 17
    );
    ctx.fillStyle = "rgba(194, 179, 156, 0.9)";
    ctx.font = "11px system-ui, sans-serif";
    ctx.fillText(
      gameState.currentLevel === 2
        ? `[Q/E] Lanes · [1-4/Tab] Machine · [A/D/←/→] Temp · [W/S/↑/↓] Color · [F] Soothe · [Space] Pause`
        : `[Click / 1-2 / Tab] Select · [-/+ or A/D/←/→] Temp · [Color / W/S/↑/↓] Filament · [Space] Pause · [Esc] Title`,
      w * 0.5,
      barY + 36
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
 * Advances the Level 1 tutorial when the player completes the current step.
 */
function advanceTutorial(message) {
  const tut = gameState.tutorial;
  tut.successText = message;
  tut.successTimer = 2.0;
  tut.step += 1;
  if (tut.step >= TUTORIAL_STEPS.length) {
    tut.completed = true;
    tut.active = false;
  }
}

/**
 * Evaluates tutorial step completion and highlights.
 */
function updateTutorial(dt) {
  const tut = gameState.tutorial;
  if (tut.successTimer > 0) {
    tut.successTimer = Math.max(0, tut.successTimer - dt);
  }

  if (gameState.currentLevel !== 1 || !tut.active || tut.completed) return;

  const hearth = gameState.machines.find((m) => m.id === "hearth-viol");
  const aether = gameState.machines.find((m) => m.id === "aether-lute");

  if (tut.step === 0 && gameState.selectedMachineId === "hearth-viol") {
    advanceTutorial("Great! Machine selected.");
  } else if (tut.step === 1 && hearth && hearth.fret >= 3) {
    advanceTutorial("Nice! Fret adjusted & kiln warming.");
  } else if (tut.step === 2 && aether && aether.currentColorIndex === aether.targetColorIndex) {
    advanceTutorial("Perfect! Filament color matched.");
  } else if (tut.step === 3 && gameState.cyclesCompleted >= 1) {
    advanceTutorial("Tutorial Complete! Great work!");
  }
}

/**
 * Draws the Level 1 tutorial instruction card and active control highlight.
 */
function renderTutorial(w, t) {
  const tut = gameState.tutorial;
  if (gameState.currentLevel !== 1) return;

  // Success toast message when a step is completed or tutorial finishes
  if (tut.successTimer > 0 && tut.successText) {
    const alpha = Math.min(1, tut.successTimer);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 13px system-ui, sans-serif";
    ctx.fillStyle = "#5ae09a";
    ctx.fillText(`✓ ${tut.successText}`, w * 0.5, 118);
    ctx.restore();
  }

  if (!tut.active || tut.completed) return;

  const stepData = TUTORIAL_STEPS[tut.step];
  if (!stepData) return;

  // Pulsing highlight around the active tutorial target
  if (stepData.targetMachineId) {
    const targetM = gameState.machines.find((m) => m.id === stepData.targetMachineId);
    if (targetM) {
      const rect = stepData.targetControl ? targetM.controls[stepData.targetControl] : targetM.bounds;
      const pulse = 0.65 + Math.sin(t * 5) * 0.35;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 224, 102, ${pulse})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.roundRect(rect.x - 5, rect.y - 5, rect.w + 10, rect.h + 10, 8);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Compact instruction card below the Level 1 title banner
  const cardW = Math.min(480, w * 0.9);
  const cardH = 52;
  const cardX = (w - cardW) * 0.5;
  const cardY = 66;

  ctx.save();
  ctx.fillStyle = "rgba(24, 16, 30, 0.92)";
  ctx.strokeStyle = "rgba(255, 204, 102, 0.72)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffae52";
  ctx.font = "700 11px system-ui, sans-serif";
  ctx.fillText(stepData.title, cardX + 14, cardY + 18);

  ctx.fillStyle = "#f6eedc";
  ctx.font = "11.5px system-ui, sans-serif";
  ctx.fillText(stepData.text, cardX + 14, cardY + 36);

  // Skip Tutorial button
  const skipW = 78;
  const skipH = 26;
  const skipX = cardX + cardW - skipW - 10;
  const skipY = cardY + (cardH - skipH) * 0.5;
  tut.skipBtn = { x: skipX, y: skipY, w: skipW, h: skipH };

  ctx.fillStyle = "#3a2520";
  ctx.strokeStyle = "#c99746";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(skipX, skipY, skipW, skipH, 5);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#f6eedc";
  ctx.font = "600 10.5px system-ui, sans-serif";
  ctx.fillText("Skip Tutorial", skipX + skipW * 0.5, skipY + skipH * 0.5 + 0.5);
  ctx.restore();
}

/**
 * Renders the level-failed overlay when a fragile crystal core shatters.
 */
function renderGameOverOverlay(w, h) {
  ctx.save();
  ctx.fillStyle = "rgba(10, 6, 12, 0.76)";
  ctx.fillRect(0, 0, w, h);

  const cardW = Math.min(380, w * 0.86);
  const cardH = 190;
  const cx = (w - cardW) * 0.5;
  const cy = (h - cardH) * 0.5;

  ctx.fillStyle = "rgba(28, 16, 22, 0.96)";
  ctx.strokeStyle = "#ff6b57";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx, cy, cardW, cardH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ff6b57";
  ctx.font = "700 22px Georgia, serif";
  ctx.fillText("Core Shattered", w * 0.5, cy + 44);

  ctx.fillStyle = "#f6eedc";
  ctx.font = "13px system-ui, sans-serif";
  ctx.fillText(`${gameState.failedMachineName || "A pyrometer"} overheated and lost its core.`, w * 0.5, cy + 80);
  ctx.fillStyle = "rgba(194, 179, 156, 0.9)";
  ctx.font = "12px system-ui, sans-serif";
  ctx.fillText(`Score: ${gameState.score}  ·  Cycles: ${gameState.cyclesCompleted}`, w * 0.5, cy + 106);

  const btnW = 148;
  const btnH = 38;
  const btnX = w * 0.5 - btnW * 0.5;
  const btnY = cy + 132;
  gameState.retryBtn = { x: btnX, y: btnY, w: btnW, h: btnH };

  ctx.fillStyle = "#e86f3a";
  ctx.beginPath();
  ctx.roundRect(btnX, btnY, btnW, btnH, 8);
  ctx.fill();

  ctx.fillStyle = "#1a100c";
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.fillText("Retry Level", w * 0.5, btnY + btnH * 0.5 + 0.5);
  ctx.restore();
}

/**
 * Renders the victory overlay when all required targets are regulated.
 */
function renderVictoryOverlay(w, h) {
  ctx.save();
  ctx.fillStyle = "rgba(10, 12, 16, 0.72)";
  ctx.fillRect(0, 0, w, h);

  const cardW = Math.min(420, w * 0.88);
  const cardH = 200;
  const cx = (w - cardW) * 0.5;
  const cy = (h - cardH) * 0.5;

  ctx.fillStyle = "rgba(20, 26, 26, 0.96)";
  ctx.strokeStyle = "#5ae09a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx, cy, cardW, cardH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#5ae09a";
  ctx.font = "700 22px Georgia, serif";
  ctx.fillText(`Level ${gameState.currentLevel} Complete!`, w * 0.5, cy + 44);

  ctx.fillStyle = "#f6eedc";
  ctx.font = "13px system-ui, sans-serif";
  ctx.fillText(`All ${gameState.targetCycles} acoustic cycles regulated safely.`, w * 0.5, cy + 80);
  ctx.fillStyle = "rgba(255, 204, 120, 0.92)";
  ctx.font = "600 13px system-ui, sans-serif";
  ctx.fillText(`Score: ${gameState.score}`, w * 0.5, cy + 106);

  const btnW = 148;
  const btnH = 38;
  const gap = 16;
  const restartX = w * 0.5 - btnW - gap * 0.5;
  const contX = w * 0.5 + gap * 0.5;
  const btnY = cy + 136;

  gameState.retryBtn = { x: restartX, y: btnY, w: btnW, h: btnH };
  gameState.continueBtn = { x: contX, y: btnY, w: btnW, h: btnH };

  ctx.fillStyle = "#3a2520";
  ctx.strokeStyle = "#c99746";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(restartX, btnY, btnW, btnH, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#f6eedc";
  ctx.font = "700 12.5px system-ui, sans-serif";
  ctx.fillText("Restart Level", restartX + btnW * 0.5, btnY + btnH * 0.5 + 0.5);

  ctx.fillStyle = "#5ae09a";
  ctx.beginPath();
  ctx.roundRect(contX, btnY, btnW, btnH, 8);
  ctx.fill();
  ctx.fillStyle = "#102018";
  ctx.fillText(gameState.currentLevel === 1 ? "Continue to Level 2" : "Replay Level 2", contX + btnW * 0.5, btnY + btnH * 0.5 + 0.5);
  ctx.restore();
}

/**
 * Renders the current frame based on the active game state.
 */
function renderPauseOverlay(w, h) {
  ctx.save();
  ctx.fillStyle = "rgba(10, 6, 14, 0.72)";
  ctx.fillRect(0, 0, w, h);

  const cardW = Math.min(340, w * 0.84);
  const cardH = 216;
  const cx = (w - cardW) * 0.5;
  const cy = (h - cardH) * 0.5;

  ctx.fillStyle = "rgba(24, 16, 30, 0.96)";
  ctx.strokeStyle = "#c99746";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx, cy, cardW, cardH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#f6eedc";
  ctx.font = "700 22px Georgia, serif";
  ctx.fillText("Paused", w * 0.5, cy + 40);

  const btnW = 190;
  const btnH = 34;
  const btnX = w * 0.5 - btnW * 0.5;

  const drawOverlayBtn = (y, label, fill, textCol) => {
    ctx.fillStyle = fill;
    ctx.strokeStyle = "#c99746";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(btnX, y, btnW, btnH, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = textCol;
    ctx.font = "700 12.5px system-ui, sans-serif";
    ctx.fillText(label, w * 0.5, y + btnH * 0.5 + 0.5);
    return { x: btnX, y, w: btnW, h: btnH };
  };

  gameState.resumeBtn = drawOverlayBtn(cy + 74, "Resume", "#5ae09a", "#102018");
  gameState.retryBtn = drawOverlayBtn(cy + 118, "Restart Level", "#3a2520", "#f6eedc");
  gameState.mainMenuBtn = drawOverlayBtn(cy + 162, "Main Menu", "#24182a", "#f6eedc");
  ctx.restore();
}

/**
 * Renders the current frame based on the active game state.
 */
function render() {
  ctx.save();
  if (gameState.screenShake > 0) {
    const sx = (Math.random() - 0.5) * gameState.screenShake * 1.4;
    const sy = (Math.random() - 0.5) * gameState.screenShake * 1.4;
    ctx.translate(sx, sy);
  }

  renderBackground();

  if (gameState.screen === GAME_STATES.PLAYING) {
    renderMachines();
    // Draw lightweight burst particles
    for (const p of gameState.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    renderPlayingUI();
    renderTutorial(gameState.canvasWidth, gameState.elapsedTime);
  } else if (gameState.screen === GAME_STATES.PAUSED) {
    renderMachines();
    renderPlayingUI();
    renderPauseOverlay(gameState.canvasWidth, gameState.canvasHeight);
  } else if (gameState.screen === GAME_STATES.GAME_OVER) {
    renderMachines();
    renderGameOverOverlay(gameState.canvasWidth, gameState.canvasHeight);
  } else if (gameState.screen === GAME_STATES.LEVEL_COMPLETE) {
    renderMachines();
    renderVictoryOverlay(gameState.canvasWidth, gameState.canvasHeight);
  }
  ctx.restore();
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
