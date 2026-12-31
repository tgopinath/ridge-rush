/* ---------- Kid-safe names: race nicknames and team names ----------
   Nicknames only come from the word generator (no free text, no flags or countries). Team names
   come from the generator or are typed, and typed ones go through the block list. The Firestore
   rules repeat the same checks (hrNameOk / hrKey / hrClean in firebase/pvp/hr.rules); a test keeps
   BLOCKED below and the rules' list identical. */

const ADJ = ['Swift', 'Dusty', 'Turbo', 'Rapid', 'Sunny', 'Lucky', 'Brave', 'Zippy', 'Mighty', 'Clever', 'Jolly', 'Rocket', 'Breezy', 'Nimble', 'Bold', 'Steady', 'Fizzy', 'Sparky', 'Misty', 'Cosmic', 'Chilly', 'Rusty', 'Bouncy', 'Golden'];
const ANIMALS = ['Yak', 'Otter', 'Falcon', 'Gecko', 'Panda', 'Tiger', 'Lynx', 'Koala', 'Hawk', 'Bison', 'Ibex', 'Puffin', 'Fox', 'Mongoose', 'Peacock', 'Jackal', 'Tortoise', 'Camel', 'Langur', 'Heron', 'Rhino', 'Badger', 'Marmot', 'Owl'];
const TEAM_NOUNS = ['Tigers', 'Comets', 'Rockets', 'Rangers', 'Pandas', 'Falcons', 'Wheels', 'Riders', 'Racers', 'Thunder', 'Climbers', 'Drifters', 'Mavericks', 'Yaks', 'Hawks', 'Gears', 'Sparks', 'Pioneers', 'Voyagers', 'Owls'];
const TEAM_ADJ = ['Turbo', 'Hill', 'Ghat', 'Dusty', 'Mighty', 'Rapid', 'Rocket', 'Thunder', 'Golden', 'Mountain', 'Sunny', 'Cosmic', 'Steady', 'Zippy', 'Brave', 'Valley', 'Monsoon', 'Summit'];

/** Substrings that make a name unusable, checked on the normalised key. Kept short on purpose:
 *  substrings like "ass", "hell" or "crap" would block Class, Shell or Scrap. */
export const BLOCKED = [
  'fuck', 'fuk', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'slut', 'whore', 'nigg', 'fag', 'rapist',
  'porn', 'sex', 'penis', 'vagina', 'boob', 'tits', 'asshole', 'bastard', 'damn', 'piss', 'wank',
  'twat', 'bollock', 'retard', 'nazi', 'hitler', 'kkk', 'cocaine', 'suicide', 'dildo', 'horny', 'nude', 'naked',
];

/** Same normalisation as the rules' hrKey: lower case, look-alike digits to letters, no spaces. */
export function nameKey(name: string): string {
  return name.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a')
    .replace(/5/g, 's').replace(/7/g, 't').replace(/8/g, 'b').replace(/ /g, '');
}

const SHAPE = /^[A-Za-z0-9]+( [A-Za-z0-9]+)*$/;
/** Tidy what someone typed: trim and squeeze spaces. */
export const tidyName = (s: string) => s.trim().replace(/\s+/g, ' ');

/** null when the name is fine, else a short reason for the form. */
export function nameProblem(raw: string): string | null {
  const n = tidyName(raw);
  if (n.length < 3) return 'At least 3 characters.';
  if (n.length > 20) return 'At most 20 characters.';
  if (!SHAPE.test(n)) return 'Letters, numbers and single spaces only.';
  if ((n.match(/[A-Za-z]/g) ?? []).length < 2) return 'Use some letters.';
  const k = nameKey(n);
  if (BLOCKED.some((w) => k.includes(w))) return 'Please pick a friendlier name.';
  return null;
}

const pick = <T,>(list: T[], r: () => number) => list[Math.floor(r() * list.length) % list.length];

/** "SwiftYak42" style racing nickname. */
export function nickname(r: () => number = Math.random): string {
  return `${pick(ADJ, r)}${pick(ANIMALS, r)}${10 + Math.floor(r() * 90)}`.slice(0, 20);
}

/** "Turbo Tigers" style team name. */
export function teamName(r: () => number = Math.random): string {
  for (;;) {
    const n = `${pick(TEAM_ADJ, r)} ${pick(TEAM_NOUNS, r)}`;
    if (n.length <= 20) return n;
  }
}

/** Every word list combination, for tests. */
export const ALL_WORDS = { ADJ, ANIMALS, TEAM_NOUNS, TEAM_ADJ };

/** Join codes: 6 characters without look-alikes (no I, O, 0, 1). */
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function joinCode(r: () => number = Math.random): string {
  let s = '';
  for (let i = 0; i < 6; i++) s += CODE_ABC[Math.floor(r() * CODE_ABC.length) % CODE_ABC.length];
  return s;
}
export const CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
export const normaliseCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

/** Random document ids for teams (letters and digits). */
export function teamId(r: () => number = Math.random): string {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < 16; i++) s += abc[Math.floor(r() * abc.length) % abc.length];
  return s;
}
