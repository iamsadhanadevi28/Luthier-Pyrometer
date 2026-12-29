import { GAME_MODES } from './config.js';

/**
 * Centralized state management with lightweight subscription support.
 */
export class GameState {
  constructor() {
    this.listeners = new Set();
    this.data = {
      mode: GAME_MODES.MENU,
      score: 0,
      harmony: 100,
      muted: false,
      elapsed: 0,
      // Ambient workshop particles & interactive acoustic ripples
      ripples: [],
      dustMotes: [],
      // Stylized acoustic soundboard strings (interactive foundation)
      strings: [
        { id: 0, note: 'C4', xRatio: 0.36, vibrate: 0, phase: 0, color: '#f6d890' },
        { id: 1, note: 'D4', xRatio: 0.42, vibrate: 0, phase: 0, color: '#e8c474' },
        { id: 2, note: 'E4', xRatio: 0.48, vibrate: 0, phase: 0, color: '#68d6c2' },
        { id: 3, note: 'G4', xRatio: 0.54, vibrate: 0, phase: 0, color: '#f6d890' },
        { id: 4, note: 'A4', xRatio: 0.60, vibrate: 0, phase: 0, color: '#8ee5d4' },
        { id: 5, note: 'C5', xRatio: 0.66, vibrate: 0, phase: 0, color: '#ffcf7a' },
      ],
    };

    this._initDustMotes();
  }

  _initDustMotes() {
    this.data.dustMotes = Array.from({ length: 34 }, (_, i) => ({
      x: ((i * 97) % 1280),
      y: ((i * 151) % 720),
      r: 1 + (i % 3) * 0.85,
      speedY: -6 - (i % 5) * 2.5,
      drift: 10 + (i % 4) * 6,
      phase: i * 0.7,
      alpha: 0.18 + (i % 5) * 0.1,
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

  addScore(points) {
    this.data.score += points;
    this.notify();
  }

  resetSession() {
    this.data.score = 0;
    this.data.harmony = 100;
    this.data.elapsed = 0;
    this.data.ripples.length = 0;
    for (const s of this.data.strings) {
      s.vibrate = 0;
      s.phase = 0;
    }
    this.notify();
  }

  spawnRipple(x, y, color = '#f6d890') {
    this.data.ripples.push({
      x,
      y,
      radius: 8,
      maxRadius: 110,
      alpha: 0.9,
      color,
    });
  }
}
