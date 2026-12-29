import { GAME_MODES } from './config.js';
import { GameState } from './state.js';
import { Renderer } from './renderer.js';
import { GameEngine } from './engine.js';

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const hudOverlay = document.getElementById('hud-overlay');
  const menuOverlay = document.getElementById('menu-overlay');
  const pauseOverlay = document.getElementById('pause-overlay');
  const failedOverlay = document.getElementById('failed-overlay');

  const hudLevel = document.getElementById('hud-level');
  const hudTargets = document.getElementById('hud-targets');
  const hudTemp = document.getElementById('hud-temp');
  const hudCore = document.getElementById('hud-core');
  const hudProgressText = document.getElementById('hud-progress-text');
  const hudProgressFill = document.getElementById('hud-progress-fill');
  const hudTime = document.getElementById('hud-time');

  const btnStart = document.getElementById('btn-start');
  const btnPause = document.getElementById('btn-pause');
  const btnMute = document.getElementById('btn-mute');
  const btnResume = document.getElementById('btn-resume');
  const btnRestart = document.getElementById('btn-restart');
  const btnMenu = document.getElementById('btn-menu');
  const btnRetry = document.getElementById('btn-retry');
  const btnFailedMenu = document.getElementById('btn-failed-menu');

  const state = new GameState();
  const renderer = new Renderer(canvas);
  const engine = new GameEngine(state, renderer);

  let lastTargetKey = '';

  // Sync DOM HUD with centralized game state
  state.subscribe((data) => {
    const isMenu = data.mode === GAME_MODES.MENU;
    const isPlaying = data.mode === GAME_MODES.PLAYING;
    const isPaused = data.mode === GAME_MODES.PAUSED;
    const isFailed = data.mode === GAME_MODES.FAILED;

    menuOverlay.classList.toggle('hidden', !isMenu);
    pauseOverlay.classList.toggle('hidden', !isPaused);
    failedOverlay.classList.toggle('hidden', !isFailed);
    hudOverlay.classList.toggle('hidden', isMenu);

    hudLevel.textContent = String(data.level);

    // Render target filament color swatches only when changed
    const targetKey = data.targetColors.join(',');
    if (targetKey !== lastTargetKey) {
      lastTargetKey = targetKey;
      hudTargets.innerHTML = '';
      for (const hex of data.targetColors) {
        const swatch = document.createElement('span');
        swatch.className = 'target-swatch';
        swatch.style.backgroundColor = hex;
        swatch.style.color = hex;
        swatch.title = hex;
        hudTargets.appendChild(swatch);
      }
    }

    const avgHeat = (data.kilns[0].heat + data.kilns[1].heat) * 0.5;
    hudTemp.textContent = `${Math.round(avgHeat * 1000)}°`;

    hudCore.textContent = `${Math.round(data.coreCondition)}%`;
    hudCore.classList.toggle('warn', data.coreCondition < 40);

    hudProgressText.textContent = `${data.progress}%`;
    hudProgressFill.style.width = `${data.progress}%`;

    hudTime.textContent = formatTime(data.timeRemaining);
    hudTime.classList.toggle('warn', data.timeRemaining <= 15);

    btnMute.textContent = data.muted ? 'Sound: Off' : 'Sound: On';
    btnPause.textContent = isPlaying ? 'Pause' : 'Resume';
  });

  // Wire UI buttons
  btnStart.addEventListener('click', () => {
    state.resetSession();
    state.setMode(GAME_MODES.PLAYING);
  });

  btnPause.addEventListener('click', () => {
    state.setMode(
      state.data.mode === GAME_MODES.PLAYING ? GAME_MODES.PAUSED : GAME_MODES.PLAYING
    );
  });

  btnMute.addEventListener('click', () => state.toggleMute());
  btnResume.addEventListener('click', () => state.setMode(GAME_MODES.PLAYING));

  btnRestart.addEventListener('click', () => {
    state.resetSession();
    state.setMode(GAME_MODES.PLAYING);
  });

  btnMenu.addEventListener('click', () => {
    state.resetSession();
    state.setMode(GAME_MODES.MENU);
  });

  btnRetry.addEventListener('click', () => {
    state.resetSession();
    state.setMode(GAME_MODES.PLAYING);
  });

  btnFailedMenu.addEventListener('click', () => {
    state.resetSession();
    state.setMode(GAME_MODES.MENU);
  });

  engine.start();
}

bootstrap();
