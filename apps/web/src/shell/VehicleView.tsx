import type { Customization, VehicleDef } from '@shared/types/game';
import { preview } from './store';

/**
 * The real vehicle artwork from the game, with its real wheels spinning (CSS) and a gentle
 * suspension bob. `size` is the rendered width in px of the vehicle's art box.
 */
export function VehicleView({ v, c, width, animate = true, className = '' }: { v: VehicleDef; c: Customization; width: number; animate?: boolean; className?: string }) {
  const p = preview(v, c);
  if (!p) return <div style={{ width, height: width * 0.5 }} />;
  const k = width / p.w;
  return (
    <div className={`vview ${animate ? 'anim' : ''} ${p.hover ? 'hover' : ''} ${className}`} style={{ width, height: p.h * k }} aria-label={v.name} role="img">
      <img className="vbody" src={p.src} alt="" draggable={false} style={{ width: p.w * k, height: p.h * k }} />
      {p.wheels.map((wh, i) => !wh.hidden && (
        <img key={i} className="vwheel" src={p.wheel} alt="" draggable={false}
          style={{ width: wh.r * 2 * k, height: wh.r * 2 * k, left: (p.ox + wh.x - wh.r) * k, top: (p.oy + wh.y - wh.r) * k }} />
      ))}
      {p.hover && p.wheels.map((wh, i) => <span key={`g${i}`} className="vglow" style={{ width: 34 * k, height: 18 * k, left: (p.ox + wh.x - 17) * k, top: (p.oy + 20) * k }} />)}
    </div>
  );
}
