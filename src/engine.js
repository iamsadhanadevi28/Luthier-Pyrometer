import { FIXED_DT, MAX_FRAME_DT, VIRTUAL_WIDTH, VIRTUAL_HEIGHT, GAME_MODES } from './config.js';

/**
 * Fixed-timestep game loop, input routing, and simulation update system.
 */
export class GameEngine {
  constructor(state, renderer) {
    this.state = state;
    this.renderer = renderer;
    this.rafId = null;
    this.lastTime = 0;
    this.accumulator = 0;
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
    // Ambient workshop motion continues on MENU so the scene feels alive
    if (data.mode !== GAME_MODES.PAUSED) {
      data.elapsed += dt;
      this._updateDustMotes(dt);
    }

    // Update string vibrations
    for (const s of data.strings) {
      if (s.vibrate > 0.001) {
        s.phase += dt * 42;
        s.vibrate = Math.max(0, s.vibrate - dt * 1.45);
      } else {
        s.vibrate = 0;
      }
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

    // Check if the click is close to any acoustic string
    let plucked = false;
    for (const s of data.strings) {
      const sx = VIRTUAL_WIDTH * s.xRatio;
      if (Math.abs(pt.x - sx) <= 24 && pt.y >= 260 && pt.y <= 590) {
        s.vibrate = 1;
        this.state.spawnRipple(sx, pt.y, s.color);
        this.state.addScore(10);
        plucked = true;
        break;
      }
    }

    if (!plucked) {
      this.state.spawnRipple(pt.x, pt.y, '#68d6c2');
    }
  }

  _handleKeyDown(event) {
    const { mode } = this.state.data;
    if (event.key === 'Escape' || event.key.toLowerCase() === 'p') {
      if (mode === GAME_MODES.PLAYING) {
        this.state.setMode(GAME_MODES.PAUSED);
      } else if (mode === GAME_MODES.PAUSED) {
        this.state.setMode(GAME_MODES.PLAYING);
      }
    } else if (event.key === 'Enter' && mode === GAME_MODES.MENU) {
      this.state.resetSession();
      this.state.setMode(GAME_MODES.PLAYING);
    } else if (event.key.toLowerCase() === 'm') {
      this.state.toggleMute();
    }
  }
}
