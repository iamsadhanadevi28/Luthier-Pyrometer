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
  const wonOverlay = document.getElementById('won-overlay');
  const failedOverlay = document.getElementById('failed-overlay');
  const wonTitle = document.getElementById('won-title');
  const wonSummary = document.getElementById('won-summary');
  const wonScore = document.getElementById('won-score');
  const wonTime = document.getElementById('won-time');
  const wonCore = document.getElementById('won-core');
  const failedTitle = document.getElementById('failed-title');
  const failedReason = document.getElementById('failed-reason');

  const hudLevel = document.getElementById('hud-level');
  const hudTargets = document.getElementById('hud-targets');
  const hudTemp = document.getElementById('hud-temp');
  const hudCore = document.getElementById('hud-core');
  const hudProgressText = document.getElementById('hud-progress-text');
  const hudProgressFill = document.getElementById('hud-progress-fill');
  const hudTime = document.getElementById('hud-time');

  const btnStart = document.getElementById('btn-start');
  const btnLevel2 = document.getElementById('btn-level-2');
  const btnNextLevel = document.getElementById('btn-next-level');
  const btnPause = document.getElementById('btn-pause');
  const btnMute = document.getElementById('btn-mute');
  const btnResume = document.getElementById('btn-resume');
  const btnRestart = document.getElementById('btn-restart');
  const btnMenu = document.getElementById('btn-menu');
  const btnRetry = document.getElementById('btn-retry');
  const btnFailedMenu = document.getElementById('btn-failed-menu');
  const btnPlayAgain = document.getElementById('btn-play-again');
  const btnWonMenu = document.getElementById('btn-won-menu');

  const state = new GameState();
  const renderer = new Renderer(canvas);
  const engine = new GameEngine(state, renderer);

  let lastTargetKey = '';

  // Sync DOM HUD with centralized game state
  state.subscribe((data) => {
    const isMenu = data.mode === GAME_MODES.MENU;
    const isPlaying = data.mode === GAME_MODES.PLAYING;
    const isPaused = data.mode === GAME_MODES.PAUSED;
    const isWon = data.mode === GAME_MODES.WON;
    const isFailed = data.mode === GAME_MODES.FAILED;

    menuOverlay.classList.toggle('hidden', !isMenu);
    pauseOverlay.classList.toggle('hidden', !isPaused);
    wonOverlay.classList.toggle('hidden', !isWon);
    failedOverlay.classList.toggle('hidden', !isFailed);
    hudOverlay.classList.toggle('hidden', isMenu);

    const isL2Unlocked = data.unlockedLevel >= 2;
    btnLevel2.disabled = !isL2Unlocked;
    btnLevel2.textContent = isL2Unlocked ? 'Level 2 · Resonant Forge' : 'Level 2 · Locked';

    if (isWon) {
      wonTitle.textContent = data.level === 1 ? 'Level 1 Complete!' : 'Workshop Mastered!';
      wonSummary.textContent = data.level === 1
        ? 'The Warm Hearth is balanced. Level 2 is now unlocked!'
        : 'All kiln zones and filaments are in perfect harmony.';
      wonScore.textContent = String(data.score);
      wonTime.textContent = formatTime(data.timeRemaining);
      wonCore.textContent = `${Math.round(data.coreCondition)}%`;
      btnNextLevel.classList.toggle('hidden', data.level >= 2);
    }
    if (isFailed) {
      failedTitle.textContent = data.timeRemaining <= 0 ? 'Time Expired' : 'Core Melted';
      failedReason.textContent = data.failReason || 'A fragile kiln core exceeded its safe temperature limit.';
    }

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
    state.loadLevel(1);
    state.setMode(GAME_MODES.PLAYING);
  });

  btnLevel2.addEventListener('click', () => {
    if (state.data.unlockedLevel >= 2) {
      state.loadLevel(2);
      state.setMode(GAME_MODES.PLAYING);
    }
  });

  btnNextLevel.addEventListener('click', () => {
    state.loadLevel(2);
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

  btnPlayAgain.addEventListener('click', () => {
    state.resetSession();
    state.setMode(GAME_MODES.PLAYING);
  });

  btnWonMenu.addEventListener('click', () => {
    state.resetSession();
    state.setMode(GAME_MODES.MENU);
  });

  engine.start();
}

bootstrap();
