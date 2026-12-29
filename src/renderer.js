import { VIRTUAL_WIDTH, VIRTUAL_HEIGHT, PALETTE } from './config.js';

/**
 * DPR-aware HTML5 Canvas renderer for the fantasy acoustic workshop.
 * Uses a fixed virtual coordinate space (1280x720) scaled responsively.
 */
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.dpr = 1;
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(rect.width * this.dpr));
    const height = Math.max(1, Math.floor(rect.height * this.dpr));

    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    // Cover-fit virtual space gently while preserving aspect ratio
    const scaleX = width / VIRTUAL_WIDTH;
    const scaleY = height / VIRTUAL_HEIGHT;
    this.scale = Math.min(scaleX, scaleY);
    this.offsetX = (width - VIRTUAL_WIDTH * this.scale) * 0.5;
    this.offsetY = (height - VIRTUAL_HEIGHT * this.scale) * 0.5;
  }

  /**
   * Convert a client pointer coordinate into virtual canvas coordinates.
   */
  screenToVirtual(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const px = (clientX - rect.left) * this.dpr;
    const py = (clientY - rect.top) * this.dpr;
    return {
      x: (px - this.offsetX) / this.scale,
      y: (py - this.offsetY) / this.scale,
    };
  }

  render(stateData) {
    const ctx = this.ctx;
    ctx.save();

    // Fill outer frame (if aspect ratio differs)
    ctx.fillStyle = PALETTE.beam;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Apply virtual space transform
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    this._drawWorkshopWalls(ctx, stateData.elapsed);
    this._drawArchedWindow(ctx, stateData.elapsed);
    this._drawHangingLantern(ctx, 210, 128, stateData.elapsed, 0);
    this._drawHangingLantern(ctx, 1070, 128, stateData.elapsed, 1.8);
    this._drawWallShelves(ctx);
    this._drawWorkbench(ctx);
    this._drawSoundboardAndStrings(ctx, stateData);
    this._drawAcousticRipples(ctx, stateData.ripples);
    this._drawDustMotes(ctx, stateData.dustMotes, stateData.elapsed);
    this._drawVignette(ctx);

    ctx.restore();
  }

  _drawWorkshopWalls(ctx, elapsed) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, VIRTUAL_HEIGHT);
    bgGrad.addColorStop(0, PALETTE.wallDark);
    bgGrad.addColorStop(0.55, PALETTE.wallMid);
    bgGrad.addColorStop(1, PALETTE.wallDark);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

    // Warm lantern glow pools on the back wall
    const flicker = 0.94 + Math.sin(elapsed * 3.1) * 0.04;
    this._drawGlow(ctx, 210, 190, 290 * flicker, 'rgba(255, 190, 99, 0.22)');
    this._drawGlow(ctx, 1070, 190, 290 * flicker, 'rgba(255, 190, 99, 0.22)');
    this._drawGlow(ctx, 640, 380, 340, 'rgba(104, 214, 194, 0.08)');

    // Vertical timber wall paneling
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = 2;
    for (let x = 64; x < VIRTUAL_WIDTH; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 510);
      ctx.stroke();
    }

    // Ceiling beam
    ctx.fillStyle = PALETTE.beam;
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, 34);
    ctx.fillStyle = PALETTE.beamEdge;
    ctx.fillRect(0, 32, VIRTUAL_WIDTH, 3);
  }

  _drawArchedWindow(ctx, elapsed) {
    const cx = 640;
    const baseY = 390;
    const radius = 148;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, baseY - 125, radius, Math.PI, 0, false);
    ctx.lineTo(cx + radius, baseY);
    ctx.lineTo(cx - radius, baseY);
    ctx.closePath();

    const skyGrad = ctx.createLinearGradient(cx, baseY - 275, cx, baseY);
    skyGrad.addColorStop(0, '#10202e');
    skyGrad.addColorStop(0.65, '#1d3847');
    skyGrad.addColorStop(1, '#355c63');
    ctx.fillStyle = skyGrad;
    ctx.fill();

    // Subtle moonlight shimmer
    const shimmer = 0.08 + Math.sin(elapsed * 0.9) * 0.025;
    ctx.fillStyle = `rgba(142, 229, 212, ${shimmer})`;
    ctx.fill();

    // Wooden window mullions
    ctx.lineWidth = 8;
    ctx.strokeStyle = PALETTE.beam;
    ctx.stroke();

    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx, baseY - 273);
    ctx.lineTo(cx, baseY);
    ctx.moveTo(cx - radius, baseY - 125);
    ctx.lineTo(cx + radius, baseY - 125);
    ctx.stroke();
    ctx.restore();
  }

  _drawHangingLantern(ctx, x, y, elapsed, offset) {
    const sway = Math.sin(elapsed * 1.15 + offset) * 0.035;
    ctx.save();
    ctx.translate(x, 32);
    ctx.rotate(sway);

    // Chain
    ctx.strokeStyle = PALETTE.brassDark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, y - 32);
    ctx.stroke();

    // Lantern cap
    const ly = y - 32;
    ctx.fillStyle = PALETTE.brass;
    ctx.beginPath();
    ctx.moveTo(-22, ly + 8);
    ctx.lineTo(0, ly - 8);
    ctx.lineTo(22, ly + 8);
    ctx.closePath();
    ctx.fill();

    // Glass core
    const grad = ctx.createRadialGradient(0, ly + 28, 4, 0, ly + 28, 28);
    grad.addColorStop(0, '#fff7d6');
    grad.addColorStop(0.5, PALETTE.amberLight);
    grad.addColorStop(1, 'rgba(255, 160, 50, 0.25)');
    ctx.fillStyle = grad;
    ctx.fillRect(-14, ly + 8, 28, 38);

    // Brass cage frame
    ctx.strokeStyle = PALETTE.brassDark;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-14, ly + 8, 28, 38);

    // Base
    ctx.fillStyle = PALETTE.brass;
    ctx.fillRect(-18, ly + 46, 36, 7);

    ctx.restore();
  }

  _drawWallShelves(ctx) {
    // Left shelf
    this._drawShelf(ctx, 90, 315, 290);
    // Right shelf
    this._drawShelf(ctx, 900, 315, 290);

    // Tuning forks & jars on left shelf
    ctx.fillStyle = PALETTE.brass;
    ctx.fillRect(140, 265, 6, 50);
    ctx.fillRect(160, 265, 6, 50);
    ctx.fillRect(140, 305, 26, 6);

    ctx.fillStyle = 'rgba(104, 214, 194, 0.48)';
    ctx.beginPath();
    ctx.roundRect(220, 270, 34, 45, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.brassDim || 'rgba(212,166,86,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Blueprint scroll on right shelf
    ctx.fillStyle = PALETTE.parchment;
    ctx.beginPath();
    ctx.roundRect(960, 294, 120, 20, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.brass;
    ctx.fillRect(1015, 293, 10, 22);
  }

  _drawShelf(ctx, x, y, w) {
    ctx.fillStyle = PALETTE.beamEdge;
    ctx.fillRect(x, y, w, 12);
    ctx.fillStyle = PALETTE.beam;
    ctx.fillRect(x, y + 12, w, 6);
  }

  _drawWorkbench(ctx) {
    // Perspective workbench surface
    const benchGrad = ctx.createLinearGradient(0, 480, 0, VIRTUAL_HEIGHT);
    benchGrad.addColorStop(0, PALETTE.benchTop);
    benchGrad.addColorStop(0.35, PALETTE.benchMid);
    benchGrad.addColorStop(1, PALETTE.benchDark);
    ctx.fillStyle = benchGrad;
    ctx.beginPath();
    ctx.moveTo(40, 485);
    ctx.lineTo(VIRTUAL_WIDTH - 40, 485);
    ctx.lineTo(VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
    ctx.lineTo(0, VIRTUAL_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Subtle brass bevel on bench edge
    ctx.fillStyle = PALETTE.brass;
    ctx.fillRect(40, 485, VIRTUAL_WIDTH - 80, 4);

    // Subtle wood grain lines
    ctx.strokeStyle = 'rgba(28, 16, 8, 0.25)';
    ctx.lineWidth = 1.5;
    for (let y = 515; y < VIRTUAL_HEIGHT; y += 28) {
      ctx.beginPath();
      ctx.moveTo(20, y);
      ctx.bezierCurveTo(420, y - 6, 860, y + 8, VIRTUAL_WIDTH - 20, y - 2);
      ctx.stroke();
    }
  }

  _drawSoundboardAndStrings(ctx, stateData) {
    const boardX = 370;
    const boardY = 235;
    const boardW = 540;
    const boardH = 380;

    // Shadow under instrument soundboard
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.roundRect(boardX + 10, boardY + 14, boardW, boardH, 24);
    ctx.fill();

    // Spruce acoustic soundboard
    const spruceGrad = ctx.createLinearGradient(boardX, boardY, boardX + boardW, boardY + boardH);
    spruceGrad.addColorStop(0, PALETTE.spruceLight);
    spruceGrad.addColorStop(0.5, PALETTE.spruceMid);
    spruceGrad.addColorStop(1, PALETTE.spruceDark);
    ctx.fillStyle = spruceGrad;
    ctx.beginPath();
    ctx.roundRect(boardX, boardY, boardW, boardH, 24);
    ctx.fill();

    // Brass trim border
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Rosette soundhole
    const holeX = VIRTUAL_WIDTH * 0.5;
    const holeY = boardY + 190;
    ctx.fillStyle = '#180e08';
    ctx.beginPath();
    ctx.arc(holeX, holeY, 68, 0, Math.PI * 2);
    ctx.fill();

    // Inlaid aether ring around soundhole
    ctx.strokeStyle = PALETTE.aetherTeal;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(holeX, holeY, 78, 0, Math.PI * 2);
    ctx.stroke();

    // Top nut & bottom bridge
    ctx.fillStyle = PALETTE.beam;
    ctx.fillRect(boardX + 55, boardY + 46, boardW - 110, 12);
    ctx.fillRect(boardX + 55, boardY + boardH - 58, boardW - 110, 14);

    // Interactive resonant strings
    const topY = boardY + 52;
    const bottomY = boardY + boardH - 50;
    const midY = (topY + bottomY) * 0.5;

    for (const s of stateData.strings) {
      const sx = VIRTUAL_WIDTH * s.xRatio;
      const offset = Math.sin(s.phase) * s.vibrate * 14;

      ctx.save();
      ctx.strokeStyle = s.vibrate > 0.05 ? s.color : '#f5ebd6';
      ctx.lineWidth = 2.2 + s.vibrate * 1.8;
      if (s.vibrate > 0.05) {
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 12 * s.vibrate;
      }

      ctx.beginPath();
      ctx.moveTo(sx, topY);
      ctx.quadraticCurveTo(sx + offset, midY, sx, bottomY);
      ctx.stroke();
      ctx.restore();

      // Tuning peg dot
      ctx.fillStyle = PALETTE.brassBright;
      ctx.beginPath();
      ctx.arc(sx, topY - 18, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawAcousticRipples(ctx, ripples) {
    for (const r of ripples) {
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = Math.max(0, r.alpha);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawDustMotes(ctx, motes, elapsed) {
    ctx.save();
    for (const m of motes) {
      const x = m.x + Math.sin(elapsed * 0.6 + m.phase) * m.drift;
      ctx.globalAlpha = m.alpha;
      ctx.fillStyle = PALETTE.brassBright;
      ctx.beginPath();
      ctx.arc(x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawVignette(ctx) {
    const vig = ctx.createRadialGradient(
      VIRTUAL_WIDTH * 0.5,
      VIRTUAL_HEIGHT * 0.48,
      VIRTUAL_WIDTH * 0.28,
      VIRTUAL_WIDTH * 0.5,
      VIRTUAL_HEIGHT * 0.5,
      VIRTUAL_WIDTH * 0.68
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(8, 4, 2, 0.55)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
  }

  _drawGlow(ctx, x, y, radius, color) {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}
