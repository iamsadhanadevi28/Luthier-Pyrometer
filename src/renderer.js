import { VIRTUAL_WIDTH, VIRTUAL_HEIGHT, PALETTE } from './config.js';

/**
 * DPR-aware HTML5 Canvas renderer for the fantasy acoustic workshop.
 * Uses a fixed virtual coordinate space (1280x720) scaled responsively.
 *
 * Layered art direction: warm amber kiln & filament glow contrasted against
 * cool moonlit stone & aether teal resonance accents.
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

    const scaleX = width / VIRTUAL_WIDTH;
    const scaleY = height / VIRTUAL_HEIGHT;
    this.scale = Math.min(scaleX, scaleY);
    this.offsetX = (width - VIRTUAL_WIDTH * this.scale) * 0.5;
    this.offsetY = (height - VIRTUAL_HEIGHT * this.scale) * 0.5;
  }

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
    const t = stateData.elapsed;
    ctx.save();

    ctx.fillStyle = PALETTE.beam;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    // 1. Architecture & atmospheric depth
    this._drawWorkshopWalls(ctx, t);
    this._drawArchedWindow(ctx, t);
    this._drawTimberRafters(ctx);
    this._drawHangingInstruments(ctx, t);

    // 2. Overhead pipe network & glowing filament festoon
    this._drawPipeNetwork(ctx, t);
    this._drawGlowingFilaments(ctx, t);

    // 3. Side stations: magical kiln (left) & blueprint/tuning station (right)
    this._drawWallShelves(ctx, t);
    this._drawMagicalKiln(ctx, 172, 438, t);
    this._drawRightBlueprintStand(ctx, 1085, 438, t);

    // 4. Temperature & resonance gauges mounted on pipes
    this._drawTempGauge(ctx, 312, 232, 34, 0.72 + Math.sin(t * 1.3) * 0.08, 'KILN', '#ff9e44');
    this._drawTempGauge(ctx, 968, 232, 32, 0.48 + Math.sin(t * 0.9 + 1.1) * 0.06, 'AETHER', '#68d6c2');
    this._drawTempGauge(ctx, 336, 468, 24, 0.65 + Math.sin(t * 2.1) * 0.05, '°R', '#ffbe63');

    // 5. Foreground workbench & tools
    this._drawWorkbench(ctx);
    this._drawBenchProps(ctx, t);

    // 6. Centerpiece spruce acoustic soundboard & interactive strings
    this._drawSoundboardAndStrings(ctx, stateData);

    // 7. Dynamic FX & lighting polish
    this._drawAcousticRipples(ctx, stateData.ripples);
    this._drawKilnEmbers(ctx, t);
    this._drawDustMotes(ctx, stateData.dustMotes, t);
    this._drawVignette(ctx);

    ctx.restore();
  }

  _drawWorkshopWalls(ctx, t) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, VIRTUAL_HEIGHT);
    bgGrad.addColorStop(0, '#140c08');
    bgGrad.addColorStop(0.5, PALETTE.wallMid);
    bgGrad.addColorStop(1, '#1a100a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

    // Subtle stone/masonry texture in background upper band
    ctx.fillStyle = 'rgba(255, 224, 180, 0.02)';
    for (let row = 0; row < 10; row++) {
      const y = 40 + row * 44;
      const offset = (row % 2) * 38;
      for (let x = -38; x < VIRTUAL_WIDTH; x += 76) {
        ctx.fillRect(x + offset, y, 70, 38);
      }
    }

    // Vertical timber paneling along lower wall
    ctx.fillStyle = '#21140d';
    ctx.fillRect(0, 390, VIRTUAL_WIDTH, 130);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 2;
    for (let x = 48; x < VIRTUAL_WIDTH; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 390);
      ctx.lineTo(x, 520);
      ctx.stroke();
    }

    // Wainscot molding rail
    ctx.fillStyle = PALETTE.beamEdge;
    ctx.fillRect(0, 388, VIRTUAL_WIDTH, 6);
    ctx.fillStyle = PALETTE.beam;
    ctx.fillRect(0, 394, VIRTUAL_WIDTH, 5);

    // Ambient warm & cool lighting pools
    const kilnPulse = 0.92 + Math.sin(t * 2.8) * 0.06;
    this._drawGlow(ctx, 185, 420, 310 * kilnPulse, 'rgba(255, 132, 40, 0.28)');
    this._drawGlow(ctx, 210, 185, 220, 'rgba(255, 190, 99, 0.14)');
    this._drawGlow(ctx, 1080, 185, 240, 'rgba(255, 190, 99, 0.16)');
    this._drawGlow(ctx, 640, 320, 360, 'rgba(104, 214, 194, 0.11)');
  }

  _drawTimberRafters(ctx) {
    // Ceiling main beam
    ctx.fillStyle = PALETTE.beam;
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, 34);
    ctx.fillStyle = PALETTE.beamEdge;
    ctx.fillRect(0, 32, VIRTUAL_WIDTH, 4);

    // Heavy timber pillars framing the workshop
    const pillarXs = [0, 352, 888, 1240];
    for (const px of pillarXs) {
      const grad = ctx.createLinearGradient(px, 0, px + 40, 0);
      grad.addColorStop(0, '#120a06');
      grad.addColorStop(0.5, '#2b190f');
      grad.addColorStop(1, '#120a06');
      ctx.fillStyle = grad;
      ctx.fillRect(px, 34, 40, 480);

      // Decorative diagonal knee braces at top
      ctx.strokeStyle = PALETTE.beamEdge;
      ctx.lineWidth = 2;
      ctx.strokeRect(px, 34, 40, 480);
    }

    // Iron bracket straps on pillars
    ctx.fillStyle = '#2d241e';
    for (const px of [352, 888]) {
      ctx.fillRect(px - 2, 140, 44, 10);
      ctx.fillRect(px - 2, 340, 44, 10);
      ctx.fillStyle = PALETTE.brass;
      ctx.beginPath();
      ctx.arc(px + 8, 145, 2.5, 0, Math.PI * 2);
      ctx.arc(px + 32, 145, 2.5, 0, Math.PI * 2);
      ctx.arc(px + 8, 345, 2.5, 0, Math.PI * 2);
      ctx.arc(px + 32, 345, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2d241e';
    }
  }

  _drawArchedWindow(ctx, t) {
    const cx = 640;
    const baseY = 390;
    const radius = 162;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, baseY - 140, radius, Math.PI, 0, false);
    ctx.lineTo(cx + radius, baseY);
    ctx.lineTo(cx - radius, baseY);
    ctx.closePath();

    // Moonlit twilight sky
    const skyGrad = ctx.createLinearGradient(cx, baseY - 305, cx, baseY);
    skyGrad.addColorStop(0, '#0d1b28');
    skyGrad.addColorStop(0.58, '#1a3647');
    skyGrad.addColorStop(1, '#315d68');
    ctx.fillStyle = skyGrad;
    ctx.fill();

    // Clip interior window details
    ctx.save();
    ctx.clip();

    // Distant stars
    ctx.fillStyle = 'rgba(245, 235, 214, 0.72)';
    const stars = [
      [540, 155, 1.8], [585, 128, 1.2], [690, 140, 2.0],
      [735, 175, 1.3], [515, 215, 1.1], [760, 210, 1.4],
      [625, 178, 1.1], [670, 200, 1.2],
    ];
    for (const [sx, sy, sr] of stars) {
      ctx.globalAlpha = 0.55 + Math.sin(t * 2 + sx) * 0.35;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Crescent moon
    ctx.fillStyle = '#f2e8cf';
    ctx.beginPath();
    ctx.arc(708, 168, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#142b3a';
    ctx.beginPath();
    ctx.arc(698, 162, 19, 0, Math.PI * 2);
    ctx.fill();

    // Subtle moonlight rays
    const rayGrad = ctx.createLinearGradient(cx, 120, cx, 420);
    rayGrad.addColorStop(0, 'rgba(142, 229, 212, 0.14)');
    rayGrad.addColorStop(1, 'rgba(142, 229, 212, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(590, 110);
    ctx.lineTo(730, 110);
    ctx.lineTo(780, 410);
    ctx.lineTo(520, 410);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    // Ornate stone/wood arch frame
    ctx.lineWidth = 10;
    ctx.strokeStyle = PALETTE.beam;
    ctx.stroke();

    // Mullions & acoustic rose tracery
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#1b110b';
    ctx.beginPath();
    ctx.moveTo(cx, baseY - 302);
    ctx.lineTo(cx, baseY);
    ctx.moveTo(cx - radius, baseY - 140);
    ctx.lineTo(cx + radius, baseY - 140);
    ctx.stroke();

    // Small stained-glass rose ring in upper arch
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, baseY - 210, 32, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  _drawHangingInstruments(ctx, t) {
    // Hanging lute silhouette (upper left inner wall)
    const swayL = Math.sin(t * 0.8) * 0.02;
    ctx.save();
    ctx.translate(425, 92);
    ctx.rotate(swayL);
    ctx.strokeStyle = PALETTE.brassDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -58);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.fillStyle = '#4e2d18';
    ctx.beginPath();
    ctx.ellipse(0, 56, 26, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#2a160c';
    ctx.fillRect(-5, 0, 10, 34);
    ctx.beginPath();
    ctx.arc(0, 54, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Hanging lyre silhouette (upper right inner wall)
    const swayR = Math.sin(t * 0.75 + 1.5) * 0.02;
    ctx.save();
    ctx.translate(852, 92);
    ctx.rotate(swayR);
    ctx.strokeStyle = PALETTE.brassDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -58);
    ctx.lineTo(0, 10);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 48, 22, 0.2 * Math.PI, 0.8 * Math.PI, false);
    ctx.moveTo(-18, 56);
    ctx.bezierCurveTo(-24, 30, -14, 18, -8, 12);
    ctx.moveTo(18, 56);
    ctx.bezierCurveTo(24, 30, 14, 18, 8, 12);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(245, 235, 214, 0.65)';
    ctx.lineWidth = 1;
    for (let sx = -8; sx <= 8; sx += 4) {
      ctx.beginPath();
      ctx.moveTo(sx, 14);
      ctx.lineTo(sx, 62);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawPipeNetwork(ctx, t) {
    // Main copper/brass acoustic steam pipes connecting kiln to ceiling and right station
    const drawPipe = (x1, y1, x2, y2, thickness = 16) => {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Dark shadow edge
      ctx.strokeStyle = '#1b1109';
      ctx.lineWidth = thickness + 6;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Burnished copper body
      ctx.strokeStyle = '#8a5630';
      ctx.lineWidth = thickness;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Specular brass highlight strip
      ctx.strokeStyle = '#e8b970';
      ctx.lineWidth = Math.max(2, thickness * 0.22);
      ctx.beginPath();
      ctx.moveTo(x1, y1 - thickness * 0.2);
      ctx.lineTo(x2, y2 - thickness * 0.2);
      ctx.stroke();
      ctx.restore();
    };

    // Left vertical flue from kiln up to ceiling
    drawPipe(172, 260, 172, 58, 24);
    // Horizontal main manifold across top
    drawPipe(172, 58, 1108, 58, 18);
    // Left feeder pipe curving down to left gauge
    drawPipe(312, 58, 312, 232, 14);
    drawPipe(312, 232, 312, 485, 12);
    // Right feeder pipe down to right gauge and blueprint bench
    drawPipe(968, 58, 968, 232, 14);
    drawPipe(968, 232, 968, 485, 12);

    // Pipe flanges / brass collars
    const collars = [
      [172, 130, 32, 8], [172, 210, 32, 8],
      [312, 125, 22, 7], [968, 125, 22, 7],
      [510, 58, 8, 26], [770, 58, 8, 26],
    ];
    ctx.fillStyle = PALETTE.brass;
    for (const [cx, cy, cw, ch] of collars) {
      ctx.fillRect(cx - cw * 0.5, cy - ch * 0.5, cw, ch);
      ctx.strokeStyle = PALETTE.beam;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - cw * 0.5, cy - ch * 0.5, cw, ch);
    }

    // Subtle rising steam wisp from pipe valve near left gauge
    const puffPhase = (t * 0.55) % 1;
    ctx.save();
    ctx.globalAlpha = (1 - puffPhase) * 0.28;
    ctx.fillStyle = '#e6f5f0';
    ctx.beginPath();
    ctx.arc(312 + Math.sin(t * 2) * 5, 195 - puffPhase * 46, 6 + puffPhase * 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawGlowingFilaments(ctx, t) {
    // Overhead festoon cord draped across the workshop
    ctx.save();
    ctx.strokeStyle = '#1b110b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(40, 74);
    ctx.quadraticCurveTo(360, 148, 640, 96);
    ctx.quadraticCurveTo(920, 148, 1240, 74);
    ctx.stroke();

    // Hanging glowing filament bulbs
    const bulbs = [
      { x: 130, y: 102, len: 30, color: '#ffbe63', core: '#fff5cc', phase: 0.2 },
      { x: 255, y: 120, len: 42, color: '#ffae4a', core: '#fff0b8', phase: 1.4 },
      { x: 465, y: 118, len: 36, color: '#68d6c2', core: '#e6fffa', phase: 2.3 },
      { x: 815, y: 118, len: 36, color: '#68d6c2', core: '#e6fffa', phase: 3.1 },
      { x: 1025, y: 120, len: 42, color: '#ffbe63', core: '#fff5cc', phase: 0.9 },
      { x: 1150, y: 102, len: 30, color: '#ffae4a', core: '#fff0b8', phase: 2.8 },
    ];

    for (const b of bulbs) {
      const sway = Math.sin(t * 1.1 + b.phase) * 2.5;
      const bx = b.x + sway;
      const by = b.y + b.len;
      const pulse = 0.88 + Math.sin(t * 3.4 + b.phase) * 0.12;

      // Wire drop
      ctx.strokeStyle = PALETTE.brassDark;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(bx, by - 12);
      ctx.stroke();

      // Soft atmospheric halo
      this._drawGlow(ctx, bx, by + 4, 62 * pulse, b.color === '#68d6c2'
        ? 'rgba(104, 214, 194, 0.22)'
        : 'rgba(255, 184, 82, 0.24)');

      // Brass socket cap
      ctx.fillStyle = PALETTE.brass;
      ctx.beginPath();
      ctx.roundRect(bx - 7, by - 16, 14, 10, 3);
      ctx.fill();

      // Glass bulb
      ctx.fillStyle = 'rgba(255, 248, 224, 0.22)';
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(bx, by + 4, 11, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing coiled filament inside
      ctx.strokeStyle = b.core;
      ctx.lineWidth = 1.6;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(bx - 4, by - 5);
      ctx.lineTo(bx - 3, by + 6);
      ctx.lineTo(bx, by + 1);
      ctx.lineTo(bx + 3, by + 6);
      ctx.lineTo(bx + 4, by - 5);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  _drawWallShelves(ctx, t) {
    // Left shelf above kiln
    this._drawShelf(ctx, 56, 206, 220);
    // Right shelf above blueprint station
    this._drawShelf(ctx, 1004, 250, 220);

    // Left shelf potions & resin jars
    this._drawJar(ctx, 88, 174, 24, 32, 'rgba(104, 214, 194, 0.52)');
    this._drawJar(ctx, 126, 166, 28, 40, 'rgba(255, 166, 66, 0.55)');

    // Right shelf: coiled brass wire & glowing crystal vial
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(1056, 232, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(1056, 232, 10, 0, Math.PI * 2);
    ctx.stroke();

    // Glowing aether vial
    const glowA = 0.5 + Math.sin(t * 2.2) * 0.12;
    this._drawJar(ctx, 1110, 210, 26, 40, `rgba(104, 214, 194, ${glowA})`);
    // Rolled parchment blueprints
    ctx.fillStyle = PALETTE.parchment;
    ctx.beginPath();
    ctx.roundRect(1148, 234, 62, 16, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.brass;
    ctx.fillRect(1176, 233, 6, 18);
  }

  _drawJar(ctx, x, y, w, h, liquidColor) {
    ctx.fillStyle = liquidColor;
    ctx.beginPath();
    ctx.roundRect(x, y + 6, w, h - 6, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 235, 214, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#5c3c24';
    ctx.fillRect(x + w * 0.25, y, w * 0.5, 8);
  }

  _drawShelf(ctx, x, y, w) {
    ctx.fillStyle = PALETTE.beamEdge;
    ctx.fillRect(x, y, w, 11);
    ctx.fillStyle = PALETTE.beam;
    ctx.fillRect(x, y + 11, w, 6);
  }

  _drawMagicalKiln(ctx, cx, baseY, t) {
    const pulse = 0.85 + Math.sin(t * 3.6) * 0.15;

    ctx.save();
    // Kiln masonry base pedestal
    ctx.fillStyle = '#2d231d';
    ctx.beginPath();
    ctx.roundRect(cx - 106, baseY, 212, 52, 6);
    ctx.fill();
    ctx.strokeStyle = '#140e0a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Domed stone & bronze kiln chamber
    const domeGrad = ctx.createRadialGradient(cx - 24, baseY - 82, 12, cx, baseY - 60, 118);
    domeGrad.addColorStop(0, '#594233');
    domeGrad.addColorStop(0.55, '#33241c');
    domeGrad.addColorStop(1, '#1b120d');
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(cx, baseY - 12, 96, Math.PI, 0, false);
    ctx.lineTo(cx + 96, baseY + 4);
    ctx.lineTo(cx - 96, baseY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.brassDark;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Brass reinforcement bands around kiln dome
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 96, baseY - 18);
    ctx.lineTo(cx + 96, baseY - 18);
    ctx.stroke();

    // Glowing arcane furnace hearth opening
    const fireGrad = ctx.createRadialGradient(cx, baseY - 36, 6, cx, baseY - 36, 62 * pulse);
    fireGrad.addColorStop(0, '#fff7cc');
    fireGrad.addColorStop(0.32, '#ffae3b');
    fireGrad.addColorStop(0.68, '#d94d1a');
    fireGrad.addColorStop(1, '#3b1206');

    ctx.fillStyle = fireGrad;
    ctx.beginPath();
    ctx.arc(cx, baseY - 32, 46, Math.PI, 0, false);
    ctx.lineTo(cx + 46, baseY + 2);
    ctx.lineTo(cx - 46, baseY + 2);
    ctx.closePath();
    ctx.fill();

    // Subtle floating rune arc inside furnace glow
    ctx.strokeStyle = `rgba(255, 240, 178, ${0.45 * pulse})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, baseY - 32, 26, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Iron hearth grate bars
    ctx.strokeStyle = '#1b110c';
    ctx.lineWidth = 4;
    for (let gx = cx - 28; gx <= cx + 28; gx += 14) {
      ctx.beginPath();
      ctx.moveTo(gx, baseY - 76);
      ctx.lineTo(gx, baseY + 2);
      ctx.stroke();
    }

    // Thick brass arch rim around hearth
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, baseY - 32, 48, Math.PI, 0, false);
    ctx.stroke();

    // Glowing kiln rune sigil on dome forehead
    ctx.fillStyle = `rgba(255, 198, 92, ${0.65 + Math.sin(t * 2.4) * 0.25})`;
    ctx.beginPath();
    ctx.arc(cx, baseY - 94, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawRightBlueprintStand(ctx, cx, baseY, t) {
    ctx.save();
    // Wooden drafting cabinet
    ctx.fillStyle = '#331f14';
    ctx.beginPath();
    ctx.roundRect(cx - 98, baseY - 58, 196, 110, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.brassDark;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Mounted parchment schematic
    ctx.fillStyle = PALETTE.parchment;
    ctx.beginPath();
    ctx.roundRect(cx - 82, baseY - 146, 164, 112, 4);
    ctx.fill();
    ctx.strokeStyle = PALETTE.parchmentShadow;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Faint blueprint ink lines of an acoustic lute
    ctx.strokeStyle = 'rgba(43, 27, 16, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(cx - 10, baseY - 82, 24, 32, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - 10, baseY - 82, 9, 0, Math.PI * 2);
    ctx.stroke();
    // Technical dimension ticks
    ctx.beginPath();
    ctx.moveTo(cx + 28, baseY - 118);
    ctx.lineTo(cx + 66, baseY - 118);
    ctx.moveTo(cx + 28, baseY - 102);
    ctx.lineTo(cx + 58, baseY - 102);
    ctx.moveTo(cx + 28, baseY - 86);
    ctx.lineTo(cx + 64, baseY - 86);
    ctx.stroke();

    // Glowing aether tuning crystal resting beside blueprint
    const crystalY = baseY - 62 + Math.sin(t * 1.9) * 3;
    this._drawGlow(ctx, cx + 62, crystalY, 34, 'rgba(104, 214, 194, 0.35)');
    ctx.fillStyle = '#68d6c2';
    ctx.beginPath();
    ctx.moveTo(cx + 62, crystalY - 16);
    ctx.lineTo(cx + 72, crystalY);
    ctx.lineTo(cx + 62, crystalY + 14);
    ctx.lineTo(cx + 52, crystalY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e6fffa';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.restore();
  }

  _drawTempGauge(ctx, x, y, r, value01, label, accentColor) {
    ctx.save();
    // Outer brass bezel
    ctx.fillStyle = '#241811';
    ctx.beginPath();
    ctx.arc(x, y, r + 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Aged parchment dial face
    ctx.fillStyle = '#efe2c6';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Colored heat arc band
    const startAngle = Math.PI * 0.78;
    const endAngle = Math.PI * 2.22;
    ctx.strokeStyle = 'rgba(43, 27, 16, 0.25)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r - 6, startAngle, endAngle);
    ctx.stroke();

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r - 6, startAngle, startAngle + (endAngle - startAngle) * value01);
    ctx.stroke();

    // Needle
    const needleAngle = startAngle + (endAngle - startAngle) * value01;
    ctx.strokeStyle = '#2b1b10';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(
      x + Math.cos(needleAngle) * (r - 9),
      y + Math.sin(needleAngle) * (r - 9)
    );
    ctx.stroke();

    // Center rivet
    ctx.fillStyle = PALETTE.brassDark;
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Tiny dial label
    if (r >= 26) {
      ctx.fillStyle = '#3b2416';
      ctx.font = 'bold 8px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x, y + r * 0.52);
    }
    ctx.restore();
  }

  _drawWorkbench(ctx) {
    const benchGrad = ctx.createLinearGradient(0, 480, 0, VIRTUAL_HEIGHT);
    benchGrad.addColorStop(0, PALETTE.benchTop);
    benchGrad.addColorStop(0.32, PALETTE.benchMid);
    benchGrad.addColorStop(1, PALETTE.benchDark);
    ctx.fillStyle = benchGrad;
    ctx.beginPath();
    ctx.moveTo(24, 485);
    ctx.lineTo(VIRTUAL_WIDTH - 24, 485);
    ctx.lineTo(VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
    ctx.lineTo(0, VIRTUAL_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Brass edge molding
    ctx.fillStyle = PALETTE.brass;
    ctx.fillRect(24, 485, VIRTUAL_WIDTH - 48, 5);
    ctx.fillStyle = '#1d1008';
    ctx.fillRect(24, 490, VIRTUAL_WIDTH - 48, 3);

    // Rich wood grain curves
    ctx.strokeStyle = 'rgba(28, 16, 8, 0.28)';
    ctx.lineWidth = 1.6;
    for (let y = 516; y < VIRTUAL_HEIGHT; y += 26) {
      ctx.beginPath();
      ctx.moveTo(12, y);
      ctx.bezierCurveTo(420, y - 8, 860, y + 8, VIRTUAL_WIDTH - 12, y - 2);
      ctx.stroke();
    }
  }

  _drawBenchProps(ctx, t) {
    // Left bench: brass tuning fork resting on cloth
    ctx.save();
    ctx.fillStyle = '#243c3d';
    ctx.beginPath();
    ctx.roundRect(78, 535, 195, 118, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.brassDark;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Tuning fork
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(148, 558);
    ctx.lineTo(148, 608);
    ctx.moveTo(170, 558);
    ctx.lineTo(170, 608);
    ctx.arc(159, 608, 11, 0, Math.PI, false);
    ctx.moveTo(159, 619);
    ctx.lineTo(159, 636);
    ctx.stroke();

    // Chisel & wooden mallet
    ctx.fillStyle = '#9aa1a6';
    ctx.fillRect(212, 556, 8, 38);
    ctx.fillStyle = '#5e341c';
    ctx.fillRect(209, 594, 14, 34);

    // Right bench: glowing filament lantern & brass calipers
    const glow = 0.24 + Math.sin(t * 3.1) * 0.05;
    this._drawGlow(ctx, 1072, 568, 76, `rgba(255, 190, 99, ${glow})`);
    ctx.fillStyle = PALETTE.brass;
    ctx.beginPath();
    ctx.roundRect(1050, 598, 44, 12, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 240, 190, 0.25)';
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(1072, 568, 18, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Warm filament core
    ctx.strokeStyle = '#fff5cc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1066, 586);
    ctx.lineTo(1068, 556);
    ctx.lineTo(1072, 568);
    ctx.lineTo(1076, 556);
    ctx.lineTo(1078, 586);
    ctx.stroke();

    ctx.restore();
  }

  _drawSoundboardAndStrings(ctx, stateData) {
    const boardX = 370;
    const boardY = 235;
    const boardW = 540;
    const boardH = 380;

    // Grounded contact shadow on workbench
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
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

    // Subtle spruce vertical grain
    ctx.strokeStyle = 'rgba(110, 68, 28, 0.14)';
    ctx.lineWidth = 1.2;
    for (let gx = boardX + 20; gx < boardX + boardW - 12; gx += 18) {
      ctx.beginPath();
      ctx.moveTo(gx, boardY + 12);
      ctx.lineTo(gx, boardY + boardH - 12);
      ctx.stroke();
    }

    // Brass trim border & corner brackets
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 4;
    ctx.stroke();

    const corners = [
      [boardX + 16, boardY + 16],
      [boardX + boardW - 16, boardY + 16],
      [boardX + 16, boardY + boardH - 16],
      [boardX + boardW - 16, boardY + boardH - 16],
    ];
    ctx.fillStyle = PALETTE.brassDark;
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rosette soundhole
    const holeX = VIRTUAL_WIDTH * 0.5;
    const holeY = boardY + 190;
    ctx.fillStyle = '#180e08';
    ctx.beginPath();
    ctx.arc(holeX, holeY, 68, 0, Math.PI * 2);
    ctx.fill();

    // Concentric aether inlay rings
    ctx.strokeStyle = PALETTE.aetherTeal;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(holeX, holeY, 78, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(holeX, holeY, 85, 0, Math.PI * 2);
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
      ctx.lineWidth = 2.2 + s.vibrate * 2.0;
      if (s.vibrate > 0.05) {
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 14 * s.vibrate;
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

  _drawKilnEmbers(ctx, t) {
    ctx.save();
    for (let i = 0; i < 10; i++) {
      const phase = ((t * 0.45 + i * 0.17) % 1);
      const ex = 148 + Math.sin(t * 2 + i * 1.9) * 26 + (i % 3) * 14;
      const ey = 420 - phase * 115;
      ctx.globalAlpha = (1 - phase) * 0.78;
      ctx.fillStyle = i % 2 === 0 ? '#ffd27d' : '#ff7b29';
      ctx.beginPath();
      ctx.arc(ex, ey, 1.5 + (1 - phase) * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawDustMotes(ctx, motes, t) {
    ctx.save();
    for (const m of motes) {
      const x = m.x + Math.sin(t * 0.6 + m.phase) * m.drift;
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
      VIRTUAL_WIDTH * 0.7
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(8, 4, 2, 0.58)');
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
