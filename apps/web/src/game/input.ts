/** Single source of truth for controls; fed by keyboard here and by on-screen pedals in the HUD. */
export const controls = { gas: false, brake: false, nitro: false };

const GAS = new Set(['ArrowRight', 'KeyD', 'ArrowUp', 'KeyW']);
const BRAKE = new Set(['ArrowLeft', 'KeyA', 'ArrowDown', 'KeyS']);
const NITRO = new Set(['Space', 'ShiftLeft', 'ShiftRight', 'KeyN']);

export function bindKeyboard(onPause: () => void, onRestart: () => void): void {
  const set = (code: string, down: boolean) => {
    if (GAS.has(code)) controls.gas = down;
    else if (BRAKE.has(code)) controls.brake = down;
    else if (NITRO.has(code)) controls.nitro = down;
    else return false;
    return true;
  };
  window.addEventListener('keydown', (e) => {
    if (e.repeat) { if (GAS.has(e.code) || BRAKE.has(e.code) || NITRO.has(e.code)) e.preventDefault(); return; }
    if (e.code === 'KeyP' || e.code === 'Escape') { onPause(); e.preventDefault(); return; }
    if (e.code === 'KeyR') { onRestart(); return; }
    if (set(e.code, true)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => { set(e.code, false); });
  window.addEventListener('blur', releaseAll);
}

export function releaseAll(): void {
  controls.gas = false; controls.brake = false; controls.nitro = false;
}
