/**
 * Central configuration and fantasy acoustic workshop palette.
 */
export const VIRTUAL_WIDTH = 1280;
export const VIRTUAL_HEIGHT = 720;

export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;

export const GAME_MODES = Object.freeze({
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  WON: 'WON',
  FAILED: 'FAILED',
});

export const PALETTE = Object.freeze({
  wallDark: '#1c120c',
  wallMid: '#2a1b12',
  wallWarm: '#3b2417',
  beam: '#180f0a',
  beamEdge: '#4a2e1c',
  benchTop: '#6b4126',
  benchMid: '#52301b',
  benchDark: '#2e1a0e',
  spruceLight: '#d8ad72',
  spruceMid: '#b5844a',
  spruceDark: '#7a5027',
  brass: '#d4a656',
  brassBright: '#f6d890',
  brassDark: '#7d5b24',
  amberLight: '#ffbe63',
  aetherTeal: '#68d6c2',
  aetherGlow: 'rgba(104, 214, 194, 0.35)',
  parchment: '#f5ebd6',
  parchmentShadow: '#b9a37f',
  ink: '#2b1b10',
});
