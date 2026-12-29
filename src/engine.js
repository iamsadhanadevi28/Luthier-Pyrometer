import { FIXED_DT, MAX_FRAME_DT, VIRTUAL_WIDTH, VIRTUAL_HEIGHT, GAME_MODES } from './config.js';
import { SoundEngine } from './audio.js';

/**
 * Interactive control panel button bounds (virtual 1280x720 coordinates).
 */
export const CONTROL_BUTTONS = [
  { id: 'stoke', label: 'STOKE KILN', x: 76, y: 616, w: 196, h: 52, accent: '#ff9e44' },
  { id: 'vent', label: 'VENT STEAM', x: 292, y: 616, w: 196, h: 52, accent: '#68d6c2' },
  { id: 'calibrate', label: 'TUNE PYROMETER', x: 508, y: 616, w: 224, h: 52, accent: '#f6d890' },
  { id: 'chord', label: 'PULSE CHORD', x: 752, y: 616, w: 210, h: 52, accent: '#8ee5d4' },
  { id: 'autodraft', label: 'AUTO-DRAFT', x: 982, y: 616, w: 222, h: 52, accent: '#d4a656' },
];

/**
 * Fixed-timestep game loop, input routing, and simulation update system.
 */
export class GameEngine {
  constructor(state, renderer) {
    this.state = state;
    this.renderer = renderer;
    this.sound = new SoundEngine(state);
    this.rafId = null;
    this.lastTime = 0;
    this.accumulator = 0;
    this.hudSyncTimer = 0;
    this.running = false;

    this._onResize = () => this.renderer.resize();
    this._onPointerDown = (e) => this._handlePointerDown(e);
    this._onKeyDown = (e) => this._handleKeyDown(e);
    this._tick = (timestamp) => this._loop(timestamp);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();

    window.addEventListener('resize', this._onResize);
    this.renderer.canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('keydown', this._onKeyDown);

    this.rafId = requestAnimationFrame(this._tick);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this._onResize);
    this.renderer.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('keydown', this._onKeyDown);
  }

  _loop(timestamp) {
    if (!this.running) return;

    let frameDt = (timestamp - this.lastTime) / 1000;
    this.lastTime = timestamp;
    if (frameDt > MAX_FRAME_DT) frameDt = MAX_FRAME_DT;

    this.accumulator += frameDt;
    while (this.accumulator >= FIXED_DT) {
      this._update(FIXED_DT);
      this.accumulator -= FIXED_DT;
    }

    this.renderer.render(this.state.data);
    this.rafId = requestAnimationFrame(this._tick);
  }

  _update(dt) {
    const data = this.state.data;
    if (data.mode !== GAME_MODES.PAUSED) {
      data.elapsed += dt;
      this._updateDustMotes(dt);

      // Ambient temperature cycle: gentle Expansion (warming) & Contraction (cooling) phases
      data.ambientDrift = Math.sin(data.elapsed * (data.ambientSpeed || 0.32));
      data.ambientPhase = data.ambientDrift >= 0 ? 'EXPANSION' : 'CONTRACTION';

      // Apply ambient influence gradually to each kiln zone
      for (const k of data.kilns) {
        if (data.autoDraft) {
          k.heat += (k.target - k.heat) * dt * 1.4;
        } else {
          const ambientStrength = data.level === 2 ? 0.048 : 0.022;
          const ambientForce = data.ambientDrift * ambientStrength;
          k.heat = Math.max(0.12, Math.min(1.0, k.heat + ambientForce * dt));
        }
        if (k.feedbackTimer > 0) {
          k.feedbackTimer = Math.max(0, k.feedbackTimer - dt);
          if (k.feedbackTimer === 0) k.feedback = null;
        }
      }

      if (data.mode === GAME_MODES.PLAYING) {
        data.timeRemaining = Math.max(0, data.timeRemaining - dt);

        // Dissonant string tension hazard (active in Level 2)
        if (data.level === 2) {
          data.tensionTimer += dt;
          if (data.tensionTimer >= 8.5) {
            data.tensionTimer = 0;
            const idx = Math.floor(data.elapsed * 3) % data.strings.length;
            if (data.strings[idx].tension <= 0) {
              data.strings[idx].tension = 4.5; // 1.0s warning + 3.5s lock
              this.sound.playOverheatWarning();
            }
          }
        }
        for (const s of data.strings) {
          if (s.tension > 0) s.tension = Math.max(0, s.tension - dt);
        }

        // Update fragile cores inside each kiln zone
        let minCore = 100;
        let overheating = false;
        for (const k of data.kilns) {
          if (k.heat > k.safeMax) {
            overheating = true;
            const excess = (k.heat - k.safeMax) * 100;
            k.core = Math.max(0, k.core - (8 + excess * 0.65) * dt);
          }
          if (k.core < minCore) minCore = k.core;
        }
        data.coreCondition = minCore;

        if (overheating) {
          this.sound.playOverheatWarning();
        }

        if (minCore <= 0) {
          data.failReason = 'A fragile kiln core exceeded its safe temperature limit.';
          this.sound.playCoreMelt();
          this.state.setMode(GAME_MODES.FAILED);
          return;
        }

        // Lose if timer expires before matching all filament colors
        if (data.timeRemaining <= 0) {
          data.failReason = 'The level timer expired before the filaments were harmonized.';
          this.sound.playCoreMelt();
          this.state.setMode(GAME_MODES.FAILED);
          return;
        }

        // Win if all 6 filament colors match their targets while all cores are safe
        const allSafe = data.kilns.every((k) => k.core > 0 && k.heat <= k.safeMax);
        if (data.progress >= 100 && allSafe) {
          this.state.unlockNextLevel();
          this.sound.playMatchChime();
          this.state.setMode(GAME_MODES.WON);
          return;
        }

        // Throttled HUD sync (~4 Hz)
        this.hudSyncTimer += dt;
        if (this.hudSyncTimer >= 0.25) {
          this.hudSyncTimer = 0;
          this.state.notify();
        }
      }
    }

    // Update strings & paired filament glow decay
    for (const s of data.strings) {
      if (s.vibrate > 0.001) {
        s.phase += dt * 42;
        s.vibrate = Math.max(0, s.vibrate - dt * 1.4);
      } else {
        s.vibrate = 0;
      }
      // Filament slowly cools toward resting warmth
      s.filament = Math.max(0.22, s.filament - dt * 0.045);
    }

    // Update acoustic ripples
    for (let i = data.ripples.length - 1; i >= 0; i--) {
      const r = data.ripples[i];
      r.radius += dt * 150;
      r.alpha = 1 - r.radius / r.maxRadius;
      if (r.radius >= r.maxRadius) {
        data.ripples.splice(i, 1);
      }
    }
  }

  _updateDustMotes(dt) {
    for (const m of this.state.data.dustMotes) {
      m.y += m.speedY * dt;
      if (m.y < -12) {
        m.y = VIRTUAL_HEIGHT + 12;
      }
    }
  }

  _handlePointerDown(event) {
    const data = this.state.data;
    if (data.mode !== GAME_MODES.PLAYING) return;

    const pt = this.renderer.screenToVirtual(event.clientX, event.clientY);

    // 0. Check guided instruction dismiss/next pill in Level 1
    if (data.level === 1 && data.guideStep < 4 && pt.x >= 352 && pt.x <= 928 && pt.y >= 122 && pt.y <= 152) {
      data.guideStep = (data.guideStep + 1);
      this.state.notify();
      return;
    }

    // 1. Check bottom control panel buttons
    for (const btn of CONTROL_BUTTONS) {
      if (pt.x >= btn.x && pt.x <= btn.x + btn.w && pt.y >= btn.y && pt.y <= btn.y + btn.h) {
        this._triggerControl(btn.id, pt.x, pt.y, btn.accent);
        return;
      }
    }

    // 2. Check left kiln zones (click to stoke specific kiln)
    if (pt.x >= 44 && pt.x <= 270) {
      if (pt.y >= 165 && pt.y <= 345) {
        this.state.adjustKiln(1, 0.14);
        this.state.spawnRipple(156, 260, '#ffbe63');
        this.state.addScore(5);
        return;
      }
      if (pt.y >= 360 && pt.y <= 545) {
        this.state.adjustKiln(0, 0.14);
        this.state.spawnRipple(156, 455, '#ff9e44');
        this.state.addScore(5);
        return;
      }
    }

    // 3. Check soundboard-fret pyrometer rigs (fret controls & strings)
    const fretYs = [292, 344, 396];
    const fretTemps = [0.42, 0.62, 0.84];
    for (const s of data.strings) {
      const sx = VIRTUAL_WIDTH * s.xRatio;

      // Check the 3 distinct fret controls (I, II, III) along each rig
      for (let f = 0; f < fretYs.length; f++) {
        const fy = fretYs[f];
        if (Math.abs(pt.x - sx) <= 22 && Math.abs(pt.y - fy) <= 18) {
          if (s.tension > 0 && s.tension <= 3.5) {
            this.sound.playOverheatWarning();
            this.state.spawnRipple(sx, fy, '#ff5a5f');
            return;
          }
          s.activeFret = f;
          s.temp = fretTemps[f];
          s.vibrate = 1;
          s.filament = Math.min(1, s.filament + 0.35);

          // Fret interactions influence linked kiln zone temperature
          const kilnIndex = s.id < 3 ? 1 : 0; // Treble Kiln (1) for C4-E4, Bass Kiln (0) for G4-C5
          const heatDelta = f === 0 ? -0.07 : f === 2 ? 0.08 : (this.state.data.kilns[kilnIndex].target - this.state.data.kilns[kilnIndex].heat) * 0.25;
          this.state.adjustKiln(kilnIndex, heatDelta);

          const isMatch = this.state.isRigMatched(s);
          this.sound.playFretPluck(s.note, f);
          if (isMatch) this.sound.playMatchChime();
          this.state.spawnRipple(sx, fy, isMatch ? '#68d6c2' : s.color);
          this.state.addScore(isMatch ? 25 : 10);
          this.state.checkMatches();
          return;
        }
      }

      // Check plucking the string body directly
      if (Math.abs(pt.x - sx) <= 20 && pt.y >= 245 && pt.y <= 525) {
        s.vibrate = 1;
        s.filament = Math.min(1, s.filament + 0.3);
        this.state.spawnRipple(sx, pt.y, s.color);
        this.state.addScore(10);
        return;
      }
    }

    // 4. Fallback ambient ripple
    this.state.spawnRipple(pt.x, pt.y, '#68d6c2');
  }

  _triggerControl(id, x, y, color) {
    this.state.spawnRipple(x, y, color);
    switch (id) {
      case 'stoke':
        this.state.adjustKiln(0, 0.15);
        this.state.adjustKiln(1, 0.12);
        this.sound.playTempShift(true);
        this.state.addScore(5);
        break;
      case 'vent':
        this.state.adjustKiln(0, -0.18);
        this.state.adjustKiln(1, -0.18);
        this.sound.playTempShift(false);
        this.state.spawnRipple(160, 150, '#e6f5f0');
        break;
      case 'calibrate':
        this.state.calibratePyrometers();
        for (const s of this.state.data.strings) s.tension = 0;
        this.sound.playMatchChime();
        break;
      case 'chord':
        this.state.pulseAllStrings();
        for (const s of this.state.data.strings) s.tension = 0;
        this.sound.playMatchChime();
        break;
      case 'autodraft':
        this.state.toggleAutoDraft();
        this.sound.playTempShift(this.state.data.autoDraft);
        break;
      default:
        break;
    }
  }

  _handleKeyDown(event) {
    const { mode } = this.state.data;
    const key = event.key.toLowerCase();

    if (event.key === 'Escape' || key === 'p') {
      if (mode === GAME_MODES.PLAYING) {
        this.state.setMode(GAME_MODES.PAUSED);
      } else if (mode === GAME_MODES.PAUSED) {
        this.state.setMode(GAME_MODES.PLAYING);
      }
      return;
    }

    if (event.key === 'Enter') {
      if (mode === GAME_MODES.MENU) {
        this.state.loadLevel(1);
        this.state.setMode(GAME_MODES.PLAYING);
      } else if (mode === GAME_MODES.WON && this.state.data.level === 1) {
        this.state.loadLevel(2);
        this.state.setMode(GAME_MODES.PLAYING);
      } else if (mode === GAME_MODES.FAILED) {
        this.state.resetSession();
        this.state.setMode(GAME_MODES.PLAYING);
      }
      return;
    }

    if (key === 'm') {
      this.state.toggleMute();
      return;
    }

    // Instant restart shortcut [R] works in PLAYING, PAUSED, WON, or FAILED modes
    if (key === 'r' && mode !== GAME_MODES.MENU) {
      this.state.resetSession();
      this.state.setMode(GAME_MODES.PLAYING);
      return;
    }

    if (mode !== GAME_MODES.PLAYING) return;

    // Number keys 1-6 cycle the fret control (I -> II -> III) on each rig
    if (key >= '1' && key <= '6') {
      const rigIndex = Number(key) - 1;
      const s = this.state.data.strings[rigIndex];
      if (!s) return;
      const nextFret = (s.activeFret + 1) % 3;
      const fretYs = [292, 344, 396];
      const fretTemps = [0.42, 0.62, 0.84];
      const sx = VIRTUAL_WIDTH * s.xRatio;

      s.activeFret = nextFret;
      s.temp = fretTemps[nextFret];
      s.vibrate = 1;
      s.filament = Math.min(1, s.filament + 0.35);

      const kilnIndex = s.id < 3 ? 1 : 0;
      const kiln = this.state.data.kilns[kilnIndex];
      const heatDelta = nextFret === 0 ? -0.07 : nextFret === 2 ? 0.08 : (kiln.target - kiln.heat) * 0.25;
      this.state.adjustKiln(kilnIndex, heatDelta);

      const isMatch = this.state.isRigMatched(s);
      this.sound.playFretPluck(s.note, nextFret);
      if (isMatch) this.sound.playMatchChime();
      this.state.spawnRipple(sx, fretYs[nextFret], isMatch ? '#68d6c2' : s.color);
      this.state.addScore(isMatch ? 25 : 10);
      this.state.checkMatches();
      return;
    }

    // Control deck keyboard shortcuts
    if (key === 's') this._triggerControl('stoke', 174, 642, '#ff9e44');
    else if (key === 'v') this._triggerControl('vent', 390, 642, '#68d6c2');
    else if (key === 't') this._triggerControl('calibrate', 620, 642, '#f6d890');
    else if (key === ' ') {
      event.preventDefault();
      this._triggerControl('chord', 857, 642, '#8ee5d4');
    } else if (key === 'a') this._triggerControl('autodraft', 1093, 642, '#d4a656');
    else if (key === 'n' && this.state.data.level === 1 && this.state.data.guideStep < 4) {
      this.state.data.guideStep += 1;
      this.state.notify();
    }
  }
}
