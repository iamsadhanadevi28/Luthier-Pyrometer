import { VIRTUAL_WIDTH, VIRTUAL_HEIGHT, PALETTE } from './config.js';
import { CONTROL_BUTTONS } from './engine.js';

/**
 * DPR-aware HTML5 Canvas renderer organized into 4 clear interactive sections:
 *  - Left Panel:   Kiln Zones (Treble Kiln & Bass Kiln)
 *  - Center Panel: Soundboard & Fret Pyrometer Rig
 *  - Right Panel:  Filament Indicators & Resonance Meter
 *  - Bottom Panel: Brass Control Deck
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

    // Background atmosphere
    this._drawWorkshopBackdrop(ctx, t);
    this._drawConnectingPipes(ctx, t);

    // Clearly delineated interactive sections (all fitting inside 1280x720)
    this._drawKilnSection(ctx, stateData, t);
    this._drawSoundboardPyrometerSection(ctx, stateData, t);
    this._drawFilamentSection(ctx, stateData, t);
    this._drawControlPanel(ctx, stateData);

    // Dynamic FX
    this._drawAmbientBadge(ctx, stateData);
    this._drawGuidedOverlay(ctx, stateData, t);
    this._drawAcousticRipples(ctx, stateData.ripples);
    this._drawDustMotes(ctx, stateData.dustMotes, t);
    this._drawVignette(ctx);

    ctx.restore();
  }

  _drawWorkshopBackdrop(ctx, t) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, VIRTUAL_HEIGHT);
    bgGrad.addColorStop(0, '#120b07');
    bgGrad.addColorStop(0.55, PALETTE.wallMid);
    bgGrad.addColorStop(1, '#160d08');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

    // Subtle arched moonlit window behind center section
    ctx.save();
    ctx.beginPath();
    ctx.arc(640, 210, 150, Math.PI, 0, false);
    ctx.lineTo(790, 420);
    ctx.lineTo(490, 420);
    ctx.closePath();
    const skyGrad = ctx.createLinearGradient(640, 60, 640, 420);
    skyGrad.addColorStop(0, '#0d1b28');
    skyGrad.addColorStop(1, '#264d57');
    ctx.fillStyle = skyGrad;
    ctx.fill();
    ctx.restore();

    // Ceiling beam
    ctx.fillStyle = PALETTE.beam;
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, 28);
    ctx.fillStyle = PALETTE.beamEdge;
    ctx.fillRect(0, 26, VIRTUAL_WIDTH, 3);

    // Ambient warm & cool lighting pools behind the 3 main bays
    const kilnGlow = 0.24 + Math.sin(t * 2.5) * 0.04;
    this._drawGlow(ctx, 158, 350, 240, `rgba(255, 148, 52, ${kilnGlow})`);
    this._drawGlow(ctx, 640, 340, 310, 'rgba(104, 214, 194, 0.12)');
    this._drawGlow(ctx, 1122, 340, 220, 'rgba(255, 200, 102, 0.18)');
  }

  _drawConnectingPipes(ctx, t) {
    const drawPipe = (x1, y1, x2, y2, w = 14) => {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#180e08';
      ctx.lineWidth = w + 5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#8b5730';
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#eab970';
      ctx.lineWidth = Math.max(2, w * 0.22);
      ctx.beginPath();
      ctx.moveTo(x1, y1 - w * 0.2);
      ctx.lineTo(x2, y2 - w * 0.2);
      ctx.stroke();
      ctx.restore();
    };

    // Overhead manifold linking Kiln -> Soundboard Pyrometer -> Filament Rack
    drawPipe(158, 120, 158, 86, 16);
    drawPipe(158, 86, 1122, 86, 16);
    drawPipe(640, 86, 640, 120, 14);
    drawPipe(1122, 86, 1122, 120, 14);

    // Horizontal heat bridges between bays
    drawPipe(290, 340, 318, 340, 12);
    drawPipe(962, 340, 990, 340, 12);

    // Distinct Lane A (Treble Kiln) & Lane B (Bass Kiln) conduit pipes from left kiln bay
    ctx.save();
    ctx.strokeStyle = '#68d6c2';
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(270, 255);
    ctx.lineTo(318, 255);
    ctx.stroke();

    ctx.strokeStyle = '#ff9e44';
    ctx.beginPath();
    ctx.moveTo(270, 452);
    ctx.lineTo(318, 452);
    ctx.stroke();
    ctx.restore();

    // Subtle rising steam wisp above kiln manifold
    const puff = (t * 0.5) % 1;
    ctx.save();
    ctx.globalAlpha = (1 - puff) * 0.25;
    ctx.fillStyle = '#e6f5f0';
    ctx.beginPath();
    ctx.arc(158 + Math.sin(t * 2) * 6, 80 - puff * 34, 6 + puff * 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawSectionFrame(ctx, x, y, w, h, title, accentColor) {
    ctx.save();
    // Recessed dark walnut bay background
    ctx.fillStyle = 'rgba(26, 16, 10, 0.88)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();

    // Brass hairline frame
    ctx.strokeStyle = 'rgba(212, 166, 86, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Header bar
    ctx.fillStyle = 'rgba(18, 10, 6, 0.78)';
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, w - 4, 30, [10, 10, 0, 0]);
    ctx.fill();

    // Section indicator dot
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.arc(x + 18, y + 17, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Crisp uppercase title
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, x + 30, y + 17);
    ctx.restore();
  }

  _drawKilnSection(ctx, stateData, t) {
    this._drawSectionFrame(ctx, 24, 120, 266, 440, 'KILN ZONES', '#ff9e44');

    // Upper chamber: Primary Treble Kiln
    this._drawKilnChamber(ctx, 44, 168, 226, 174, stateData.kilns[1], t, 1.2, false);
    // Lower chamber: Bass Kiln (resting/secondary in Level 1)
    this._drawKilnChamber(ctx, 44, 362, 226, 178, stateData.kilns[0], t, 0, stateData.level === 1);
  }

  _drawKilnChamber(ctx, x, y, w, h, kiln, t, phaseOffset, isResting = false) {
    const cx = x + w * 0.5;
    const pulse = 0.88 + Math.sin(t * 3.4 + phaseOffset) * 0.12;
    const heat = kiln.heat;

    ctx.save();
    // Stone housing (border flashes teal when closer to target, coral/red when farther)
    ctx.fillStyle = '#2d211a';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    if (kiln.feedback === 'closer') {
      ctx.strokeStyle = '#68d6c2';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#68d6c2';
      ctx.shadowBlur = 12;
    } else if (kiln.feedback === 'farther') {
      ctx.strokeStyle = '#ff6b57';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#ff6b57';
      ctx.shadowBlur = 12;
    } else {
      ctx.strokeStyle = PALETTE.brassDark;
      ctx.lineWidth = 2;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Glowing furnace arch
    const fireR = 38 + heat * 20;
    const fireGrad = ctx.createRadialGradient(cx, y + h - 48, 4, cx, y + h - 48, fireR * pulse);
    fireGrad.addColorStop(0, '#fff7cc');
    fireGrad.addColorStop(0.35, kiln.color);
    fireGrad.addColorStop(0.75, '#b83c14');
    fireGrad.addColorStop(1, '#260d06');

    ctx.fillStyle = fireGrad;
    ctx.beginPath();
    ctx.arc(cx, y + h - 42, 50, Math.PI, 0, false);
    ctx.lineTo(cx + 50, y + h - 22);
    ctx.lineTo(cx - 50, y + h - 22);
    ctx.closePath();
    ctx.fill();

    // Grate bars
    ctx.strokeStyle = '#180e08';
    ctx.lineWidth = 3.5;
    for (let gx = cx - 32; gx <= cx + 32; gx += 16) {
      ctx.beginPath();
      ctx.moveTo(gx, y + h - 90);
      ctx.lineTo(gx, y + h - 22);
      ctx.stroke();
    }

    // Fragile crystal core suspended inside the kiln hearth
    const overheating = heat > kiln.safeMax;
    const coreColor = overheating ? '#ff4d4d' : kiln.core < 50 ? '#ff9e44' : '#68d6c2';
    const coreY = y + h - 54 + Math.sin(t * (overheating ? 12 : 2.5)) * (overheating ? 2.5 : 1.5);
    ctx.save();
    ctx.fillStyle = coreColor;
    ctx.shadowColor = coreColor;
    ctx.shadowBlur = overheating ? 18 : 10;
    ctx.beginPath();
    ctx.moveTo(cx, coreY - 14);
    ctx.lineTo(cx + 11, coreY);
    ctx.lineTo(cx, coreY + 14);
    ctx.lineTo(cx - 11, coreY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff7e6';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    // Brass arch trim
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, y + h - 42, 52, Math.PI, 0, false);
    ctx.stroke();

    // Label & live heat readout
    ctx.fillStyle = PALETTE.brassBright;
    ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(kiln.label, x + 12, y + 20);

    ctx.fillStyle = '#fff5cc';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(heat * 1000)}°`, x + w - 12, y + 20);

    // Compact horizontal heat bar + target temperature marker tick
    const barW = w - 24;
    ctx.fillStyle = '#160d08';
    ctx.fillRect(x + 12, y + 32, barW, 8);
    ctx.fillStyle = kiln.color;
    ctx.fillRect(x + 12, y + 32, barW * heat, 8);

    // Target temperature notch
    const targetX = x + 12 + barW * kiln.target;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(targetX - 1.5, y + 29, 3, 14);

    // Safe max limit marker (red notch)
    const safeMaxX = x + 12 + barW * kiln.safeMax;
    ctx.fillStyle = '#ff5a5f';
    ctx.fillRect(safeMaxX - 1, y + 29, 2, 14);

    // Core condition readout on bottom left of kiln chamber
    ctx.fillStyle = heat > kiln.safeMax ? '#ff6b57' : '#8ee5d4';
    ctx.font = 'bold 10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`CORE ${Math.round(kiln.core)}%`, x + 12, y + 86);

    // Live closer/farther feedback tag
    if (kiln.feedback) {
      ctx.fillStyle = kiln.feedback === 'closer' ? '#68d6c2' : '#ff6b57';
      ctx.font = 'bold 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(kiln.feedback === 'closer' ? '▲ CLOSER' : '▼ FARTHER', x + w - 12, y + 86);
    }

    // Required target filament color badge
    ctx.fillStyle = 'rgba(16, 10, 6, 0.85)';
    ctx.beginPath();
    ctx.roundRect(x + 12, y + 48, barW, 24, 6);
    ctx.fill();
    ctx.strokeStyle = kiln.targetColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = kiln.targetColor;
    ctx.beginPath();
    ctx.arc(x + 26, y + 60, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = PALETTE.parchment;
    ctx.font = 'bold 10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`TARGET: ${kiln.targetName}`, x + 39, y + 60);

    // Small helper caption
    ctx.fillStyle = isResting ? '#8ee5d4' : 'rgba(200, 182, 152, 0.72)';
    ctx.font = '10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isResting ? 'Resting · Level 2' : 'Click to stoke', cx, y + h - 9);
    ctx.restore();
  }

  _drawSoundboardPyrometerSection(ctx, stateData, t) {
    const title = stateData.level === 2
      ? 'SPLIT-LANE SOUNDBOARD & PYROMETER RIGS (DUAL KILN)'
      : 'SOUNDBOARD & FRET PYROMETER RIGS';
    this._drawSectionFrame(ctx, 318, 120, 644, 440, title, stateData.level === 2 ? '#ff9e44' : '#68d6c2');

    // Outer spruce soundboard backing behind all 6 rigs
    const boardX = 352;
    const boardY = 162;
    const boardW = 576;
    const boardH = 382;

    const spruceGrad = ctx.createLinearGradient(boardX, boardY, boardX + boardW, boardY + boardH);
    spruceGrad.addColorStop(0, PALETTE.spruceLight);
    spruceGrad.addColorStop(0.5, PALETTE.spruceMid);
    spruceGrad.addColorStop(1, PALETTE.spruceDark);
    ctx.fillStyle = spruceGrad;
    ctx.beginPath();
    ctx.roundRect(boardX, boardY, boardW, boardH, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Level 2 split-lane brass divider & dual lane headers
    if (stateData.level === 2) {
      const midX = VIRTUAL_WIDTH * 0.5;
      ctx.save();
      ctx.strokeStyle = PALETTE.brassBright;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(midX, boardY + 6);
      ctx.lineTo(midX, boardY + boardH - 6);
      ctx.stroke();

      // Lane A header pill (Treble Kiln)
      const trebleKiln = stateData.kilns[1];
      ctx.fillStyle = 'rgba(18, 11, 7, 0.88)';
      ctx.beginPath();
      ctx.roundRect(boardX + 64, boardY + 6, 152, 20, 10);
      ctx.fill();
      ctx.strokeStyle = trebleKiln.targetColor;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = trebleKiln.targetColor;
      ctx.font = 'bold 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`LANE A · ${trebleKiln.targetName}`, boardX + 140, boardY + 16);

      // Lane B header pill (Bass Kiln)
      const bassKiln = stateData.kilns[0];
      ctx.fillStyle = 'rgba(18, 11, 7, 0.88)';
      ctx.beginPath();
      ctx.roundRect(midX + 72, boardY + 6, 152, 20, 10);
      ctx.fill();
      ctx.strokeStyle = bassKiln.targetColor;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = bassKiln.targetColor;
      ctx.fillText(`LANE B · ${bassKiln.targetName}`, midX + 148, boardY + 16);
      ctx.restore();
    }

    // Subtle rosette soundhole behind the middle rigs
    const holeX = VIRTUAL_WIDTH * 0.5;
    const holeY = 472;
    ctx.fillStyle = 'rgba(24, 14, 8, 0.72)';
    ctx.beginPath();
    ctx.arc(holeX, holeY, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.aetherTeal;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(holeX, holeY, 52, 0, Math.PI * 2);
    ctx.stroke();

    // Draw each of the 6 independent Soundboard-Fret Pyrometer Rigs
    const fretLabels = ['I', 'II', 'III'];
    const fretColors = ['#68d6c2', '#f6d890', '#ff9e44'];
    const fretYs = [292, 344, 396];

    for (const s of stateData.strings) {
      const sx = VIRTUAL_WIDTH * s.xRatio;
      const rigW = 58;
      const rigX = sx - rigW * 0.5;
      const activeColor = fretColors[s.activeFret] || s.color;
      const targetFret = s.id < 3 ? stateData.kilns[1].targetFret : stateData.kilns[0].targetFret;
      const isMatched = s.activeFret === targetFret;

      // 1. Rig brass chassis housing (glows when matched to kiln target color)
      ctx.save();
      ctx.fillStyle = 'rgba(24, 15, 9, 0.82)';
      ctx.beginPath();
      ctx.roundRect(rigX, 178, rigW, 350, 10);
      ctx.fill();
      ctx.strokeStyle = isMatched ? activeColor : 'rgba(212, 166, 86, 0.55)';
      ctx.lineWidth = isMatched ? 2.6 : 1.6;
      if (isMatched) {
        ctx.shadowColor = activeColor;
        ctx.shadowBlur = 10;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Match checkmark badge in top corner
      if (isMatched) {
        ctx.fillStyle = activeColor;
        ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('✓', sx, 171);
      }

      // 2. Filament display capsule at top of rig
      ctx.fillStyle = '#120a06';
      ctx.beginPath();
      ctx.roundRect(rigX + 8, 188, rigW - 16, 26, 6);
      ctx.fill();
      ctx.strokeStyle = activeColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Glowing filament coil inside capsule
      const glowPulse = 0.78 + Math.sin(t * 4 + s.id) * 0.22;
      ctx.strokeStyle = activeColor;
      ctx.shadowColor = activeColor;
      ctx.shadowBlur = 10 * s.filament * glowPulse;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sx - 12, 201);
      ctx.lineTo(sx - 6, 195);
      ctx.lineTo(sx, 207);
      ctx.lineTo(sx + 6, 195);
      ctx.lineTo(sx + 12, 201);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // 3. Temperature indicator bar + live ° readout
      const barX = rigX + 9;
      const barY = 224;
      const barW = rigW - 18;
      ctx.fillStyle = '#120a06';
      ctx.fillRect(barX, barY, barW, 8);
      ctx.fillStyle = s.temp > 0.7 ? '#ff9e44' : s.temp < 0.5 ? '#68d6c2' : '#f6d890';
      ctx.fillRect(barX, barY, barW * s.temp, 8);

      ctx.fillStyle = PALETTE.parchment;
      ctx.font = 'bold 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${s.note} · ${Math.round(s.temp * 1000)}°`, sx, 248);

      // 4. Resonant string running down the center of the rig
      const offset = Math.sin(s.phase) * s.vibrate * 8;
      ctx.strokeStyle = s.vibrate > 0.05 ? activeColor : '#f5ebd6';
      ctx.lineWidth = 2.2 + s.vibrate * 1.8;
      if (s.vibrate > 0.05) {
        ctx.shadowColor = activeColor;
        ctx.shadowBlur = 10 * s.vibrate;
      }
      ctx.beginPath();
      ctx.moveTo(sx, 258);
      ctx.quadraticCurveTo(sx + offset, 385, sx, 512);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // 5. Three visually distinguishable fret controls (I, II, III)
      for (let f = 0; f < 3; f++) {
        const fy = fretYs[f];
        const isActive = s.activeFret === f;
        const fc = fretColors[f];

        ctx.fillStyle = isActive ? fc : '#342115';
        ctx.beginPath();
        ctx.roundRect(sx - 18, fy - 14, 36, 28, f === 1 ? 6 : 12);
        ctx.fill();

        ctx.strokeStyle = isActive ? '#fff7d6' : 'rgba(212, 166, 86, 0.45)';
        ctx.lineWidth = isActive ? 2.2 : 1.3;
        ctx.stroke();

        ctx.fillStyle = isActive ? '#1b1109' : PALETTE.parchment;
        ctx.font = 'bold 12px "Palatino Linotype", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fretLabels[f], sx, fy);
      }

      // Bridge pin & keyboard shortcut badge [1]-[6] at bottom of rig
      ctx.fillStyle = PALETTE.brassBright;
      ctx.beginPath();
      ctx.arc(sx, 482, 4, 0, Math.PI * 2);
      ctx.fill();

      // Dissonant string tension warning / lock overlay
      if (s.tension > 0) {
        const isLocked = s.tension <= 3.5;
        const badgeColor = isLocked ? '#ff5a5f' : '#ffbe63';
        ctx.fillStyle = isLocked ? 'rgba(255, 90, 95, 0.22)' : 'rgba(255, 190, 99, 0.14)';
        ctx.beginPath();
        ctx.roundRect(rigX, 178, rigW, 350, 10);
        ctx.fill();
        ctx.strokeStyle = badgeColor;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.fillStyle = badgeColor;
        ctx.font = 'bold 9.5px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(isLocked ? 'TENSION' : '⚠ WARN', sx, 268);
      }

      ctx.fillStyle = 'rgba(20, 12, 8, 0.85)';
      ctx.beginPath();
      ctx.roundRect(sx - 12, 496, 24, 20, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 166, 86, 0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = PALETTE.brassBright;
      ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(s.id + 1), sx, 506);

      // Clear kiln-ownership tag in Level 2 (A = Treble Kiln, B = Bass Kiln)
      if (stateData.level === 2) {
        const laneTag = s.id < 3 ? 'A·TRB' : 'B·BAS';
        const laneColor = s.id < 3 ? '#68d6c2' : '#ff9e44';
        ctx.fillStyle = laneColor;
        ctx.font = 'bold 8.5px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(laneTag, sx, 522);
      }

      ctx.restore();
    }
  }

  _drawFilamentSection(ctx, stateData, t) {
    this._drawSectionFrame(ctx, 990, 120, 266, 440, 'FILAMENT INDICATORS', '#f6d890');

    // 6 vertical glowing aether filament tubes mirroring the 6 strings
    const startX = 1018;
    const gap = 37;
    const tubeTop = 188;
    const tubeH = 216;

    for (let i = 0; i < stateData.strings.length; i++) {
      const s = stateData.strings[i];
      const tx = startX + i * gap;
      const level = Math.min(1, s.filament + Math.sin(t * 3 + i) * 0.03);

      // Brass caps
      ctx.fillStyle = PALETTE.brass;
      ctx.fillRect(tx - 2, tubeTop - 8, 22, 8);
      ctx.fillRect(tx - 2, tubeTop + tubeH, 22, 8);

      // Glass tube interior
      ctx.fillStyle = '#140c08';
      ctx.beginPath();
      ctx.roundRect(tx, tubeTop, 18, tubeH, 4);
      ctx.fill();

      // Glowing filament fill
      const fillH = tubeH * level;
      ctx.save();
      ctx.fillStyle = s.color;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 10 * level;
      ctx.fillRect(tx + 3, tubeTop + tubeH - fillH, 12, fillH);
      ctx.restore();

      // Tube glass outline
      ctx.strokeStyle = 'rgba(245, 235, 214, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tx, tubeTop, 18, tubeH);

      // Note label beneath tube
      ctx.fillStyle = PALETTE.parchment;
      ctx.font = 'bold 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(s.note, tx + 9, tubeTop + tubeH + 26);
    }

    // Master resonance readout box at bottom of right section
    const avg = stateData.strings.reduce((acc, s) => acc + s.filament, 0) / stateData.strings.length;
    ctx.fillStyle = '#180f09';
    ctx.beginPath();
    ctx.roundRect(1012, 462, 222, 74, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.brassDark;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#c8b698';
    ctx.font = 'bold 10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RESONANCE OUTPUT', 1123, 484);

    ctx.fillStyle = PALETTE.brassBright;
    ctx.font = 'bold 26px "Palatino Linotype", Georgia, serif';
    ctx.fillText(`${Math.round(avg * 100)}%`, 1123, 514);
  }

  _drawControlPanel(ctx, stateData) {
    this._drawSectionFrame(ctx, 24, 576, 1232, 118, 'CONTROL PANEL', '#d4a656');

    for (const btn of CONTROL_BUTTONS) {
      const isAutoActive = btn.id === 'autodraft' && stateData.autoDraft;

      ctx.save();
      ctx.fillStyle = isAutoActive ? 'rgba(212, 166, 86, 0.28)' : 'rgba(42, 26, 16, 0.92)';
      ctx.beginPath();
      ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 8);
      ctx.fill();

      ctx.strokeStyle = isAutoActive ? PALETTE.brassBright : btn.accent;
      ctx.lineWidth = isAutoActive ? 2.5 : 1.8;
      ctx.stroke();

      // Status LED dot
      ctx.fillStyle = isAutoActive ? '#68d6c2' : btn.accent;
      ctx.beginPath();
      ctx.arc(btn.x + 18, btn.y + btn.h * 0.5, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Button text
      ctx.fillStyle = PALETTE.parchment;
      ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(btn.label, btn.x + btn.w * 0.5 + 8, btn.y + btn.h * 0.5);
      ctx.restore();
    }

    // Clear on-screen keyboard & mouse control instructions
    ctx.save();
    ctx.fillStyle = 'rgba(200, 182, 152, 0.85)';
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      'Mouse: Click frets (I / II / III), kilns & buttons  ·  Keys: [1–6] Cycle Rig Fret  ·  [S] Stoke  ·  [V] Vent  ·  [T] Tune  ·  [Space] Chord  ·  [A] Auto-Draft  ·  [Esc] Pause',
      VIRTUAL_WIDTH * 0.5,
      681
    );
    ctx.restore();
  }

  _drawGuidedOverlay(ctx, stateData, t) {
    if (stateData.level !== 1 || stateData.guideStep >= 4) return;

    const steps = [
      {
        text: '1/4 · Click fret I / II / III on any rig (or press 1–6) to tune its filament.',
        ring: { x: 438, y: 274, w: 58, h: 146 },
      },
      {
        text: '2/4 · Match all 6 rigs to the Treble Kiln target color (TEAL).',
        ring: { x: 52, y: 214, w: 210, h: 28 },
      },
      {
        text: '3/4 · Keep heat below the red safe-max notch! Press [V] to Vent Steam.',
        ring: { x: 52, y: 194, w: 210, h: 20 },
      },
      {
        text: '4/4 · Protect the glowing crystal core! Melting it ends the attempt.',
        ring: { x: 112, y: 254, w: 90, h: 72 },
      },
    ];

    const step = steps[stateData.guideStep];
    if (!step) return;

    const pulse = 0.65 + Math.sin(t * 5) * 0.35;

    // Pulsing golden visual highlight around the referenced element
    ctx.save();
    ctx.strokeStyle = `rgba(246, 216, 144, ${pulse})`;
    ctx.lineWidth = 3;
    ctx.shadowColor = '#f6d890';
    ctx.shadowBlur = 14 * pulse;
    ctx.beginPath();
    ctx.roundRect(step.ring.x, step.ring.y, step.ring.w, step.ring.h, 8);
    ctx.stroke();
    ctx.restore();

    // Compact clickable instruction pill at top of center bay
    ctx.save();
    ctx.fillStyle = 'rgba(20, 12, 8, 0.94)';
    ctx.beginPath();
    ctx.roundRect(352, 122, 576, 30, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = PALETTE.parchment;
    ctx.font = 'bold 11.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(step.text, 366, 137);

    ctx.fillStyle = '#68d6c2';
    ctx.textAlign = 'right';
    ctx.fillText(stateData.guideStep < 3 ? 'NEXT [N] ›' : 'GOT IT [N] ✓', 914, 137);
    ctx.restore();
  }

  _drawAmbientBadge(ctx, stateData) {
    const isExp = stateData.ambientPhase === 'EXPANSION';
    const color = isExp ? '#ff9e44' : '#68d6c2';
    const label = isExp ? 'CYCLE: EXPANSION ▲' : 'CYCLE: CONTRACTION ▼';

    ctx.save();
    ctx.fillStyle = 'rgba(18, 11, 7, 0.9)';
    ctx.beginPath();
    ctx.roundRect(536, 72, 208, 28, 14);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 640, 86);
    ctx.restore();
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
      VIRTUAL_HEIGHT * 0.5,
      VIRTUAL_WIDTH * 0.34,
      VIRTUAL_WIDTH * 0.5,
      VIRTUAL_HEIGHT * 0.5,
      VIRTUAL_WIDTH * 0.72
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(8, 4, 2, 0.48)');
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
