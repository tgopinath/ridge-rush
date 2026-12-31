import type React from "react";
export const Coin = () => <span className="ico-coin" aria-hidden />;
export const Gem = () => <span className="ico-gem" aria-hidden />;
export const HomeIcon = () => <svg viewBox="0 0 24 24" aria-hidden><path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" fill="currentColor" /></svg>;
export const GarageIcon = () => <svg viewBox="0 0 24 24" aria-hidden><path d="M2 9 12 3l10 6v12h-3v-9H5v9H2zm5 5h10v2H7zm0 4h10v3H7z" fill="currentColor" /></svg>;
export const WorldIcon = () => <svg viewBox="0 0 24 24" aria-hidden><path d="M2 19c3-6 5-9 8-9s4 4 6 4 3-2 6-4v9z" fill="currentColor" /><circle cx="17" cy="6" r="3" fill="currentColor" /></svg>;
export const Lock = () => <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm2 0h6V7a3 3 0 0 0-6 0z" fill="currentColor" /></svg>;
export const RanksIcon = () => <svg viewBox="0 0 24 24" aria-hidden><path d="M7 3h10v2h4v3a5 5 0 0 1-4.6 5A5 5 0 0 1 13 16.9V19h4v2H7v-2h4v-2.1A5 5 0 0 1 7.6 13 5 5 0 0 1 3 8V5h4zm0 4H5v1a3 3 0 0 0 2 2.8zm10 0v3.8A3 3 0 0 0 19 8V7z" fill="currentColor" /></svg>;
export const RaceIcon = () => <svg viewBox="0 0 24 24" aria-hidden><path d="M4 3h2v18H4zm3 1h13v9H7zm2 2v2h3V6zm3 2v2h3V8zm3-2v2h3V6zm-6 4v2h3v-2zm6 0v2h3v-2z" fill="currentColor" fillRule="evenodd" /></svg>;
export const MissionIcon = () => <svg viewBox="0 0 24 24" aria-hidden><path d="M5 3h2v18H5zM8 4h11l-2.5 4L19 12H8z" fill="currentColor" /></svg>;

/** Line icons for the upgrade list (stroke = currentColor). */
const S = (d: string) => () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
export const UPGRADE_ICONS: Record<string, () => React.JSX.Element> = {
  engine: S('M4 10h3l2-3h6v3h2l2 2v4h-2v2h-4l-2-2H9v-2H7v2H4zM12 4v3'),
  suspension: S('M12 3v3M8 6h8M9 9l6 2-6 2 6 2-6 2M8 19h8M12 19v2'),
  tires: S('M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM12 3v5M12 16v5M3 12h5M16 12h5'),
  fuel: S('M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4'),
  turbo: S('M13 2 4 14h7l-1 8 9-12h-7z'),
  awd: S('M5 7h14M5 17h14M8 7v10M16 7v10M3 5v4M21 5v4M3 15v4M21 15v4'),
  stability: S('M12 3v18M5 7h14M5 7l-3 7a4 4 0 0 0 6 0zM19 7l-3 7a4 4 0 0 0 6 0zM8 21h8'),
};
export const Pen = () => <svg className="pen" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" /></svg>;

export const Trophy = () => <svg className="gi" viewBox="0 0 24 24" aria-hidden><path d="M7 3h10v2h4v3a5 5 0 0 1-4.6 5A5 5 0 0 1 13 16.9V19h4v2H7v-2h4v-2.1A5 5 0 0 1 7.6 13 5 5 0 0 1 3 8V5h4z" fill="currentColor" /></svg>;
export const Flag = () => <svg className="gi" viewBox="0 0 24 24" aria-hidden><path d="M5 2h2v20H5z" fill="currentColor" /><path d="M8 4h13v10H8z" fill="#fffaf0" stroke="currentColor" strokeWidth="1.5" /><path d="M8 4h3.3v3.3H8zM14.5 4h3.3v3.3h-3.3zM11.3 7.3h3.2v3.4h-3.2zM17.8 7.3H21v3.4h-3.2zM8 10.7h3.3V14H8zM14.5 10.7h3.3V14h-3.3z" fill="currentColor" /></svg>;
/** Small filled icons for facts shown as meters. */
const F = (d: string) => () => <svg className="gi" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
export const Grip = F('M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18zM12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3');
export const Gravity = F('M12 3v13M6 11l6 6 6-6M5 21h14');
export const Speed = F('M4 18a9 9 0 1 1 16 0M12 14l5-6');
export const Bolt = F('M13 2 5 14h6l-1 8 8-12h-6z');
export const Shield = F('M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z');
export const Air = F('M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h7');
export const Crack = F('M4 5h16v14H4zM13 5l-3 5 4 2-4 7');
export const Draw = () => <svg viewBox="0 0 112 64" className="draw-art" aria-hidden><rect width="112" height="64" rx="6" fill="#0b464a" /><path d="M0 48C18 48 22 28 38 28s18 18 34 14 18-22 40-22v44H0z" fill="#c9a27a" /><path d="M0 48C18 48 22 28 38 28s18 18 34 14 18-22 40-22" fill="none" stroke="#f6b81c" strokeWidth="4" strokeDasharray="7 5" /><path d="m84 6 8 8-18 18-10 2 2-10z" fill="#fff3d9" stroke="#2a1a14" strokeWidth="2.5" strokeLinejoin="round" /></svg>;
