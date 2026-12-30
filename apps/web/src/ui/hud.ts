import { hud, bus } from '../game/bus';
import type { EventResult, EventRun } from '../game/events';
import { onEventResult } from '../game/baniantree';
import { controls, releaseAll } from '../game/input';
import type { RunResult } from '@shared/types/game';
import { audio } from '../game/audio';
import { saveSettings, type Quality } from '../game/settings';
import { WORLD_BY_ID } from '@shared/configs/worlds';
import type { BankResult } from '../game/profile';
import { DAMAGE, PARTS, type Part } from '../game/damage';

/**
 * DOM HUD layered over the canvas. It only reads `hud` (written by the game each frame) and
 * writes `controls`; React takes over menus in Phase 4, but the in-race HUD stays this light.
 */
export interface HudActions { pause(): void; resume(): void; restart(): void; isPaused(): boolean; toMenu(tab?: 'home' | 'garage' | 'worlds' | 'editor'): void }

const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;

const ICON = {
  pause: '<svg viewBox="0 0 24 24" width="26" height="26"><rect x="6" y="5" width="4" height="14" rx="1.5" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.5" fill="currentColor"/></svg>',
  engine: '<svg viewBox="0 0 24 24"><path d="M4 10h3l2-3h6v3h2l2 2v5h-2v2h-5l-2-2H9v-2H7v2H4zM9 4h7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  axle: '<svg viewBox="0 0 24 24"><path d="M4 6v12M8 6v12M16 6v12M20 6v12M8 12h8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  tyres: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" stroke-width="3.6"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/></svg>',
  edit: '<svg viewBox="0 0 24 24" width="24" height="24"><path d="m4 16.5 10.6-10.6 3.5 3.5L7.5 20H4v-3.5Zm12-12 1.4-1.4a1.5 1.5 0 0 1 2.1 0l1.4 1.4a1.5 1.5 0 0 1 0 2.1L19.5 8 16 4.5Z" fill="currentColor"/></svg>',
  coin: '<span class="coin-ico"></span>',
  gem: '<span class="gem-ico"></span>',
};

/** A vehicle part on the condition board: a ring that drains and changes colour as the part wears. */
const part = (id: Part, label: string) => `<div class="part" id="p-${id}" role="meter" aria-label="${label} condition" aria-valuemin="0" aria-valuemax="100"><span class="ring">${ICON[id]}</span><em>${label}</em></div>`;

/** What the driver did wrong, shown after the run. */
const TIPS: Record<string, string> = {
  'Engine blown': 'Lift off the gas now and then, and save the nitro for climbs.',
  'Axle snapped': 'Slow down before crests and land on both wheels.',
  'Tyre burst': 'Brake for the warning signs. Rocks are safe below 35 km/h.',
  crash: 'Slow down before the crest and keep the wheels under you.',
};

export function mountHud(root: HTMLElement, actions: HudActions): void {
  root.innerHTML = `
  <div class="hud-top">
    <div class="left-board">
      <div class="stone" aria-label="Distance"><span class="cap"><small>BEST</small> <b id="h-best">0</b></span><b id="h-dist">0</b><small>metres</small></div>
      <div class="purse"><span class="ctr">${ICON.coin}<b id="h-coins">0</b></span><span class="ctr">${ICON.gem}<b id="h-gems">0</b></span></div>
    </div>
    <div class="board" aria-label="Vehicle condition">
      <div class="parts">${part('engine', 'Engine')}${part('axle', 'Axle')}${part('tyres', 'Tyres')}</div>
      <div class="heat" id="heat" role="meter" aria-label="Engine heat" aria-valuemin="0" aria-valuemax="100"><span>HEAT</span><div class="heat-bar"><i></i></div></div>
    </div>
    <div class="top-btns">
      <button class="icon-btn edit-btn" id="btn-edit" data-act="editor" aria-label="Back to the track editor" hidden>${ICON.edit}</button>
      <button class="icon-btn" id="btn-pause" aria-label="Pause">${ICON.pause}</button>
    </div>
  </div>
  <div class="toasts" id="toasts" aria-live="polite"></div>
  <div class="hud-bottom">
    <button class="sign stop" id="pedal-brake" aria-label="Brake"><span>STOP</span></button>
    <div class="limit" id="limit" aria-label="Speed"><b id="h-speed">0</b><small>km/h</small><em>SLOW DOWN</em></div>
    <div class="right-pedals">
      <button class="nitro-btn" id="btn-nitro" aria-label="Nitro boost"><svg viewBox="0 0 100 90" aria-hidden="true">
        <defs><clipPath id="nclip"><rect id="n-fill" x="0" y="0" width="100" height="90"/></clipPath></defs>
        <path class="n-edge" d="M50 7 94 83H6Z"/><path class="n-back" d="M50 21 82 76H18Z"/><path class="n-level" clip-path="url(#nclip)" d="M50 21 82 76H18Z"/>
        <path class="n-icon" d="M50 34c2 9 12 13 12 24a12 12 0 0 1-24 0c0-6 4-8 5-13 3 2 4 4 4 7 3-4 4-10 3-18Z"/></svg></button>
      <button class="sign go" id="pedal-gas" aria-label="Gas"><span>GO</span></button>
    </div>
  </div>
  <div class="overlay" id="ov-pause" hidden>
    <div class="card">
      <h2>Paused</h2>
      <button class="btn primary" data-act="resume">Resume</button>
      <button class="btn" data-act="restart">Restart</button>
      <button class="btn" data-act="editor" hidden>Back to editor</button>
      <button class="btn" data-act="settings">Settings</button>
      <button class="btn" data-act="menu">Quit to menu</button>
      <p class="keys">Keys: → / D gas · ← / A brake · Space nitro · P pause · R restart</p>
    </div>
  </div>
  <div class="overlay" id="ov-over" hidden>
    <div class="card over">
      <p class="reason" id="o-reason"></p>
      <p class="tip" id="o-tip"></p>
      <div class="record" id="o-record" hidden>NEW RECORD!</div>
      <div class="big"><b id="o-dist">0</b> m</div>
      <div class="grid">
        <div><span>Coins</span><b id="o-coins">0</b></div>
        <div><span>Gems</span><b id="o-gems">0</b></div>
        <div><span>Flips</span><b id="o-flips">0</b></div>
        <div><span>Air time</span><b id="o-air">0s</b></div>
      </div>
      <p class="best-line">Best on <span id="o-world">Green Hills</span>: <b id="o-best">0</b> m</p>
      <p class="banked" id="o-banked"></p>
      <div class="row">
        <button class="btn" data-act="garage">Garage</button>
        <button class="btn" data-act="editor" hidden>Edit track</button>
        <button class="btn" data-act="share">Share</button>
        <button class="btn primary" data-act="restart">Retry</button>
      </div>
    </div>
  </div>
  <div class="overlay" id="ov-settings" hidden>
    <div class="card settings">
      <h2>Settings</h2>
      <div class="set-row">
        <label class="switch"><input type="checkbox" id="s-music-on"><span></span></label>
        <label for="s-music" class="set-label">Music</label>
        <input type="range" id="s-music" min="0" max="100" step="5" aria-label="Music volume">
      </div>
      <div class="set-row">
        <label class="switch"><input type="checkbox" id="s-sfx-on"><span></span></label>
        <label for="s-sfx" class="set-label">Effects</label>
        <input type="range" id="s-sfx" min="0" max="100" step="5" aria-label="Effects volume">
      </div>
      <div class="set-label left">Graphics</div>
      <div class="seg" role="radiogroup" aria-label="Graphics quality">
        <button role="radio" data-q="low">Low</button><button role="radio" data-q="medium">Medium</button><button role="radio" data-q="high">High</button>
      </div>
      <p class="keys" id="s-note">Particles and plants change on the next run; resolution on the next launch.</p>
      <button class="btn primary" data-act="settings-back">Done</button>
    </div>
  </div>
  <div class="rotate-hint" id="rotate-hint">Turn your phone sideways for the best view</div>`;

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

  const ovPause = $('#ov-pause', root), ovOver = $('#ov-over', root);
  $('#btn-pause', root).addEventListener('click', () => togglePause());
  let last: RunResult | null = null;
  root.addEventListener('click', (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'resume') togglePause(false);
    if (act === 'restart') restart();
    if (act === 'share' && last) share(last);
    if (act === 'menu' || act === 'garage') { closeAll(); actions.toMenu(act === 'garage' ? 'garage' : 'home'); }
    if (act === 'editor') { closeAll(); actions.toMenu('editor'); }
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
    if (!ovOver.hidden) return;
    if (!ovSettings.hidden) { ovSettings.hidden = true; ovPause.hidden = false; if (force !== true) return; }
    const pause = force ?? !actions.isPaused();
    releaseAll();
    if (pause) { actions.pause(); ovPause.hidden = false; } else { ovPause.hidden = true; actions.resume(); }
  }
  function closeAll(): void {
    releaseAll();
    ovPause.hidden = true; ovOver.hidden = true; ovSettings.hidden = true;
    root.querySelectorAll('.down').forEach((n) => n.classList.remove('down'));
    $('#toasts', root).innerHTML = '';
  }
  function restart(): void {
    releaseAll();
    ovPause.hidden = true; ovOver.hidden = true; ovSettings.hidden = true;
    root.querySelectorAll('.down').forEach((n) => n.classList.remove('down'));
    $('#toasts', root).innerHTML = '';
    actions.restart();
  }
  Object.assign(root, { togglePause, restart, closeAll });

  // ---- events from the game ----
  // test drives from the track editor swap Garage/Share for a way back to the editor
  bus.on('run-start', (m: { test: boolean }) => {
    root.querySelectorAll<HTMLElement>('[data-act="editor"]').forEach((b) => { b.hidden = !m.test; });
    root.querySelectorAll<HTMLElement>('[data-act="garage"], [data-act="share"]').forEach((b) => { b.hidden = m.test; });
  });
  bus.on('toast', (text: string, tone = 'good') => {
    const box = $('#toasts', root);
    const t = document.createElement('div');
    t.className = `toast ${tone}`; t.textContent = text;
    box.appendChild(t);
    while (box.children.length > 3) box.firstElementChild?.remove();
    setTimeout(() => t.classList.add('out'), 1600);
    setTimeout(() => t.remove(), 2100);
  });
  bus.on('gameover', (r: RunResult) => {
    last = r;
    releaseAll();
    $('#o-reason', root).textContent = r.reason === 'finished' ? `Finished in ${r.time?.toFixed(1)} s!` : r.reason === 'breakdown' ? `Breakdown: ${(r.failure ?? 'vehicle wrecked').toLowerCase()}` : r.failure ? `Fatal crash: ${r.failure.toLowerCase()}` : 'Fatal crash';
    $('#o-dist', root).textContent = String(r.distance);
    $('#o-coins', root).textContent = r.coins.toLocaleString();
    $('#o-gems', root).textContent = String(r.gems);
    $('#o-flips', root).textContent = String(r.flips);
    $('#o-air', root).textContent = `${r.airTime.toFixed(1)}s`;
    $('#o-best', root).textContent = String(r.best);
    $('#o-world', root).textContent = WORLD_BY_ID[r.worldId]?.name ?? '';
    const banked = $('#o-banked', root); banked.textContent = 'Saving…'; banked.className = 'banked';
    $('#o-record', root).hidden = !r.newRecord;
    $('#o-tip', root).textContent = r.reason === 'finished' ? '' : TIPS[r.failure ?? 'crash'] ?? '';
    ovOver.classList.toggle('good', r.reason === 'finished');
    ovOver.hidden = false;
    $<HTMLButtonElement>('[data-act="restart"]', ovOver).focus();
  });

  bus.on('event-result', (ev: EventRun, r: EventResult) => {
    const el = $('#o-banked', root);
    el.className = 'banked';
    if (ev.test) { el.textContent = 'Test drive. Nothing is saved. Tap Edit track to keep building.'; return; }
    const timeLine = r.bestTime !== undefined ? ` · fastest finish ${r.bestTime.toFixed(1)} s` : ev.custom ? ' · not finished yet' : '';
    const goal = ev.goals.length
      ? ev.kind === 'weekly'
        ? ` · ${['No medal yet', 'Bronze', 'Silver', 'Gold'][r.reached]}${r.reached < 3 ? ` (next: ${ev.goals[r.reached].toLocaleString()} m)` : ''}`
        : r.reached ? ' · Challenge complete!' : ` · Goal ${ev.goals[0].toLocaleString()} m`
      : '';
    el.textContent = `${ev.title}: best ${r.best.toLocaleString()} m${timeLine}${goal}. Event runs don’t earn coins.`;
    if (r.firstClear) bus.emit('toast', ev.kind === 'daily' ? `Daily challenge done! Streak: ${r.streak} day${r.streak === 1 ? '' : 's'}` : `${ev.title}: ${['', 'Bronze', 'Silver', 'Gold'][r.reached]} medal!`, 'bonus');
    onEventResult(ev, r);
  });

  bus.on('banked', (b: BankResult) => {
    const el = $('#o-banked', root);
    if (b.saved === 'not-saved') {
      el.className = 'banked bad';
      el.textContent = b.reason === 'offline' ? 'Offline — this run wasn’t saved.' : `This run wasn’t accepted (${b.reason}). No rewards.`;
      return;
    }
    el.className = 'banked';
    const parts = [`+${b.coins.toLocaleString()} coins`, b.gems ? `+${b.gems} gems` : '', `+${b.xp} XP`].filter(Boolean).join(' · ');
    el.textContent = `${parts} ${b.saved === 'cloud' ? '· saved to your account' : '· saved on this device'}`;
    if (b.levelUp) bus.emit('toast', `Level ${b.levelUp.to}! +${b.levelUp.coins.toLocaleString()} coins${b.levelUp.gems ? ` +${b.levelUp.gems} gems` : ''}`, 'bonus');
    b.completed.forEach((m, i) => setTimeout(() => bus.emit('toast', `Mission done: ${m}`, 'good'), 600 * (i + 1)));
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
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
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
