/**
 * Dev-only automated drive test. Steps the game at a fixed 60 Hz as fast as possible with a simple
 * "keep the nose level" policy and reports distance, top speed and how the run ended.
 * Usage in the console: __runVeh(['bus','tank'], 'snow', 30)
 * A share code as the 4th argument drives that track instead: __runVeh(['starter-jeep'], '', 40, 'HR2-…')
 * The 5th argument picks the driver: 'careless' floors it with nitro, 'careful' keeps to about 30 km/h.
 * Runs bank coins into the local profile like real runs do; __resetTestProfile() undoes that.
 */
import type Phaser from 'phaser';
import { controls } from '../game/input';
import { hud } from '../game/bus';
import { decodeTrack } from '../game/events';

export function installTestBot(game: Phaser.Game): void {
  let t = performance.now() + 1e6;
  const step = () => { t += 16.667; game.step(t, 16.667); };
  const backup = localStorage.getItem('ridge-rush:profile:v2');
  Object.assign(window, {
    __runVeh(ids: string[], world = 'green-hills', secs = 30, track?: string, style: 'normal' | 'careless' | 'careful' = 'normal'): string[] {
      const event = track ? decodeTrack(track) ?? undefined : undefined;
      if (event) event.test = true;
      game.loop.sleep();
      const out: string[] = [];
      for (const id of ids) {
        game.scene.start('game', { vehicleId: id, worldId: event?.worldId ?? world, event });
        for (let i = 0; i < 5; i++) step();
        const s = game.scene.getScene('game') as unknown as { jeep: { angle: number; grounded: boolean; x: number }; over: boolean };
        let end = '', top = 0, steps = 0;
        for (let i = 0; i < 60 * secs; i++) {
          const j = s.jeep, a = j.angle;
          if (style === 'careless') { controls.gas = true; controls.nitro = hud.boost > 0; controls.brake = false; }
          else if (style === 'careful' && j.grounded) { controls.nitro = false; controls.gas = a > -0.6 && hud.speedKmh < 30 && hud.heat < 0.8; controls.brake = hud.speedKmh > 36; }
          else if (j.grounded) { controls.gas = a > -0.5; controls.brake = a < -0.75; controls.nitro = Math.abs(a) < 0.2 && hud.boost > 0.4; }
          else { controls.nitro = false; controls.gas = a > 0.25; controls.brake = a < -0.25; }
          steps++;
          try { step(); } catch (e) { end = `ERROR ${String(e).slice(0, 100)}`; break; }
          top = Math.max(top, hud.speedKmh);
          if (!Number.isFinite(j.x)) { end = 'NaN'; break; }
          if (s.over) { end = document.getElementById('o-reason')?.textContent ?? 'over'; break; }
        }
        out.push(`${id}@${event?.title ?? world}: ${hud.distance} m, top ${top} km/h, ${(secs && steps / 60).toFixed(0)} s, engine/axle/tyres ${[hud.engine, hud.axle, hud.tyres].map((v) => Math.round(v * 100)).join('/')} ${end}`);
        controls.gas = controls.brake = controls.nitro = false;
      }
      game.loop.wake();
      return out;
    },
    __resetTestProfile(): void { if (backup) localStorage.setItem('ridge-rush:profile:v2', backup); else localStorage.removeItem('ridge-rush:profile:v2'); location.reload(); },
  });
}
