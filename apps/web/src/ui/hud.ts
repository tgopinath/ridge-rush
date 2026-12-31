import { hud, bus } from '../game/bus';
import type { EventResult, EventRun } from '../game/events';
import { onEventResult } from '../game/baniantree';
import { controls, releaseAll } from '../game/input';
import type { RunResult } from '@shared/types/game';
import { audio } from '../game/audio';
import { saveSettings, type Quality } from '../game/settings';
import { WORLD_BY_ID } from '@shared/configs/worlds';
import { VEHICLE_BY_ID } from '@shared/configs/vehicles';
import { customOf, goalReady, profile, type BankResult } from '../game/profile';
import { myRank, onPosted } from '../game/leaderboard';
import { preview } from '../shell/store';
import { t } from '../i18n';
import { DAMAGE, PARTS, type Part } from '../game/damage';
import { live, metresOf, rematch, SLOT_COLOR, standings } from '../game/pvp/live';
import { countRaceWin } from '../game/profile';
import { raceHud, type RaceOver } from '../game/pvp/race';
import { RACE_M, formatScore } from '../game/pvp/ghost';
import type { RaceOutcome } from '../game/pvp/net';

/**
 * DOM HUD layered over the canvas. It only reads `hud` (written by the game each frame) and
 * writes `controls`; React takes over menus in Phase 4, but the in-race HUD stays this light.
 */
export interface HudActions { pause(): void; resume(): void; restart(): void; isPaused(): boolean; toMenu(tab?: 'home' | 'garage' | 'worlds' | 'editor' | 'race'): void }

const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;

const ICON = {
  pause: '<svg viewBox="0 0 24 24" width="26" height="26"><rect x="6" y="5" width="4" height="14" rx="1.5" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.5" fill="currentColor"/></svg>',
  engine: '<svg viewBox="0 0 24 24"><path d="M4 10h3l2-3h6v3h2l2 2v5h-2v2h-5l-2-2H9v-2H7v2H4zM9 4h7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  axle: '<svg viewBox="0 0 24 24"><path d="M4 6v12M8 6v12M16 6v12M20 6v12M8 12h8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  tyres: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" stroke-width="3.6"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/></svg>',
  edit: '<svg viewBox="0 0 24 24" width="24" height="24"><path d="m4 16.5 10.6-10.6 3.5 3.5L7.5 20H4v-3.5Zm12-12 1.4-1.4a1.5 1.5 0 0 1 2.1 0l1.4 1.4a1.5 1.5 0 0 1 0 2.1L19.5 8 16 4.5Z" fill="currentColor"/></svg>',
  garage: '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M2 9 12 3l10 6v12h-3v-9H5v9H2zm5 5h10v2H7zm0 4h10v3H7z" fill="currentColor"/></svg>',
  share: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M8 7.5 12 3.5l4 4M5 12v7.5h14V12"/></svg>',
  retry: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12a7 7 0 1 1-2.2-5.1M19 3.5V8h-4.5"/></svg>',
  coin: '<span class="coin-ico"></span>',
  gem: '<span class="gem-ico"></span>',
};

/** A vehicle part on the condition board: a ring that drains and changes colour as the part wears. */
const part = (id: Part, label: string) => `<div class="part" id="p-${id}" role="meter" aria-label="${label} condition" aria-valuemin="0" aria-valuemax="100"><span class="ring">${ICON[id]}</span><em>${label}</em></div>`;

/** The broken part (or the crash), and what would have saved it, as pictures. */
const FAIL: Record<string, { icon: string; tip: string; say: string }> = {
  'Engine blown': { icon: ICON.engine, tip: '🔥', say: 'The engine overheated: lift off the gas on long climbs' },
  'Axle snapped': { icon: ICON.axle, tip: '🛬', say: 'A hard landing broke the axle: land on both wheels' },
  'Tyre burst': { icon: ICON.tyres, tip: '🪨', say: 'A rock or pothole burst the tyre: brake for warning signs' },
};
const CRASH = { icon: '<svg viewBox="0 0 24 24"><path d="M12 2l2.4 5.2L20 5l-1.6 5.6L23 13l-5.4 1.8L18 21l-6-3.4L6 21l.4-6.2L1 13l4.6-2.4L4 5l5.6 2.2z" fill="currentColor"/></svg>', tip: '🙃', say: 'You rolled over: slow down before the crest' };

/** Foot pedals in mirror-polished stainless steel: a sky-and-road reflection with hard edges, a bevelled rim,
 *  pressed studs that each catch the light, and an enamel name plate. */
const pedal = (id: string, label: string, w: number, h: number, colour: string) => {
  const cols = Math.round((w - 30) / 16), rows = Math.round((h - 52) / 16), gx = (w - 30) / (cols - 1), gy = rows > 1 ? (h - 54) / (rows - 1) : 0;
  const studs = Array.from({ length: cols * rows }, (_, n) => {
    const x = 15 + (n % cols) * gx, y = 16 + Math.floor(n / cols) * gy;
    return `<ellipse cx="${x}" cy="${y + 0.9}" rx="5.2" ry="4.4" fill="#26313a" opacity=".55"/><ellipse cx="${x}" cy="${y}" rx="4.8" ry="4" fill="url(#${id}d)"/><ellipse cx="${x - 1.3}" cy="${y - 1.5}" rx="1.7" ry="1" fill="#fff"/>`;
  }).join('');
  return `<svg viewBox="0 0 ${w} ${h + 12}" aria-hidden="true"><defs>
    <linearGradient id="${id}m" x1="0" y1="0" x2=".22" y2="1"><stop offset="0" stop-color="#fdfeff"/><stop offset=".16" stop-color="#cfdae2"/><stop offset=".34" stop-color="#f7fbfd"/><stop offset=".47" stop-color="#a9b7c2"/><stop offset=".5" stop-color="#5b6a76"/><stop offset=".56" stop-color="#8896a2"/><stop offset=".74" stop-color="#e3eaef"/><stop offset=".88" stop-color="#b4c0ca"/><stop offset="1" stop-color="#75838f"/></linearGradient>
    <linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#93a1ad"/><stop offset=".5" stop-color="#f4f8fa"/><stop offset=".7" stop-color="#566470"/><stop offset="1" stop-color="#d5dee5"/></linearGradient>
    <radialGradient id="${id}d" cx=".38" cy=".25" r=".85"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#d3dde4"/><stop offset=".72" stop-color="#74838f"/><stop offset="1" stop-color="#c3ced6"/></radialGradient>
    <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <clipPath id="${id}c"><rect x="5" y="5" width="${w - 10}" height="${h - 10}" rx="9"/></clipPath></defs>
    <rect x="${w / 2 - 9}" y="${h - 6}" width="18" height="17" rx="3" fill="url(#${id}r)" stroke="#2a3138" stroke-width="1.5"/>
    <rect x="1.5" y="1.5" width="${w - 3}" height="${h - 3}" rx="12" fill="url(#${id}r)" stroke="#262e35" stroke-width="1.8"/>
    <rect x="5" y="5" width="${w - 10}" height="${h - 10}" rx="9" fill="url(#${id}m)" stroke="#6b7985" stroke-width=".8"/>
    <g clip-path="url(#${id}c)"><g class="glint"><path d="M${w * 0.14} -6h${w * 0.2}l${-w * 0.3} ${h + 12}h${-w * 0.2}z" fill="url(#${id}s)"/><path d="M${w * 0.42} -6h${w * 0.06}l${-w * 0.3} ${h + 12}h${-w * 0.06}z" fill="#fff" opacity=".55"/></g></g>
    ${studs}
    <rect x="11" y="${h - 29}" width="${w - 22}" height="19" rx="5" fill="${colour}" stroke="#2a3138" stroke-width="1.5"/><rect x="13" y="${h - 27.5}" width="${w - 26}" height="6" rx="3" fill="#fff" opacity=".28"/>
    <text x="${w / 2}" y="${h - 14.6}" text-anchor="middle" style="font-size:${Math.min(13, (w - 28) / (label.length * 0.8)).toFixed(1)}px">${label}</text></svg>`;
};

export function mountHud(root: HTMLElement, actions: HudActions): void {
  root.innerHTML = `
  <div class="hud-top">
    <div class="left-board">
      <div class="stone" aria-label="Distance"><span class="cap"><small aria-label="${t('BEST')}">🏆</small> <b id="h-best">0</b></span><b id="h-dist">0</b><small>${t('metres')}</small></div>
      <div class="purse"><span class="ctr">${ICON.coin}<b id="h-coins">0</b></span><span class="ctr">${ICON.gem}<b id="h-gems">0</b></span></div>
    </div>
    <div class="board" aria-label="Vehicle condition">
      <div class="parts">${part('engine', t('Engine'))}${part('axle', t('Axle'))}${part('tyres', t('Tyres'))}</div>
      <div class="heat" id="heat" role="meter" aria-label="Engine heat" aria-valuemin="0" aria-valuemax="100"><span>${t('HEAT')}</span><div class="heat-bar"><i></i></div></div>
    </div>
    <div class="top-btns">
      <button class="icon-btn edit-btn" id="btn-edit" data-act="editor" aria-label="Back to the track editor" hidden>${ICON.edit}</button>
      <button class="icon-btn" id="btn-pause" aria-label="Pause">${ICON.pause}</button>
    </div>
  </div>
  <div class="race-bar" id="race-bar" hidden aria-label="Race against a ghost">
    <div class="race-line"><span class="race-name" id="r-name"></span><b class="race-gap" id="r-gap">0 m</b></div>
    <div class="race-track" aria-hidden="true"><i class="race-dot them" id="r-them"></i><i class="race-dot me" id="r-me"></i><span id="r-dots"></span><span class="race-flag"></span></div>
  </div>
  <div class="count321" id="count321" hidden aria-live="assertive"></div>
  <div class="toasts" id="toasts" aria-live="polite"></div>
  <div class="hud-bottom">
    <button class="pedal brake" id="pedal-brake" aria-label="Brake">${pedal('pb', t('BRAKE'), 122, 100, '#c93422')}</button>
    <div class="limit" id="limit" aria-label="Speed"><b id="h-speed">0</b><small>km/h</small><em>${t('SLOW DOWN')}</em></div>
    <div class="right-pedals">
      <button class="nitro-btn" id="btn-nitro" aria-label="Nitro boost"><svg viewBox="0 0 100 90" aria-hidden="true">
        <defs><clipPath id="nclip"><rect id="n-fill" x="0" y="0" width="100" height="90"/></clipPath></defs>
        <path class="n-edge" d="M50 7 94 83H6Z"/><path class="n-back" d="M50 21 82 76H18Z"/><path class="n-level" clip-path="url(#nclip)" d="M50 21 82 76H18Z"/>
        <path class="n-icon" d="M50 34c2 9 12 13 12 24a12 12 0 0 1-24 0c0-6 4-8 5-13 3 2 4 4 4 7 3-4 4-10 3-18Z"/></svg></button>
      <button class="pedal gas" id="pedal-gas" aria-label="Gas">${pedal('pg', t('GAS'), 88, 132, '#1f7a4a')}</button>
    </div>
  </div>
  <div class="overlay" id="ov-pause" hidden>
    <div class="card">
      <h2>${t('Paused')}</h2>
      <button class="btn primary" data-act="resume">${t('Resume')}</button>
      <button class="btn" data-act="restart">${t('Restart')}</button>
      <button class="btn" data-act="editor" hidden>${t('Edit track')}</button>
      <button class="btn" data-act="settings">${t('Settings')}</button>
      <button class="btn" data-act="menu">${t('Quit to menu')}</button>
      <p class="keys" aria-label="Keys: right gas, left brake, space nitro, P pause, R restart"><kbd>→</kbd> ${t('GAS')} <kbd>←</kbd> ${t('BRAKE')} <kbd>Space</kbd> 🔥 <kbd>R</kbd> ↻</p>
    </div>
  </div>
  <div class="overlay" id="ov-over" hidden>
    <div class="card over result" dir="ltr">
      <div class="res-head">
        <span class="res-badge" id="o-badge" aria-hidden="true"></span>
        <div class="res-title"><b class="reason" id="o-reason"></b><span class="record" id="o-record" hidden>${t('NEW RECORD!')}</span></div>
        <div class="big"><b id="o-dist">0</b> m</div>
      </div>
      <div class="res-road" id="o-road" role="img">
        <div class="res-line"><i id="o-done"></i></div>
        <span class="res-best" id="o-bestmark"><em id="o-best">0 m</em></span>
        <span class="res-car" id="o-car"></span>
      </div>
      <div class="res-loot">
        <span class="loot coin" aria-label="Coins">${ICON.coin}<b id="o-coins">0</b></span>
        <span class="loot" aria-label="Gems">${ICON.gem}<b id="o-gems">0</b></span>
        <span class="loot" aria-label="Flips"><i>🤸</i><b id="o-flips">0</b></span>
        <span class="loot" aria-label="Air time"><i>🪽</i><b id="o-air">0s</b></span>
        <span class="loot rank" id="o-rank" hidden aria-label="Global rank"><i>🌍</i><b></b></span>
      </div>
      <p class="banked" id="o-banked"></p>
      <div class="row">
        <button class="btn ico" data-act="garage" aria-label="${t('Garage')}">${ICON.garage}</button>
        <button class="btn ico" data-act="share" aria-label="${t('Share')}">${ICON.share}</button>
        <button class="btn" data-act="editor" hidden>${t('Edit track')}</button>
        <button class="btn primary go" data-act="restart">${ICON.retry}${t('Retry')}</button>
      </div>
    </div>
  </div>
  <div class="overlay" id="ov-race" hidden>
    <div class="card over race-over">
      <p class="reason" id="rr-title"></p>
            <div class="race-vs">
        <div class="me"><span>${t('You')}</span><b id="rr-me">0</b></div>
        <div class="them"><span id="rr-them-name">Rival</span><b id="rr-them">0</b></div>
      </div>
      <p class="race-rating" id="rr-rating" aria-live="polite"></p>
      <p class="banked" id="rr-ghost"></p>
      <div class="row">
        <button class="btn" data-act="race-menu">${t('New rival')}</button>
        <button class="btn primary" data-act="restart">${t('Rematch')}</button>
      </div>
      <button class="btn" data-act="menu">${t('Menu')}</button>
    </div>
  </div>
  <div class="overlay" id="ov-live" hidden>
    <div class="card over race-over">
      <p class="reason" id="lv-title"></p>
      <ol class="podium" id="lv-list"></ol>
      <p class="race-rating" id="lv-pts" aria-live="polite"></p>
      <div class="row">
        <button class="btn" data-act="race-menu">${t('Menu')}</button>
        <button class="btn primary" data-act="live-again">${ICON.retry}${t('Rematch')}</button>
      </div>
    </div>
  </div>
  <div class="overlay" id="ov-settings" hidden>
    <div class="card settings">
      <h2>${t('Settings')}</h2>
      <div class="set-row">
        <label class="switch"><input type="checkbox" id="s-music-on"><span></span></label>
        <label for="s-music" class="set-label">${t('Music')}</label>
        <input type="range" id="s-music" min="0" max="100" step="5" aria-label="Music volume">
      </div>
      <div class="set-row">
        <label class="switch"><input type="checkbox" id="s-sfx-on"><span></span></label>
        <label for="s-sfx" class="set-label">${t('Effects')}</label>
        <input type="range" id="s-sfx" min="0" max="100" step="5" aria-label="Effects volume">
      </div>
      <div class="set-label left">${t('Graphics')}</div>
      <div class="seg" role="radiogroup" aria-label="Graphics quality">
        <button role="radio" data-q="low">${t('Low')}</button><button role="radio" data-q="medium">${t('Medium')}</button><button role="radio" data-q="high">${t('High')}</button>
      </div>
      <button class="btn primary" data-act="settings-back">${t('Done')}</button>
    </div>
  </div>
  <div class="rotate-hint" id="rotate-hint" aria-label="Turn your phone sideways"><svg viewBox="0 0 64 64" width="58" height="58" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect class="rot" x="21" y="12" width="22" height="40" rx="4"/><path d="M52 20a24 24 0 0 0-12-12M40 8h8M40 8v8M12 44a24 24 0 0 0 12 12M24 56h-8M24 56v-8"/></svg></div>`;

  // ---- pedals: pointer capture so a thumb sliding off still releases correctly ----
  const hold = (el: HTMLElement, key: keyof typeof controls) => {
    const on = (e: PointerEvent) => { e.preventDefault(); el.setPointerCapture(e.pointerId); controls[key] = true; el.classList.add('down'); navigator.vibrate?.(8); };
    const off = () => { controls[key] = false; el.classList.remove('down'); };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('lostpointercapture', off);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  hold($('#pedal-gas', root), 'gas');
  hold($('#pedal-brake', root), 'brake');
  hold($('#btn-nitro', root), 'nitro');

  const ovPause = $('#ov-pause', root), ovOver = $('#ov-over', root), ovRace = $('#ov-race', root), ovLive = $('#ov-live', root);
  $('#btn-pause', root).addEventListener('click', () => togglePause());
  let last: RunResult | null = null;
  root.addEventListener('click', (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'resume') togglePause(false);
    if (act === 'restart') restart();
    if (act === 'share' && last) share(last);
    if (act === 'menu' || act === 'garage') { closeAll(); actions.toMenu(act === 'garage' ? 'garage' : 'home'); }
    if (act === 'editor') { closeAll(); actions.toMenu('editor'); }
    if (act === 'live-again') { (e.target as HTMLElement).closest('button')!.disabled = true; void rematch(); }
    if (act === 'race-menu') { closeAll(); actions.toMenu('race'); }
    if (act === 'settings') { ovPause.hidden = true; ovSettings.hidden = false; }
    if (act === 'settings-back') { ovSettings.hidden = true; ovPause.hidden = false; }
    if ((e.target as HTMLElement).closest('button')) audio.click();
  });

  // ---- settings ----
  const ovSettings = $('#ov-settings', root);
  const musicOn = $<HTMLInputElement>('#s-music-on', root), sfxOn = $<HTMLInputElement>('#s-sfx-on', root);
  const music = $<HTMLInputElement>('#s-music', root), sfx = $<HTMLInputElement>('#s-sfx', root);
  const segBtns = [...root.querySelectorAll<HTMLButtonElement>('.seg button')];
  const paintSettings = () => {
    const st = audio.settings;
    musicOn.checked = st.musicOn; sfxOn.checked = st.sfxOn;
    music.value = String(Math.round(st.music * 100)); sfx.value = String(Math.round(st.sfx * 100));
    music.disabled = !st.musicOn; sfx.disabled = !st.sfxOn;
    segBtns.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.q === st.quality)));
  };
  const commit = (patch: Partial<typeof audio.settings>) => {
    const next = { ...audio.settings, ...patch };
    audio.applySettings(next); saveSettings(next); paintSettings();
  };
  musicOn.addEventListener('change', () => commit({ musicOn: musicOn.checked }));
  sfxOn.addEventListener('change', () => commit({ sfxOn: sfxOn.checked }));
  music.addEventListener('input', () => commit({ music: Number(music.value) / 100 }));
  sfx.addEventListener('input', () => commit({ sfx: Number(sfx.value) / 100 }));
  segBtns.forEach((b) => b.addEventListener('click', () => commit({ quality: b.dataset.q as Quality })));
  paintSettings();

  function togglePause(force?: boolean): void {
    if (!ovOver.hidden || !ovRace.hidden || !ovLive.hidden) return;
    if (!ovSettings.hidden) { ovSettings.hidden = true; ovPause.hidden = false; if (force !== true) return; }
    const pause = force ?? !actions.isPaused();
    releaseAll();
    if (pause) { actions.pause(); ovPause.hidden = false; } else { ovPause.hidden = true; actions.resume(); }
  }
  function closeAll(): void {
    releaseAll();
    ovPause.hidden = true; ovOver.hidden = true; ovSettings.hidden = true; ovRace.hidden = true; ovLive.hidden = true;
    root.querySelectorAll('.down').forEach((n) => n.classList.remove('down'));
    $('#toasts', root).innerHTML = '';
  }
  function restart(): void {
    if (live.get().phase === 'race') return;
    releaseAll();
    ovPause.hidden = true; ovOver.hidden = true; ovSettings.hidden = true; ovRace.hidden = true;
    root.querySelectorAll('.down').forEach((n) => n.classList.remove('down'));
    $('#toasts', root).innerHTML = '';
    actions.restart();
  }
  Object.assign(root, { togglePause, restart, closeAll });

  // ---- events from the game ----
  // test drives from the track editor swap Garage/Share for a way back to the editor
  bus.on('run-start', (m: { test: boolean; race?: boolean; live?: boolean }) => {
    ovPause.querySelectorAll<HTMLElement>('[data-act="restart"]').forEach((b) => { b.hidden = !!m.live; });
    $('#race-bar', root).hidden = !m.race;
    root.classList.toggle('racing', !!m.race);
    root.querySelectorAll<HTMLElement>('[data-act="editor"]').forEach((b) => { b.hidden = !m.test; });
    root.querySelectorAll<HTMLElement>('[data-act="garage"], [data-act="share"]').forEach((b) => { b.hidden = m.test; });
  });
  bus.on('toast', (text: string, tone = 'good') => {
    const box = $('#toasts', root);
    const el = document.createElement('div');
    el.className = `toast ${tone}`; el.textContent = text;
    box.appendChild(el);
    while (box.children.length > 3) box.firstElementChild?.remove();
    setTimeout(() => el.classList.add('out'), 1600);
    setTimeout(() => el.remove(), 2100);
  });
  bus.on('gameover', (r: RunResult) => {
    last = r;
    releaseAll();
    const won = r.reason === 'finished', f = FAIL[r.failure ?? ''] ?? CRASH;
    $('#o-reason', root).textContent = won ? `${t('Finished!')} ${r.time?.toFixed(1)} s` : t(FAIL[r.failure ?? ''] ? r.failure! : 'Crash');
    const badge = $('#o-badge', root);
    badge.innerHTML = won ? '🏁' : `${f.icon}<i>${f.tip}</i>`; badge.title = won ? '' : f.say; badge.classList.toggle('won', won);
    countUp($('#o-dist', root), r.distance);
    $('#o-coins', root).textContent = r.coins.toLocaleString();
    $('#o-gems', root).textContent = String(r.gems);
    $('#o-flips', root).textContent = String(r.flips);
    $('#o-air', root).textContent = `${r.airTime.toFixed(1)}s`;
    // the road: where this run ended against the best one
    const best = Math.max(r.best, r.distance, 1), at = Math.min(100, (r.distance / best) * 100);
    $('#o-best', root).textContent = `${r.best.toLocaleString()} m`;
    const road = $('#o-road', root); road.setAttribute('aria-label', `${r.distance} m. ${t('BEST')} ${r.best} m`); road.classList.toggle('at-best', at > 80);
    const v = VEHICLE_BY_ID[r.vehicleId], pic = v ? preview(v, customOf(v.id)) : null, k = pic ? 84 / pic.w : 1, car = $('#o-car', root);
    car.innerHTML = pic ? `<img src="${pic.src}" alt="" style="width:${pic.w * k}px;height:${pic.h * k}px">${pic.wheels.filter((w) => !w.hidden).map((w) => `<img class="w" src="${pic.wheel}" alt="" style="width:${w.r * 2 * k}px;height:${w.r * 2 * k}px;left:${(pic.ox + w.x - w.r) * k}px;top:${(pic.oy + w.y - w.r) * k}px">`).join('')}` : '🚙';
    car.classList.toggle('broken', !won);
    car.style.left = '0%'; $('#o-done', root).style.width = '0%';
    requestAnimationFrame(() => requestAnimationFrame(() => { car.style.left = `${at}%`; $('#o-done', root).style.width = `${at}%`; }));
    $('#o-rank', root).hidden = true;
    const banked = $('#o-banked', root); banked.textContent = ''; banked.className = 'banked';
    $('#o-record', root).hidden = !r.newRecord;
    ovOver.classList.toggle('good', r.reason === 'finished');
    ovOver.hidden = false;
    $<HTMLButtonElement>('[data-act="restart"]', ovOver).focus();
  });

  // your place in the world, once this run's score has been posted
  onPosted((board) => {
    if (ovOver.hidden || !last || board !== `hill-${last.worldId}`) return;
    void myRank(board, true).then((n) => { const el = $('#o-rank', root); if (n && !ovOver.hidden) { $('b', el).textContent = `#${n.toLocaleString()}`; el.hidden = false; } });
  });

  // ---- races against ghosts ----
  bus.on('race-over', (r: RaceOver) => {
    releaseAll();
    const name = r.setup.opp.name;
    $('#rr-title', root).textContent = r.won ? `🏆 ${t('You win!')}` : t('{x} wins', { x: name });
    $('#rr-me', root).textContent = formatScore(r.myS);
    $('#rr-them', root).textContent = formatScore(r.gS);
    $('#rr-them-name', root).textContent = name;
    const rating = $('#rr-rating', root); rating.className = 'race-rating'; rating.textContent = r.setup.rated ? '…' : '';
    $('#rr-ghost', root).textContent = '';
    ovRace.classList.toggle('good', r.won);
    ovRace.hidden = false;
    $<HTMLButtonElement>('[data-act="restart"]', ovRace).focus();
  });
  bus.on('race-settled', (s: { committed: { kind: string; outcome?: RaceOutcome; why?: string }; ghost: string }) => {
    const el = $('#rr-rating', root);
    const c = s.committed;
    if (c.kind === 'rated' && c.outcome) {
      const o = c.outcome, d = o.after - o.before;
      el.className = `race-rating ${d >= 0 ? 'up' : 'down'}`;
      el.innerHTML = `${t('Rating')} <b>${o.before}</b> → <b>${o.after}</b> (${d >= 0 ? '▲' : '▼'}${Math.abs(d)}) · 🏆 <b>+${o.pts}</b>`;
    } else { el.className = `race-rating ${c.kind === 'error' ? 'bad' : ''}`; el.textContent = c.kind === 'error' ? c.why ?? '' : ''; }
    $('#rr-ghost', root).textContent = s.ghost === 'saved' ? '👻 ✓' : '';
  });

  // ---- live races: the places, filled in as the others arrive ----
  const paintLive = () => {
    const s = live.get();
    if (ovLive.hidden || s.phase !== 'race') return;
    const order = standings(s, metresOf), won = s.win === s.me, w = s.players.find((p) => p.s === s.win);
    $('#lv-title', root).textContent = won ? `🏆 ${t('You win!')}` : w ? `🏁 ${t('{x} wins', { x: w.name })}` : '🏁 …';
    ovLive.classList.toggle('good', won);
    const list = $('#lv-list', root); list.innerHTML = '';
    order.forEach((o, i) => {
      const li = document.createElement('li'); if (o.p.s === s.me) li.className = 'me';
      const end = o.fin ? (o.fin.d >= RACE_M ? `${Math.floor(o.fin.t / 60000)}:${((o.fin.t / 1000) % 60).toFixed(1).padStart(4, '0')}` : `${o.d} m`) : `${o.d} m${o.p.off ? ' 💨' : ' …'}`;
      li.innerHTML = `<span class="pl">${['🥇', '🥈', '🥉'][i] ?? i + 1}</span><i style="background:${SLOT_COLOR[o.p.s]}"></i><b></b><span class="bar"><i style="width:${(o.d / RACE_M) * 100}%;background:${SLOT_COLOR[o.p.s]}"></i></span><em>${end}</em>`;
      $('b', li).textContent = o.p.s === s.me ? t('You') : o.p.name;
      list.appendChild(li);
    });
    $('#lv-pts', root).innerHTML = s.points ? `⭐ <b>+${s.points.plus}</b> → <b>${s.points.pts.toLocaleString()}</b>` : '';
  };
  let cheered = '';
  bus.on('live-over', () => { releaseAll(); ovPause.hidden = true; ovLive.hidden = false; ovLive.querySelectorAll('button').forEach((b) => { b.disabled = false; }); paintLive(); });
  live.subscribe(() => {
    const s = live.get();
    if (!ovLive.hidden && s.win && cheered !== s.code) { cheered = s.code; audio.jingle(s.win === s.me ? 'record' : 'over'); if (s.win === s.me) countRaceWin(); }
    paintLive();
  });
  setInterval(() => { if (!ovLive.hidden && !live.get().win) paintLive(); }, 500);

  bus.on('event-result', (ev: EventRun, r: EventResult) => {
    const el = $('#o-banked', root);
    el.className = 'banked';
    if (ev.test) { el.textContent = ''; return; }
    const medal = ['', '🥉', '🥈', '🥇'], bits = [r.bestTime !== undefined ? `⏱ ${r.bestTime.toFixed(1)} s` : ''];
    if (ev.goals.length) bits.push(ev.kind === 'weekly' ? `${medal[r.reached]}${r.reached < 3 ? ` → ${medal[r.reached + 1]} ${ev.goals[r.reached].toLocaleString()} m` : ''}` : `🏁 ${ev.goals[0].toLocaleString()} m ${r.reached ? '✅' : ''}`);
    el.textContent = bits.filter(Boolean).join(' · ');
    if (r.firstClear) bus.emit('toast', ev.kind === 'daily' ? `✅ ${t('Daily challenge')} 🔥 ${r.streak}` : `${medal[r.reached]} ${t('Weekly event')}`, 'bonus');
    onEventResult(ev, r);
  });

  bus.on('banked', (b: BankResult) => {
    const el = $('#o-banked', root);
    if (b.saved === 'not-saved') {
      el.className = 'banked bad';
      el.textContent = `⚠️ ${t('Not saved')}`;
      return;
    }
    el.className = 'banked';
    el.textContent = `⭐ +${b.xp} XP · ✓ ${t('Saved')}`;
    if (b.levelUp) bus.emit('toast', `⭐ ${t('Level {n}', { n: b.levelUp.to })}  🪙 +${b.levelUp.coins.toLocaleString()}${b.levelUp.gems ? ` 💎 +${b.levelUp.gems}` : ''}`, 'bonus');
    b.completed.forEach((_, i) => setTimeout(() => bus.emit('toast', `🎯 ${t('Mission done')}`, 'good'), 600 * (i + 1)));
    if (goalReady(profile.get())) setTimeout(() => bus.emit('toast', `🏅 ${t('Goals')}`, 'bonus'), 600 * (b.completed.length + 1));
  });

  // ---- per-frame HUD paint (only touches the DOM when a value changes) ----
  const el = {
    coins: $('#h-coins', root), gems: $('#h-gems', root),
    dist: $('#h-dist', root), best: $('#h-best', root), speed: $('#h-speed', root), limit: $('#limit', root),
    heat: $('#heat', root), heatFill: $('#heat i', root), nitro: $('#btn-nitro', root), nFill: root.querySelector('#n-fill') as SVGRectElement,
    parts: Object.fromEntries(PARTS.map((id) => [id, $(`#p-${id}`, root)])) as Record<Part, HTMLElement>,
  };
  const prev: Record<string, string | number | boolean> = {};
  const set = (k: string, v: string | number | boolean, fn: () => void) => { if (prev[k] !== v) { prev[k] = v; fn(); } };
  const frame = () => {
    for (const id of PARTS) {
      const v = Math.round(hud[id] * 100);
      set(id, v, () => {
        const n = el.parts[id];
        if (v < (n.dataset.v ? Number(n.dataset.v) - 3 : 100) && v < 100) { n.classList.remove('hit'); void n.offsetWidth; n.classList.add('hit'); }
        n.dataset.v = String(v); n.style.setProperty('--v', String(v)); n.setAttribute('aria-valuenow', String(v));
        n.classList.toggle('worn', v < 70 && v >= DAMAGE.failing * 100); n.classList.toggle('bad', v < DAMAGE.failing * 100);
      });
    }
    const heat = Math.round(hud.heat * 100);
    set('heat', heat, () => { el.heatFill.style.transform = `scaleX(${heat / 100})`; el.heat.classList.toggle('hot', heat > 75); el.heat.setAttribute('aria-valuenow', String(heat)); });
    set('slow', hud.slowDown, () => { el.limit.classList.toggle('slow', hud.slowDown); });
    set('coins', hud.coins, () => { el.coins.textContent = hud.coins.toLocaleString(); bump(el.coins); });
    set('gems', hud.gems, () => { el.gems.textContent = String(hud.gems); bump(el.gems); });
    set('dist', hud.distance, () => { el.dist.textContent = String(hud.distance); });
    set('best', hud.best, () => { el.best.textContent = String(hud.best); });
    set('speed', hud.speedKmh, () => { el.speed.textContent = String(hud.speedKmh); });
    const boost = Math.round(hud.boost * 200) / 200;
    set('boost', boost, () => { el.nFill.setAttribute('y', String(76 - boost * 55)); el.nitro.classList.toggle('empty', boost <= 0); });
    set('boosting', hud.boosting, () => { el.nitro.classList.toggle('active', hud.boosting); });
    if (raceHud.on) paintRace();
    requestAnimationFrame(frame);
  };
  const race = { name: $('#r-name', root), gap: $('#r-gap', root), me: $('#r-me', root), them: $('#r-them', root), bar: $('#race-bar', root) };
  const dots = $('#r-dots', root), count = $('#count321', root);
  const paintRace = () => {
    set('count', raceHud.count ?? -1, () => { count.hidden = raceHud.count === null; if (raceHud.count !== null) { count.textContent = String(raceHud.count); count.classList.remove('pop'); void count.offsetWidth; count.classList.add('pop'); audio.click(); } });
    race.them.hidden = !!raceHud.dots;
    const sig = raceHud.dots ? raceHud.dots.map((d) => `${d.s}${d.at}`).join() : '';
    set('dots', sig, () => { dots.innerHTML = (raceHud.dots ?? []).map((d) => `<i class="race-dot them" style="left:${Math.min(100, (d.at / raceHud.finish) * 100)}%;background:${d.color}"></i>`).join(''); });
    if (raceHud.dots) set('r-name', `${raceHud.place}/${raceHud.of}`, () => { race.name.textContent = `${['🥇', '🥈', '🥉'][raceHud.place - 1] ?? '🏁'} ${raceHud.place}/${raceHud.of}`; });
    else     set('r-name', raceHud.name, () => { race.name.textContent = `👻 ${raceHud.name}`; });
    const m = Math.round(raceHud.gapM), ahead = m >= 0;
    const secs = raceHud.gapS === null || Math.abs(raceHud.gapS) > 99 ? '' : ` · ${Math.abs(raceHud.gapS).toFixed(1)} s`;
    const txt = m === 0 ? 'Level!' : `${ahead ? '+' : '−'}${Math.abs(m)} m${ahead ? '' : secs}`;
    set('r-gap', txt, () => { race.gap.textContent = txt; race.bar.classList.toggle('ahead', ahead && m !== 0); race.bar.classList.toggle('behind', !ahead); race.gap.setAttribute('aria-label', ahead ? `${Math.abs(m)} metres ahead` : `${Math.abs(m)} metres behind`); });
    const pos = (v: number) => `${Math.max(0, Math.min(100, (v / raceHud.finish) * 100)).toFixed(1)}%`;
    set('r-me', pos(raceHud.me), () => { race.me.style.left = pos(raceHud.me); });
    set('r-them', pos(raceHud.them), () => { race.them.style.left = pos(raceHud.them); });
  };
  requestAnimationFrame(frame);
}

/** Count a number up from zero (straight to the value when motion is reduced). */
function countUp(n: HTMLElement, to: number): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { n.textContent = to.toLocaleString(); return; }
  const t0 = performance.now();
  const step = (now: number) => { const k = Math.min(1, (now - t0) / 700); n.textContent = Math.round(to * (1 - (1 - k) ** 3)).toLocaleString(); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

function bump(n: HTMLElement): void {
  n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump');
}

async function share(r: RunResult): Promise<void> {
  const text = `I drove ${r.distance} m on ${WORLD_BY_ID[r.worldId]?.name ?? 'the hills'} in Hill Ride and grabbed ${r.coins} coins!`;
  try {
    if (navigator.share) await navigator.share({ title: 'Hill Ride', text, url: location.href });
    else { await navigator.clipboard.writeText(`${text} ${location.href}`); bus.emit('toast', 'Result copied', 'good'); }
  } catch { /* user cancelled */ }
}
