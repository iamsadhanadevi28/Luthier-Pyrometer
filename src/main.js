import { GAME_MODES } from './config.js';
import { GameState } from './state.js';
import { Renderer } from './renderer.js';
import { GameEngine } from './engine.js';

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const hudOverlay = document.getElementById('hud-overlay');
  const menuOverlay = document.getElementById('menu-overlay');
  const pauseOverlay = document.getElementById('pause-overlay');

  const hudScore = document.getElementById('hud-score');
  const hudHarmony = document.getElementById('hud-harmony');
  const btnStart = document.getElementById('btn-start');
  const btnPause = document.getElementById('btn-pause');
  const btnMute = document.getElementById('btn-mute');
  const btnResume = document.getElementById('btn-resume');
  const btnRestart = document.getElementById('btn-restart');
  const btnMenu = document.getElementById('btn-menu');

  const state = new GameState();
  const renderer = new Renderer(canvas);
  const engine = new GameEngine(state, renderer);

  // Sync DOM UI with centralized game state
  state.subscribe((data) => {
    const isMenu = data.mode === GAME_MODES.MENU;
    const isPlaying = data.mode === GAME_MODES.PLAYING;
    const isPaused = data.mode === GAME_MODES.PAUSED;

    menuOverlay.classList.toggle('hidden', !isMenu);
    pauseOverlay.classList.toggle('hidden', !isPaused);
    hudOverlay.classList.toggle('hidden', isMenu);

    hudScore.textContent = String(data.score);
    hudHarmony.textContent = `${data.harmony}%`;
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

  engine.start();
}

bootstrap();
