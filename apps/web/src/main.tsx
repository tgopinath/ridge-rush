import Phaser from 'phaser';
import { createRoot } from 'react-dom/client';
import './ui/hud.css';
import './shell/shell.css';
import { BootScene, BackgroundScene, GameScene, DPR } from './game/scenes';
import { bindKeyboard, controls } from './game/input';
import { bus, hud } from './game/bus';
import { audio } from './game/audio';
import { leave, live, parseRoom, pendingJoin } from './game/pvp/live';
import { mountHud } from './ui/hud';
import { profile, vehiclePower } from './game/profile';
import { initAccount } from './game/account';
import { initBaniantree } from './game/baniantree';
import { backfill, sdkReady } from './game/leaderboard';
import { dailyChallenge, weeklyEvent, eventStore } from './game/events';
import { App, type Tab } from './shell/App';
import { setArtScene } from './shell/store';
import { GREEN_HILLS, WORLD_BY_ID } from '@shared/configs/worlds';
import type { EventRun } from './game/events';
import { editorSession } from './game/trackStore';
import { parseChallenge, pendingChallenge, type RaceSetup } from './game/pvp/race';

// Guard against a 0x0 viewport (hidden tab/iframe at load), which breaks WebGL framebuffers.
const size = () => ({ w: Math.max(320, Math.round(window.innerWidth * DPR)), h: Math.max(200, Math.round(window.innerHeight * DPR)) });
const { w, h } = size();

// Rendered at device resolution (capped by the graphics setting) and shown at CSS size.
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: w,
  height: h,
  transparent: true,
  backgroundColor: '#000000',
  scale: { mode: Phaser.Scale.NONE, zoom: 1 / DPR },
  physics: {
    default: 'matter',
    matter: { gravity: { x: 0, y: GREEN_HILLS.gravity }, autoUpdate: false, positionIterations: 10, velocityIterations: 8, constraintIterations: 4, enableSleeping: false },
  },
  input: { activePointers: 4 },
  render: { antialias: true, roundPixels: false },
  fps: { target: 60 },
  scene: [BootScene, BackgroundScene, GameScene],
});

window.addEventListener('resize', () => {
  const s = size();
  game.scale.resize(s.w, s.h);
  game.scale.setZoom(1 / DPR);
});

const hudRoot = document.getElementById('hud')!;
const shellRoot = document.getElementById('shell')!;
const shell = createRoot(shellRoot);
let mode: 'menu' | 'race' = 'menu';
let paused = false;
let shellKey = 0;
const bg = () => game.scene.getScene('bg') as BackgroundScene;

function startRace(event?: EventRun, race?: RaceSetup, lr?: { world: string; go: number }): void {
  const p = profile.get();
  // worlds ask for a minimum power; events, tracks and races don't
  if (!lr && live.get().phase !== 'idle') void leave();
  if (!event && !race && !lr && vehiclePower(p.selectedVehicle) < (WORLD_BY_ID[p.selectedWorld]?.minPower ?? 0)) { showMenu('garage'); return; }
  mode = 'race'; paused = false;
  shellRoot.hidden = true; hudRoot.hidden = false;
  ui.closeAll();
  game.scene.resume('bg');
  game.scene.start('game', { vehicleId: p.selectedVehicle, worldId: race?.world ?? event?.worldId ?? p.selectedWorld, event, race, live: lr });
  audio.playMusic('drive');
}

function showMenu(tab: Tab = 'home'): void {
  mode = 'menu'; paused = false;
  if (live.get().phase === 'race') void leave();
  if (game.scene.isActive('game') || game.scene.isPaused('game')) game.scene.stop('game');
  game.scene.resume('bg');
  hudRoot.hidden = true; shellRoot.hidden = false;
  audio.stopDrive(); audio.playMusic('menu');
  bg().setWorld(WORLD_BY_ID[profile.get().selectedWorld] ?? GREEN_HILLS);
  shell.render(<App key={shellKey++} onPlay={startRace} onRace={(r) => startRace(undefined, r)} initialTab={tab} />);
}

const actions = {
  isPaused: () => paused,
  // a live race goes on for everybody: the pause card only covers it
  pause: () => { paused = true; if (live.get().phase === 'race') return; game.scene.pause('game'); game.scene.pause('bg'); audio.stopDrive(); audio.playMusic('menu'); },
  resume: () => { paused = false; if (live.get().phase === 'race') return; game.scene.resume('game'); game.scene.resume('bg'); audio.playMusic('drive'); },
  restart: () => { if (live.get().phase === 'race') return; paused = false; game.scene.resume('bg'); audio.stopDrive(); audio.playMusic('drive'); game.scene.getScene('game').scene.restart(); },
  toMenu: (tab?: Tab | 'editor') => {
    if (tab === 'editor') { editorSession.reopen = true; showMenu('home'); } else showMenu(tab);
  },
};

mountHud(hudRoot, actions);
// a live race has its start time: everybody in the room goes to the start line; a rematch room shows its lobby
let onLine = '';
live.subscribe(() => {
  const s = live.get();
  if (s.phase === 'race' && s.go && s.world && onLine !== s.code) { onLine = s.code; startRace(undefined, undefined, { world: s.world, go: s.go }); }
  else if (mode === 'race' && onLine && s.code !== onLine && s.phase !== 'race') { onLine = ''; ui.closeAll(); showMenu('race'); }
});
void initAccount();
initBaniantree();
// global leaderboards: once per visit, post bests made before the boards existed (and today's event bests)
void sdkReady().then(() => {
  const daily = dailyChallenge(), weekly = weeklyEvent(), best = eventStore.get().best;
  backfill(profile.get().best, { daily: { ev: daily, best: best[daily.id] ?? 0 }, weekly: { ev: weekly, best: best[weekly.id] ?? 0 } });
});
const ui = hudRoot as HTMLElement & { togglePause(force?: boolean): void; restart(): void; closeAll(): void };
hudRoot.hidden = true;
bindKeyboard(() => { if (mode === 'race') ui.togglePause(); }, () => { if (mode === 'race') ui.restart(); });

// the menu's background follows the selected world
let lastWorld = profile.get().selectedWorld;
profile.subscribe(() => {
  const id = profile.get().selectedWorld;
  if (id !== lastWorld && mode === 'menu') { lastWorld = id; bg().setWorld(WORLD_BY_ID[id]); }
});

bus.once('ready', () => {
  setArtScene(bg());
  // dev showroom: ?lineup spawns every vehicle side by side
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('lineup')) {
    mode = 'race'; shellRoot.hidden = true; hudRoot.hidden = true;
    game.scene.start('game', { vehicleId: 'starter-jeep', worldId: new URLSearchParams(location.search).get('world') ?? 'green-hills', lineup: true });
    return;
  }
  // a friend's challenge link (?race=<world>.<player>) opens the Race tab with their ghost
  const challenge = new URLSearchParams(location.search).get('race');
  const c = challenge ? parseChallenge(challenge) : null;
  if (c) { pendingChallenge.set(c); history.replaceState(history.state, '', location.pathname); }
  const room = parseRoom(new URLSearchParams(location.search).get('room') ?? '');
  if (room) { pendingJoin.set(room); history.replaceState(history.state, '', location.pathname); }
  showMenu(c || room ? 'race' : 'home');
});

const noAutoPause = import.meta.env.DEV && new URLSearchParams(location.search).has('nopause');
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (!noAutoPause) { audio.suspend(); if (mode === 'race' && !paused) ui.togglePause(true); } }
  else audio.resume();
});
const unlock = () => audio.unlock();
window.addEventListener('pointerdown', unlock, { capture: true });
window.addEventListener('keydown', unlock, { capture: true });

// Android hardware back (and browser back): pause in a race, go home from other menus.
history.pushState({ app: true }, '');
window.addEventListener('popstate', () => { history.pushState({ app: true }, ''); if (mode === 'race') ui.togglePause(); else showMenu('home'); });

// Dev-only handles for automated play-testing.
if (import.meta.env.DEV) void import('./dev/testbot').then((m) => m.installTestBot(game));
if (import.meta.env.DEV) Object.assign(window, { __game: game, __controls: controls, __hud: hud, __audio: audio, __profile: profile, __startRace: startRace, __showMenu: showMenu,
  // ends the current run now as a breakdown (e2e tests: a real recorded run without waiting for a crash)
  __endRun: () => (game.scene.getScene('game') as unknown as { finish(r: string): void }).finish('breakdown') });
