/**
 * A friendly name for users who signed in without one (email + code), e.g. "Silver Heron". Picked from the user's
 * id, so the same user always gets the same name. Words are calm and positive on purpose: this is a money app.
 */
const ADJECTIVES = [
  'Amber', 'Bright', 'Calm', 'Clear', 'Coral', 'Cosmic', 'Crystal', 'Dawn', 'Gentle', 'Golden',
  'Hazel', 'Ivory', 'Jade', 'Lucky', 'Lunar', 'Maple', 'Misty', 'Noble', 'Ocean', 'Olive',
  'Quiet', 'Rapid', 'Royal', 'Sage', 'Silver', 'Solar', 'Steady', 'Stellar', 'Sunny', 'Swift',
  'Teal', 'Velvet', 'Vivid', 'Warm', 'Wild', 'Wise', 'Azure', 'Brave', 'Breezy', 'Cedar',
];

const NOUNS = [
  'Falcon', 'Heron', 'Otter', 'Fox', 'Panda', 'Lynx', 'Robin', 'Dolphin', 'Sparrow', 'Koala',
  'Owl', 'Swan', 'Tiger', 'Wren', 'Badger', 'Finch', 'Hawk', 'Lark', 'Puffin', 'Raven',
  'Comet', 'Meadow', 'River', 'Summit', 'Harbor', 'Canyon', 'Glacier', 'Island', 'Aurora', 'Breeze',
  'Willow', 'Cedar', 'Lotus', 'Orchid', 'Pine', 'Fern', 'Maple', 'Brook', 'Ridge', 'Sky',
];

/** FNV-1a, 32-bit: a stable spread of the id over the word lists. */
function hash(s: string, seed: number): number {
  let h = 0x811c9dc5 ^ seed;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function generatedName(userId: string): string {
  // One hash, split between the two lists, so every pairing is equally likely.
  const h = hash(userId, 0);
  const adjective = ADJECTIVES[h % ADJECTIVES.length]!;
  let noun = NOUNS[Math.floor(h / ADJECTIVES.length) % NOUNS.length]!;
  // "Maple Maple", "Cedar Cedar": take the next noun.
  if (noun === adjective) noun = NOUNS[(NOUNS.indexOf(noun) + 1) % NOUNS.length]!;
  return `${adjective} ${noun}`;
}

/** First name from Google's full name ("Priya Sharma" → "Priya"); null if it doesn't look like a name. */
export function firstNameOf(full: string | null | undefined): string | null {
  const first = full?.trim().split(/\s+/)[0];
  if (!first || first.length > 24 || !/\p{L}/u.test(first)) return null;
  return first;
}
