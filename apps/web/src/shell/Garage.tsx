import { useState, type JSX } from 'react';
import { useProfile, fmt, useViewportHeight } from './store';
import { VehicleView } from './VehicleView';
import { VEHICLES, VEHICLE_BY_ID } from '@shared/configs/vehicles';
import { UPGRADES, MAX_LEVEL, applyUpgrades, ratings, upgradePrice, ZERO_LEVELS } from '@shared/configs/upgrades';
import { COSMETIC_SLOTS, type CosmeticSlot } from '@shared/configs/cosmetics';
import { buyUpgrade, buyVehicle, customOf, equipCosmetic, selectVehicle, upgradesOf } from '../game/profile';
import { powerOf } from '@shared/configs/power';
import { t } from '../i18n';
import { audio } from '../game/audio';
import { Air, Bolt, Coin, Gem, Grip, Lock, Shield, Speed, UPGRADE_ICONS } from './icons';
import { RideScene } from './RideScene';
import { WORLD_BY_ID } from '@shared/configs/worlds';
import type { UpgradeKind } from '@shared/types/game';

const STAT_ICON: Record<string, () => JSX.Element> = { Speed, Power: Bolt, Grip, Strength: Shield, Air };
/** Ten marks, each worth several levels. */
const PIPS = 10, PER_PIP = MAX_LEVEL / PIPS;
const hex = (n?: number) => `#${(n ?? 0).toString(16).padStart(6, '0')}`;
const SLOT_LABEL: Record<CosmeticSlot, string> = { paint: 'Paint', skin: 'Skin', sticker: 'Sticker', rim: 'Rims', tyre: 'Tyres', helmet: 'Helmet', jacket: 'Jacket' };

export function Garage({ notify }: { notify: (m: string) => void }) {
  const p = useProfile();
  const [viewId, setViewId] = useState(p.selectedVehicle);
  const [panel, setPanel] = useState<'upgrades' | 'style'>('upgrades');
  const [slot, setSlot] = useState<CosmeticSlot>('paint');
  const [flash, setFlash] = useState<UpgradeKind | null>(null);
  const [hoverKind, setHoverKind] = useState<UpgradeKind | null>(null);
  const [bounce, setBounce] = useState(0);
  const vh = useViewportHeight();
  const compact = vh < 480;

  const v = VEHICLE_BY_ID[viewId];
  const owned = p.ownedVehicles.includes(v.id);
  const lv = owned ? upgradesOf(v.id) : ZERO_LEVELS;
  const custom = customOf(v.id);
  const now = ratings(applyUpgrades(v, lv));
  const nextLv = hoverKind && lv[hoverKind] < MAX_LEVEL ? { ...lv, [hoverKind]: lv[hoverKind] + 1 } : null;
  const after = nextLv ? ratings(applyUpgrades(v, nextLv)) : null;

  const pick = (id: string) => { audio.click(); setViewId(id); if (p.ownedVehicles.includes(id)) selectVehicle(id); };
  const doBuyVehicle = async () => {
    const r = await buyVehicle(v.id);
    if (r.ok) { audio.jingle('record'); setBounce((b) => b + 1); notify(t('{x} is yours!', { x: v.name })); } else notify(r.reason);
  };
  const doUpgrade = async (kind: UpgradeKind) => {
    const r = await buyUpgrade(v.id, kind);
    if (r.ok) { audio.coin('gold'); setFlash(kind); setBounce((b) => b + 1); setTimeout(() => setFlash(null), 700); } else notify(r.reason);
  };
  const doEquip = async (s: CosmeticSlot, id: string) => {
    const r = await equipCosmetic(v.id, s, id);
    if (r.ok) { audio.click(); setBounce((b) => b + 1); } else notify(r.reason);
  };

  return (
    <div className="garage">
      <div className="carousel" role="listbox" aria-label="Vehicles">
        {VEHICLES.map((x) => {
          const have = p.ownedVehicles.includes(x.id);
          return (
            <button key={x.id} role="option" aria-selected={x.id === viewId} className={`vcard ${x.id === viewId ? 'on' : ''} ${have ? '' : 'locked'}`} onClick={() => pick(x.id)}>
              <VehicleView v={x} c={customOf(x.id)} width={compact ? 70 : 96} animate={false} />
              <span className="vcard-name">{x.name}</span>
              {!have && <span className="vcard-price"><Lock /> {fmt(x.price)}</span>}
              {have && x.id === p.selectedVehicle && <span className="vcard-tag">{t('Driving')}</span>}
            </button>
          );
        })}
      </div>

      <div className="garage-main">
        <section className="pcard showroom">
          <div className="showroom-stage">
            <RideScene w={WORLD_BY_ID[p.selectedWorld]}><VehicleView key={bounce} v={v} c={custom} width={Math.min(300, Math.max(160, vh * 0.4))} className={bounce ? 'pop' : ''} /></RideScene>
          </div>
          <div className="showroom-info">
            <h2>{v.name} <small className="owned-n">{p.ownedVehicles.length}/{VEHICLES.length}</small> <span className="power-chip" aria-label={`Power ${powerOf(v, lv)}`}><Bolt />{fmt(powerOf(v, lv))}{nextLv && powerOf(v, nextLv) > powerOf(v, lv) ? <em>+{fmt(powerOf(v, nextLv) - powerOf(v, lv))}</em> : null}</span></h2>
            <div className="stats">
              {now.map((r, i) => (
                <div className="stat" key={r.label}>
                  <span>{STAT_ICON[r.label]?.()}{t(r.label)}</span>
                  <div className="bar big">
                    {after && after[i].value > r.value && <i className="ghost" style={{ width: `${after[i].value * 100}%` }} />}
                    <i style={{ width: `${r.value * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
            {!owned && (
              <button className="btn primary wide" onClick={doBuyVehicle} disabled={p.coins < v.price}>
                <Coin /> {p.coins < v.price ? t('Need {n} more', { n: v.price - p.coins }) : t('Buy for {n}', { n: v.price })}
              </button>
            )}
          </div>
        </section>

        {owned && (
          <section className="pcard tuning">
            <div className="seg tabs" role="tablist">
              <button role="tab" aria-selected={panel === 'upgrades'} onClick={() => setPanel('upgrades')}>{t('Upgrades')}</button>
              <button role="tab" aria-selected={panel === 'style'} onClick={() => setPanel('style')}>{t('Customise')}</button>
            </div>
            {panel === 'upgrades' ? (
              <ul className="upgrades">
                {UPGRADES.map((u) => {
                  const level = lv[u.kind], maxed = level >= MAX_LEVEL;
                  const price = maxed ? 0 : upgradePrice(v, u.kind, level + 1);
                  return (
                    <li key={u.kind} title={u.effect} className={flash === u.kind ? 'flash' : ''} onMouseEnter={() => setHoverKind(u.kind)} onMouseLeave={() => setHoverKind(null)}>
                      <span className="u-icon" aria-hidden>{(UPGRADE_ICONS[u.kind] ?? UPGRADE_ICONS.engine)()}</span>
                      <div className="u-text">
                        <b>{t(u.name)} <small>{level}/{MAX_LEVEL}</small></b>
                        <div className="pips" aria-hidden>{Array.from({ length: PIPS }, (_, i) => {
                          const fill = Math.max(0, Math.min(1, level / PER_PIP - i));
                          const next = hoverKind === u.kind && !maxed && i === Math.floor(level / PER_PIP);
                          return <i key={i} className={next ? 'next' : fill === 1 ? 'on' : ''} style={fill > 0 && fill < 1 && !next ? { background: `linear-gradient(90deg, var(--leaf) ${fill * 100}%, rgba(42, 26, 20, 0.12) 0)` } : undefined} />;
                        })}</div>
                      </div>
                      <button className="btn buy" disabled={maxed} onClick={() => doUpgrade(u.kind)} onFocus={() => setHoverKind(u.kind)} onBlur={() => setHoverKind(null)}
                        aria-label={maxed ? `${u.name} maxed` : `Upgrade ${u.name} to level ${level + 1} for ${price} coins`}>
                        {maxed ? t('MAX') : <><Coin />{fmt(price)}</>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="style">
                <div className="chips-row" role="tablist">
                  {(Object.keys(SLOT_LABEL) as CosmeticSlot[]).map((s) => (
                    <button key={s} role="tab" aria-selected={slot === s} className={`pill ${slot === s ? 'on' : ''}`} onClick={() => setSlot(s)}>{t(SLOT_LABEL[s])}</button>
                  ))}
                </div>
                <div className="swatches">
                  {COSMETIC_SLOTS[slot].map((item) => {
                    const have = p.ownedCosmetics.includes(`${slot}:${item.id}`);
                    const on = custom[slot] === item.id;
                    return (
                      <button key={item.id} className={`swatch ${on ? 'on' : ''}`} onClick={() => doEquip(slot, item.id)} aria-pressed={on}
                        aria-label={`${item.name}${have ? '' : `, ${item.price} ${item.currency}`}`}>
                        <span className="sw-chip" style={item.color !== undefined ? { background: `linear-gradient(135deg, ${hex(item.color)} 60%, ${hex(item.color2 ?? item.color)} 60%)` } : undefined}>
                          {item.color === undefined && <span className="sw-letter">{item.name.slice(0, 2)}</span>}
                        </span>
                        <span className="sw-name">{item.name}</span>
                        <span className="sw-price">{on ? t('Equipped') : have ? t('Owned') : <>{item.currency === 'gems' ? <Gem /> : <Coin />}{fmt(item.price)}</>}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
