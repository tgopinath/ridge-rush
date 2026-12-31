import type { VehicleDef } from '../types/game';

/** Baseline that every vehicle tweaks. */
const base = {
  chassisDensity: 0.0016, ballastDensity: 0.006, wheelDensity: 0.0022,
  suspensionLength: 26, suspensionStiffness: 0.22, suspensionDamping: 0.14,
  torque: 0.022, maxWheelSpin: 0.62, traction: 1, frontGrip: 1, airControl: 0.0028,
  toughness: 100, nitroPower: 1.25, frontDrive: 1,
  seat: { x: 0, y: 0 }, exhaust: { x: -74, y: 14 },
};

const LINEUP: VehicleDef[] = [
  { ...base, id: 'starter-jeep', name: 'Ghat Rickshaw', blurb: 'Three wheels, one horn, no fear. Does a bit of everything.', price: 0, art: 'jeep', defaultPaint: 'green',
    chassisWidth: 132, chassisHeight: 30, wheelRadius: [23, 23], wheelX: [-47, 47], cab: { x: 2, y: -26, w: 44, h: 22 } },
  { ...base, id: 'monster-truck', name: 'Big Stomp', blurb: 'Huge tyres and long, bouncy suspension. Laughs at bumps.', price: 9000, art: 'monster', defaultPaint: 'lime',
    chassisWidth: 150, chassisHeight: 32, chassisDensity: 0.0018, wheelRadius: [36, 36], wheelX: [-56, 56], wheelDensity: 0.0016,
    suspensionLength: 40, suspensionStiffness: 0.15, suspensionDamping: 0.12, torque: 0.026, maxWheelSpin: 0.5, traction: 1.05, seat: { x: 6, y: -4 }, cab: { x: 8, y: -40, w: 54, h: 30 }, exhaust: { x: -78, y: 0 }, closedCab: true },
  { ...base, id: 'sports-car', name: 'Velocette', blurb: 'Low and quick on smooth hills. Hates big bumps.', price: 16000, art: 'sports', defaultPaint: 'yellow',
    chassisWidth: 150, chassisHeight: 22, wheelRadius: [19, 19], wheelX: [-52, 52], suspensionLength: 17, suspensionStiffness: 0.34,
    suspensionDamping: 0.2, torque: 0.024, maxWheelSpin: 0.88, traction: 0.92, airControl: 0.002, toughness: 85, frontDrive: 0,
    seat: { x: -8, y: 4 }, cab: { x: -8, y: -22, w: 44, h: 16 }, exhaust: { x: -76, y: 8 }, driverScale: 0.9 },
  { ...base, id: 'dirt-bike', name: 'Mudlark', blurb: 'Light as a feather. Flips on a whim — mind your head.', price: 7000, art: 'bike', defaultPaint: 'orange',
    chassisWidth: 70, chassisHeight: 14, chassisDensity: 0.0016, ballastDensity: 0.004, wheelRadius: [21, 21], wheelX: [-33, 33], wheelDensity: 0.0018,
    suspensionLength: 24, suspensionStiffness: 0.2, torque: 0.026, maxWheelSpin: 0.7, airControl: 0.0048, toughness: 70, frontDrive: 0,
    seat: { x: -6, y: -2 }, cab: { x: -4, y: -26, w: 24, h: 20 }, exhaust: { x: -36, y: 6 }, handlebars: true },
  { ...base, id: 'tractor', name: 'Old Faithful', blurb: 'Slow, stubborn and grippy. Climbs walls, eventually.', price: 4500, art: 'tractor', defaultPaint: 'green',
    chassisWidth: 118, chassisHeight: 34, chassisDensity: 0.0019, wheelRadius: [34, 21], wheelX: [-40, 46], suspensionLength: 20, suspensionStiffness: 0.3,
    torque: 0.03, maxWheelSpin: 0.4, traction: 1.2, toughness: 120, frontDrive: 0.3,
    seat: { x: -24, y: -4 }, cab: { x: -24, y: -32, w: 40, h: 26 }, exhaust: { x: 30, y: -40 } },
  { ...base, id: 'bus', name: 'School Run', blurb: 'Long, heavy and stable. Takes a lot of punishment.', price: 22000, art: 'bus', defaultPaint: 'yellow',
    chassisWidth: 220, chassisHeight: 46, chassisDensity: 0.0012, ballastDensity: 0.007, wheelRadius: [24, 24], wheelX: [-78, 78],
    suspensionLength: 24, suspensionStiffness: 0.3, torque: 0.036, maxWheelSpin: 0.55, airControl: 0.0016, toughness: 170, frontDrive: 0.5,
    seat: { x: 74, y: 2 }, cab: { x: 0, y: -40, w: 210, h: 36 }, exhaust: { x: -112, y: 18 }, closedCab: true },
  { ...base, id: 'tank', name: 'Bulldozer IV', blurb: 'Tracks grip everything. Heavy, slow, unstoppable.', price: 42000, art: 'tank', defaultPaint: 'olive',
    chassisWidth: 150, chassisHeight: 34, chassisDensity: 0.002, ballastDensity: 0.008, wheelRadius: [24, 24], wheelX: [-50, 50],
    suspensionLength: 18, suspensionStiffness: 0.36, suspensionDamping: 0.22, torque: 0.05, maxWheelSpin: 0.44, traction: 1.45,
    airControl: 0.0018, toughness: 140, nitroPower: 1.4, tracks: true,
    seat: { x: -6, y: -10 }, cab: { x: -4, y: -32, w: 70, h: 24 }, exhaust: { x: -78, y: -8 } },
  { ...base, id: 'buggy', name: 'Sandhopper', blurb: 'Featherweight with long-travel springs. Made for air time.', price: 12000, art: 'buggy', defaultPaint: 'cyan',
    chassisWidth: 116, chassisHeight: 20, chassisDensity: 0.0014, ballastDensity: 0.005, wheelRadius: [25, 23], wheelX: [-46, 46],
    suspensionLength: 32, suspensionStiffness: 0.16, suspensionDamping: 0.12, torque: 0.024, maxWheelSpin: 0.7, airControl: 0.0042,
    toughness: 90, frontDrive: 0.2, seat: { x: -4, y: 2 }, cab: { x: -2, y: -24, w: 44, h: 22 } },
  { ...base, id: 'pickup', name: 'Haulmaster', blurb: 'Roomy, balanced pickup with a stronger frame.', price: 8000, art: 'pickup', defaultPaint: 'blue',
    chassisWidth: 160, chassisHeight: 30, wheelRadius: [24, 24], wheelX: [-54, 54], toughness: 125,
    seat: { x: 22, y: 4 }, cab: { x: 26, y: -36, w: 44, h: 36 }, exhaust: { x: -84, y: 14 }, closedCab: true },
  { ...base, id: 'snowmobile', name: 'Frostbite', blurb: 'Studded track and a front ski. King of ice and snow.', price: 18000, art: 'snowmobile', defaultPaint: 'purple',
    chassisWidth: 106, chassisHeight: 20, wheelRadius: [17, 13], wheelX: [-30, 42], suspensionLength: 20, suspensionStiffness: 0.28,
    torque: 0.026, maxWheelSpin: 0.75, traction: 1.6, frontGrip: 0.08, airControl: 0.0034, toughness: 90, frontDrive: 0,
    ski: true, tracks: true, seat: { x: -14, y: 2 }, cab: { x: -12, y: -24, w: 30, h: 20 }, exhaust: { x: -56, y: 2 }, handlebars: true },
  { ...base, id: 'rally-car', name: 'Gravel King', blurb: 'All-wheel-drive rally car. Grippy and fast.', price: 28000, art: 'rally', defaultPaint: 'white',
    chassisWidth: 140, chassisHeight: 24, wheelRadius: [21, 21], wheelX: [-49, 49], suspensionLength: 22, suspensionStiffness: 0.26,
    torque: 0.026, maxWheelSpin: 0.78, traction: 1.12, toughness: 95,
    seat: { x: -2, y: 8 }, cab: { x: -6, y: -34, w: 64, h: 30 }, exhaust: { x: -72, y: 10 }, closedCab: true, driverScale: 0.9 },
  { ...base, id: 'fire-truck', name: 'Hot Pursuit', blurb: 'Heavy, long and tough, with a ladder on top.', price: 34000, art: 'firetruck', defaultPaint: 'red',
    chassisWidth: 200, chassisHeight: 38, chassisDensity: 0.0014, ballastDensity: 0.008, wheelRadius: [25, 25], wheelX: [-70, 66],
    suspensionLength: 24, suspensionStiffness: 0.3, torque: 0.028, maxWheelSpin: 0.55, airControl: 0.0016, toughness: 160, frontDrive: 0.5,
    seat: { x: 66, y: 2 }, cab: { x: 0, y: -40, w: 196, h: 34 }, exhaust: { x: -102, y: 16 }, closedCab: true },
  { ...base, id: 'military', name: 'Ironhide', blurb: 'Armoured off-roader. Low centre of mass, very stable.', price: 38000, art: 'military', defaultPaint: 'sand',
    chassisWidth: 150, chassisHeight: 32, chassisDensity: 0.0018, ballastDensity: 0.009, wheelRadius: [27, 27], wheelX: [-52, 52],
    suspensionLength: 28, suspensionStiffness: 0.24, torque: 0.028, maxWheelSpin: 0.62, traction: 1.1, airControl: 0.0024,
    toughness: 130, seat: { x: 6, y: 4 }, cab: { x: 4, y: -36, w: 70, h: 36 }, exhaust: { x: -78, y: 6 }, closedCab: true },
  { ...base, id: 'supercar', name: 'Zenith GT', blurb: 'Blistering top speed. Barely any ground clearance.', price: 75000, art: 'supercar', defaultPaint: 'magenta',
    chassisWidth: 160, chassisHeight: 20, wheelRadius: [21, 19], wheelX: [-56, 56], suspensionLength: 15, suspensionStiffness: 0.38,
    suspensionDamping: 0.22, torque: 0.03, maxWheelSpin: 1.02, traction: 0.98, airControl: 0.0022, toughness: 90, frontDrive: 0.4,
    nitroPower: 1.5, seat: { x: -6, y: 10 }, cab: { x: -4, y: -24, w: 60, h: 22 }, exhaust: { x: -80, y: 6 }, closedCab: true, driverScale: 0.8 },
  { ...base, id: 'hover', name: 'Skyline Hover', blurb: 'No wheels: thrusters ride a cushion of air. Weird and wonderful.', price: 110000, art: 'hover', defaultPaint: 'cyan',
    chassisWidth: 130, chassisHeight: 24, wheelRadius: [16, 16], wheelX: [-44, 44], suspensionLength: 30, suspensionStiffness: 0.2,
    torque: 0.02, maxWheelSpin: 0.7, traction: 0.3, airControl: 0.0045, toughness: 100, nitroPower: 1.4,
    hover: true, hideWheels: true, seat: { x: -2, y: 6 }, cab: { x: 0, y: -30, w: 56, h: 30 }, exhaust: { x: -70, y: 2 }, closedCab: true, driverScale: 0.9 },
  { ...base, id: 'scooter', name: 'Market Scooter', blurb: 'Tiny wheels, big basket. Nips over the road, hates potholes.', price: 2500, art: 'scooter', defaultPaint: 'cyan',
    chassisWidth: 72, chassisHeight: 16, ballastDensity: 0.006, wheelRadius: [16, 16], wheelX: [-32, 32], wheelDensity: 0.0024, suspensionLength: 19, suspensionStiffness: 0.26,
    torque: 0.023, maxWheelSpin: 0.82, airControl: 0.004, toughness: 65, frontDrive: 0,
    seat: { x: -14, y: 2 }, cab: { x: -10, y: -24, w: 24, h: 20 }, exhaust: { x: -40, y: 10 }, handlebars: true, driverScale: 0.95 },
  { ...base, id: 'milkvan', name: 'Milk Run', blurb: 'Boxy, calm and tougher than it looks. Mind the bottles.', price: 6000, art: 'milkvan', defaultPaint: 'white',
    chassisWidth: 136, chassisHeight: 34, chassisDensity: 0.0014, ballastDensity: 0.008, wheelRadius: [21, 21], wheelX: [-44, 46], suspensionLength: 22, suspensionStiffness: 0.26,
    maxWheelSpin: 0.6, airControl: 0.0022, toughness: 115, frontDrive: 0.4,
    seat: { x: 34, y: 2 }, cab: { x: 0, y: -42, w: 124, h: 48 }, exhaust: { x: -72, y: 14 }, closedCab: true },
  { ...base, id: 'taxi', name: 'Black & Yellow', blurb: 'The old city taxi. Soft springs, round fenders, endless patience.', price: 10500, art: 'taxi', defaultPaint: 'black',
    chassisWidth: 146, chassisHeight: 28, wheelRadius: [22, 22], wheelX: [-50, 50], suspensionLength: 26, suspensionStiffness: 0.17, suspensionDamping: 0.15,
    torque: 0.023, maxWheelSpin: 0.7, traction: 1.02, toughness: 130, frontDrive: 0.2,
    seat: { x: 2, y: 8 }, cab: { x: -6, y: -34, w: 66, h: 34 }, exhaust: { x: -76, y: 12 }, closedCab: true, driverScale: 0.9 },
  { ...base, id: 'kulfi', name: 'Kulfi Express', blurb: 'An ice-cream van with a giant cone. Top-heavy but very cheerful.', price: 14000, art: 'kulfi', defaultPaint: 'magenta',
    chassisWidth: 150, chassisHeight: 34, chassisDensity: 0.0013, ballastDensity: 0.009, wheelRadius: [22, 22], wheelX: [-50, 50], suspensionLength: 24, suspensionStiffness: 0.24,
    torque: 0.026, maxWheelSpin: 0.66, airControl: 0.003, toughness: 120, frontDrive: 0.6,
    seat: { x: 40, y: 2 }, cab: { x: -4, y: -42, w: 136, h: 46 }, exhaust: { x: -80, y: 14 }, closedCab: true },
  { ...base, id: 'lorry', name: 'Horn OK', blurb: 'A hand-painted highway lorry. Pulls anything, stops for no pothole.', price: 26000, art: 'lorry', defaultPaint: 'orange',
    chassisWidth: 206, chassisHeight: 36, chassisDensity: 0.0014, ballastDensity: 0.009, wheelRadius: [27, 27], wheelX: [-66, 70], suspensionLength: 24, suspensionStiffness: 0.32,
    torque: 0.036, maxWheelSpin: 0.54, traction: 1.1, airControl: 0.0017, toughness: 185, frontDrive: 0.4,
    seat: { x: 66, y: -2 }, cab: { x: 68, y: -46, w: 60, h: 50 }, exhaust: { x: -106, y: 16 }, closedCab: true },
  { ...base, id: 'ambulance', name: 'Quick Aid', blurb: 'Light on its feet and always in a hurry. Lights on, brakes ready.', price: 31000, art: 'ambulance', defaultPaint: 'white',
    chassisWidth: 156, chassisHeight: 32, chassisDensity: 0.0013, ballastDensity: 0.009, wheelRadius: [23, 23], wheelX: [-52, 54], suspensionLength: 24, suspensionStiffness: 0.26, suspensionDamping: 0.18,
    torque: 0.028, maxWheelSpin: 0.8, traction: 1.08, airControl: 0.0026, toughness: 125, nitroPower: 1.4,
    seat: { x: 40, y: 2 }, cab: { x: -6, y: -42, w: 136, h: 46 }, exhaust: { x: -82, y: 14 }, closedCab: true },
  { ...base, id: 'digger', name: 'Digger Don', blurb: 'Bucket at the front, muscle at the back. Climbs like a goat.', price: 48000, art: 'digger', defaultPaint: 'yellow',
    chassisWidth: 150, chassisHeight: 36, chassisDensity: 0.002, ballastDensity: 0.009, wheelRadius: [36, 26], wheelX: [-46, 48], suspensionLength: 22, suspensionStiffness: 0.34, suspensionDamping: 0.2,
    torque: 0.044, maxWheelSpin: 0.44, traction: 1.4, airControl: 0.002, toughness: 200, frontDrive: 0.8,
    seat: { x: -14, y: -10 }, cab: { x: -10, y: -50, w: 54, h: 48 }, exhaust: { x: 34, y: -44 }, closedCab: true },
  { ...base, id: 'hotrod', name: 'Flathead', blurb: 'Open engine, fat rear tyres and a lot of noise.', price: 60000, art: 'hotrod', defaultPaint: 'red',
    chassisWidth: 150, chassisHeight: 22, wheelRadius: [28, 20], wheelX: [-46, 58], suspensionLength: 20, suspensionStiffness: 0.3, suspensionDamping: 0.2,
    torque: 0.034, maxWheelSpin: 0.78, traction: 1.2, airControl: 0.0026, toughness: 110, frontDrive: 0.2, nitroPower: 1.55,
    seat: { x: -22, y: 6 }, cab: { x: -22, y: -28, w: 48, h: 28 }, exhaust: { x: 20, y: -2 }, closedCab: true, driverScale: 0.85 },
  { ...base, id: 'dragster', name: 'Long Fuse', blurb: 'A needle with an engine. Ferocious in a straight line, tricky everywhere else.', price: 90000, art: 'dragster', defaultPaint: 'purple',
    chassisWidth: 206, chassisHeight: 16, chassisDensity: 0.0014, ballastDensity: 0.01, wheelRadius: [32, 17], wheelX: [-68, 84], suspensionLength: 16, suspensionStiffness: 0.36, suspensionDamping: 0.24,
    torque: 0.038, maxWheelSpin: 0.7, traction: 1.3, airControl: 0.0024, toughness: 80, frontDrive: 0, nitroPower: 1.8,
    seat: { x: -20, y: 6 }, cab: { x: -20, y: -24, w: 36, h: 24 }, exhaust: { x: -40, y: -6 }, driverScale: 0.85 },
  { ...base, id: 'rover', name: 'Moon Crab', blurb: 'Gold foil, mesh wheels and a dish. Sticks to rock and barely tips.', price: 150000, art: 'rover', defaultPaint: 'white',
    chassisWidth: 144, chassisHeight: 24, chassisDensity: 0.0015, ballastDensity: 0.012, wheelRadius: [28, 28], wheelX: [-54, 54], wheelDensity: 0.0016, suspensionLength: 34, suspensionStiffness: 0.2, suspensionDamping: 0.2,
    torque: 0.032, maxWheelSpin: 0.7, traction: 1.55, airControl: 0.0046, toughness: 150, nitroPower: 1.45,
    seat: { x: 4, y: 2 }, cab: { x: 4, y: -34, w: 62, h: 38 }, exhaust: { x: -74, y: 6 }, closedCab: true },
  { ...base, id: 'rocket', name: 'Diwali Rocket', blurb: 'Strap in, light the fuse, hold the brake. Nitro like nothing else.', price: 220000, art: 'rocket', defaultPaint: 'red',
    chassisWidth: 176, chassisHeight: 24, chassisDensity: 0.0013, ballastDensity: 0.01, wheelRadius: [24, 22], wheelX: [-58, 60], suspensionLength: 22, suspensionStiffness: 0.32, suspensionDamping: 0.22,
    torque: 0.034, maxWheelSpin: 0.92, traction: 1.25, airControl: 0.0044, toughness: 120, nitroPower: 2.1,
    seat: { x: 6, y: 4 }, cab: { x: 4, y: -28, w: 48, h: 28 }, exhaust: { x: -92, y: -4 }, closedCab: true, driverScale: 0.85 },
  { ...base, id: 'king', name: 'Mountain King', blurb: 'The last one to earn: armoured, crowned and at home on any road.', price: 350000, art: 'king', defaultPaint: 'gold',
    chassisWidth: 176, chassisHeight: 40, chassisDensity: 0.0018, ballastDensity: 0.011, wheelRadius: [38, 38], wheelX: [-60, 60], wheelDensity: 0.0016, suspensionLength: 38, suspensionStiffness: 0.24, suspensionDamping: 0.2,
    torque: 0.046, maxWheelSpin: 0.56, traction: 1.5, airControl: 0.004, toughness: 230, nitroPower: 1.7,
    seat: { x: 14, y: -4 }, cab: { x: 12, y: -46, w: 74, h: 44 }, exhaust: { x: -92, y: 0 }, closedCab: true },
];

/** One number for how strong a vehicle is: speed, pull, grip, toughness, nitro and air control against the starter (0 = same). */
export function powerScore(v: VehicleDef): number {
  const speed = v.hover ? v.maxWheelSpin * 22 : v.maxWheelSpin * (v.wheelRadius[0] + v.wheelRadius[1]) / 2;
  const ln = Math.log;
  return 2.4 * ln(speed / 14.3) + 0.9 * ln(v.torque / 0.022) + 0.9 * ln(v.hover ? 1.3 : v.traction) + 0.8 * ln(v.toughness / 100)
    + 0.9 * ln(v.nitroPower / 1.25) + 0.25 * ln(v.airControl / 0.0028) + 0.15 * (v.frontDrive - 1)
    + (v.hover ? 0.7 : 0); // floats over rocks and potholes
}
/** Coins: the stronger the vehicle, the more it costs. The starter is free. */
export function priceOf(v: VehicleDef): number {
  if (v.id === 'starter-jeep') return 0;
  const s = powerScore(v), p = 12000 * Math.exp((1.9 * s) / (1 + 0.15 * Math.max(0, s))), step = p < 20000 ? 500 : p < 100000 ? 1000 : 5000;
  return Math.max(2000, Math.round(p / step) * step);
}

/** Every vehicle, cheapest first. */
export const VEHICLES: VehicleDef[] = LINEUP.map((v) => ({ ...v, price: priceOf(v) })).sort((a, b) => a.price - b.price);

export const VEHICLE_BY_ID: Record<string, VehicleDef> = Object.fromEntries(VEHICLES.map((v) => [v.id, v]));
export const STARTER_JEEP = VEHICLE_BY_ID['starter-jeep'];
