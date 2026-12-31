// Swap the HILL RIDE block into a full rules file without touching anything else.
export const BEGIN = '    // ── HILL RIDE (begin)';
export const END = '    // ── HILL RIDE (end)';

export function splice(full, block) {
  block = block.trimEnd();
  if (!block.startsWith(BEGIN) || !block.endsWith(END)) throw new Error('hr.rules must start and end with the HILL RIDE markers');
  const a = full.indexOf(BEGIN);
  if (a >= 0) {
    const b = full.indexOf(END, a);
    if (b < 0) throw new Error('HILL RIDE begin marker without an end marker');
    if (full.indexOf(BEGIN, a + 1) >= 0) throw new Error('two HILL RIDE blocks');
    return full.slice(0, a) + block + full.slice(b + END.length);
  }
  const shared = full.indexOf('    match /users/{uid}/{rest=**}');
  const anchor = shared >= 0 ? shared : full.indexOf('    match /{document=**}');
  if (anchor < 0) throw new Error('No anchor found in the rules');
  return full.slice(0, anchor) + block + '\n\n' + full.slice(anchor);
}

/** Everything outside the HILL RIDE block (to prove a merge left other apps alone). */
export function outside(full) {
  const a = full.indexOf(BEGIN);
  if (a < 0) return full;
  const b = full.indexOf(END, a) + END.length;
  return full.slice(0, a) + full.slice(b).replace(/^\n\n/, '');
}
