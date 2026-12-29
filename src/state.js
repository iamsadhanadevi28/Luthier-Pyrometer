import { GAME_MODES } from './config.js';

export const FILAMENT_COLORS = [
  { fret: 0, name: 'TEAL', hex: '#68d6c2' },
  { fret: 1, name: 'GOLD', hex: '#f6d890' },
  { fret: 2, name: 'AMBER', hex: '#ff9e44' },
];

export const LEVELS = [
  {
    id: 1,
    name: 'The Warm Hearth',
    activeKilnCount: 1, // Single primary kiln target for a calm introduction
    timeLimit: 150, // Generous 2m 30s timer
    ambientSpeed: 0.14, // Very relaxed ambient cycle
    treble: { targetFret: 0, targetColor: '#68d6c2', targetName: 'TEAL', heat: 0.50, target: 0.58, safeMax: 0.90 },
    bass: { targetFret: 0, targetColor: '#68d6c2', targetName: 'TEAL', heat: 0.42, target: 0.50, safeMax: 0.90 },
    startFrets: [0, 0, 1, 0, 1, 0], // Only 2 adjustments needed to complete Level 1
  },
  {
    id: 2,
    name: 'The Resonant Forge',
    activeKilnCount: 2, // Dual active kilns for the full challenge
    timeLimit: 65, // Tighter 65s timer
    ambientSpeed: 0.72, // Brisk expansion/contraction cycles in Level 2
    treble: { targetFret: 1, targetColor: '#f6d890', targetName: 'GOLD', heat: 0.60, target: 0.62, safeMax: 0.76 },
    bass: { targetFret: 0, targetColor: '#68d6c2', targetName: 'TEAL', heat: 0.66, target: 0.58, safeMax: 0.76 },
    startFrets: [2, 0, 2, 1, 2, 1], // All 6 rigs start unmatched across both lanes
  },
];

/**
 * Centralized state management for the interactive fantasy acoustic workshop.
 */
export class GameState {
  constructor() {
    this.listeners = new Set();
    this.data = {
      mode: GAME_MODES.MENU,
      level: 1,
      unlockedLevel: Number(localStorage.getItem('aether_luthier_unlocked') || 1),
      ambientSpeed: LEVELS[0].ambientSpeed,
      score: 0,
      harmony: 100,
      coreCondition: 100,
      progress: 0,
      timeRemaining: 90, // seconds
      failReason: '',
      targetColors: ['#f6d890', '#68d6c2', '#ffcf7a'],
      muted: false,
      elapsed: 0,
      autoDraft: false,
      guideStep: 0, // 0..3 active steps in Level 1, 4 = dismissed
      ambientDrift: 0, // -1 (contraction/cooling) to +1 (expansion/warming)
      ambientPhase: 'EXPANSION',
      tensionTimer: 0, // Hazard timer (active in Level 2)
      activeZone: null, // hover highlight id

      // Two interactive kiln zones (left section) — each contains a fragile core with a safe temperature range
      kilns: [
        { id: 'kiln-bass', label: 'BASS KILN', heat: 0.68, target: 0.72, safeMin: 0.35, safeMax: 0.85, core: 100, color: '#ff9e44', targetFret: 2, targetColor: '#ff9e44', targetName: 'AMBER', feedback: null, feedbackTimer: 0 },
        { id: 'kiln-treble', label: 'TREBLE KILN', heat: 0.52, target: 0.60, safeMin: 0.30, safeMax: 0.80, core: 100, color: '#ffbe63', targetFret: 0, targetColor: '#68d6c2', targetName: 'TEAL', feedback: null, feedbackTimer: 0 },
      ],

      // Interactive soundboard-fret pyrometer rigs (6 rigs across the center bay)
      strings: [
        { id: 0, note: 'C4', xRatio: 0.365, vibrate: 0, phase: 0, color: '#f6d890', activeFret: 1, temp: 0.62, filament: 0.45, tension: 0 },
        { id: 1, note: 'D4', xRatio: 0.419, vibrate: 0, phase: 0, color: '#e8c474', activeFret: 0, temp: 0.55, filament: 0.42, tension: 0 },
        { id: 2, note: 'E4', xRatio: 0.473, vibrate: 0, phase: 0, color: '#68d6c2', activeFret: 2, temp: 0.71, filament: 0.68, tension: 0 },
        { id: 3, note: 'G4', xRatio: 0.527, vibrate: 0, phase: 0, color: '#f6d890', activeFret: 1, temp: 0.48, filament: 0.51, tension: 0 },
        { id: 4, note: 'A4', xRatio: 0.581, vibrate: 0, phase: 0, color: '#8ee5d4', activeFret: 2, temp: 0.66, filament: 0.74, tension: 0 },
        { id: 5, note: 'C5', xRatio: 0.635, vibrate: 0, phase: 0, color: '#ffcf7a', activeFret: 0, temp: 0.58, filament: 0.46, tension: 0 },
      ],

      // Dynamic visual FX
      ripples: [],
      dustMotes: [],
    };

    this._initDustMotes();
  }

  _initDustMotes() {
    this.data.dustMotes = Array.from({ length: 30 }, (_, i) => ({
      x: ((i * 97) % 1280),
      y: ((i * 151) % 720),
      r: 1 + (i % 3) * 0.8,
      speedY: -6 - (i % 5) * 2.2,
      drift: 10 + (i % 4) * 5,
      phase: i * 0.7,
      alpha: 0.16 + (i % 5) * 0.09,
    }));
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.data);
    return () => this.listeners.delete(listener);
  }

  notify() {
    for (const listener of this.listeners) {
      listener(this.data);
    }
  }

  setMode(mode) {
    if (this.data.mode === mode) return;
    this.data.mode = mode;
    this.notify();
  }

  toggleMute() {
    this.data.muted = !this.data.muted;
    this.notify();
  }

  toggleAutoDraft() {
    this.data.autoDraft = !this.data.autoDraft;
    this.notify();
  }

  getTargetFretForRig(rigIndex) {
    // In Level 1, all 6 rigs follow the single primary Treble Kiln target
    if (this.data.level === 1) {
      return this.data.kilns[1].targetFret;
    }
    // In Level 2, Rigs 0-2 follow Treble Kiln; Rigs 3-5 follow Bass Kiln
    return rigIndex < 3 ? this.data.kilns[1].targetFret : this.data.kilns[0].targetFret;
  }

  isRigMatched(rig) {
    return rig.activeFret === this.getTargetFretForRig(rig.id);
  }

  checkMatches() {
    let matched = 0;
    for (const s of this.data.strings) {
      if (this.isRigMatched(s)) matched++;
    }
    this.data.progress = Math.round((matched / this.data.strings.length) * 100);
    this.data.targetColors = [this.data.kilns[1].targetColor, this.data.kilns[0].targetColor];
    this.notify();
    return matched;
  }

  addScore(points) {
    this.data.score += points;
    this.notify();
  }

  adjustKiln(index, delta) {
    const k = this.data.kilns[index];
    if (!k) return;
    const oldDist = Math.abs(k.heat - k.target);
    k.heat = Math.max(0.1, Math.min(1.0, k.heat + delta));
    const newDist = Math.abs(k.heat - k.target);
    if (Math.abs(newDist - oldDist) > 0.002) {
      k.feedback = newDist < oldDist ? 'closer' : 'farther';
      k.feedbackTimer = 1.25;
    }
  }

  pulseAllStrings() {
    for (const s of this.data.strings) {
      s.vibrate = 1;
      s.filament = Math.min(1, s.filament + 0.25);
    }
    this.addScore(30);
  }

  calibratePyrometers() {
    for (const s of this.data.strings) {
      s.temp = 0.62;
    }
    this.addScore(15);
  }

  unlockNextLevel() {
    if (this.data.level === 1 && this.data.unlockedLevel < 2) {
      this.data.unlockedLevel = 2;
      try {
        localStorage.setItem('aether_luthier_unlocked', '2');
      } catch (_) {
        // Ignore storage errors in restricted environments
      }
      this.notify();
    }
  }

  loadLevel(levelNum) {
    const cfg = LEVELS[levelNum - 1] || LEVELS[0];
    this.data.level = cfg.id;
    this.data.ambientSpeed = cfg.ambientSpeed;
    this.data.score = 0;
    this.data.harmony = 100;
    this.data.coreCondition = 100;
    this.data.progress = 0;
    this.data.timeRemaining = cfg.timeLimit;
    this.data.failReason = '';
    this.data.elapsed = 0;
    this.data.autoDraft = false;
    this.data.guideStep = cfg.id === 1 ? 0 : 4;
    this.data.ripples.length = 0;

    // Apply Bass Kiln (index 0) and Treble Kiln (index 1)
    Object.assign(this.data.kilns[0], {
      heat: cfg.bass.heat,
      target: cfg.bass.target,
      safeMax: cfg.bass.safeMax,
      core: 100,
      targetFret: cfg.bass.targetFret,
      targetColor: cfg.bass.targetColor,
      targetName: cfg.bass.targetName,
      feedback: null,
      feedbackTimer: 0,
    });
    Object.assign(this.data.kilns[1], {
      heat: cfg.treble.heat,
      target: cfg.treble.target,
      safeMax: cfg.treble.safeMax,
      core: 100,
      targetFret: cfg.treble.targetFret,
      targetColor: cfg.treble.targetColor,
      targetName: cfg.treble.targetName,
      feedback: null,
      feedbackTimer: 0,
    });

    this.data.strings.forEach((s, i) => {
      s.activeFret = cfg.startFrets[i] ?? 0;
      s.vibrate = 0;
      s.phase = 0;
      s.filament = 0.45;
      s.tension = 0;
    });
    this.data.tensionTimer = 0;

    this.data.targetColors = [cfg.treble.targetColor, cfg.bass.targetColor];
    this.checkMatches();
  }

  resetSession() {
    this.loadLevel(this.data.level || 1);
  }

  spawnRipple(x, y, color = '#f6d890') {
    if (this.data.ripples.length >= 24) {
      this.data.ripples.shift();
    }
    this.data.ripples.push({
      x,
      y,
      radius: 8,
      maxRadius: 96,
      alpha: 0.9,
      color,
    });
  }
}
