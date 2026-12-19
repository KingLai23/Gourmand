/** A Christmas friend that sits on the corner of some boxes. */
export type ChristmasFriend = 'snowman' | 'reindeer';

/** About one box in this many gets a friend. */
export const FRIEND_EVERY = 6;

/** FNV-1a: a small, stable string hash, so a box's friend is the same on every phone and visit. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * Which friend, if any, sits on the box for this id (a review, a place or a person). Picked from
 * the id rather than at random, so a card keeps its friend as you scroll and come back.
 */
export function christmasFriendFor(id: string | null | undefined): ChristmasFriend | null {
  if (!id) return null;
  const h = hash(id);
  if (h % FRIEND_EVERY !== 0) return null;
  return Math.floor(h / FRIEND_EVERY) % 2 === 0 ? 'snowman' : 'reindeer';
}

/**
 * Whether the box for this id also gets a smaller pile of snow on its top-right corner (about half
 * do, so the snow looks fallen rather than stamped). Never alongside a friend, who takes a corner.
 */
export function rightSnowFor(id: string | null | undefined): boolean {
  if (!id || christmasFriendFor(id)) return false;
  return (hash(id) >>> 7) % 2 === 0;
}

/** About one box in this many gets a string of Christmas lights instead of snow. */
export const LIGHTS_EVERY = 3;

/**
 * Whether the box for this id wears a string of lights along its top edge instead of snow (user
 * decision 2026-12-18: about one box in three). Picked from the id, so it stays put.
 */
export function christmasLightsFor(id: string | null | undefined): boolean {
  if (!id) return false;
  return (hash(id) >>> 11) % LIGHTS_EVERY === 0;
}

/** Closest and farthest a string's bulbs sit from each other, and from the box's ends. */
export const LIGHT_GAP = { min: 30, max: 58 };
export const LIGHT_END = 14;

export type Bulb = {
  /** Centre of the bulb's base on the box's top edge, from the box's left. */
  x: number;
  /** Degrees the bulb leans: a little left or right. */
  tilt: number;
  /** Which bulb colour, counting along the string. */
  color: number;
};

/** A small seeded generator (mulberry32), so a box's string comes out the same every time. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Where the bulbs go along a top edge this wide (user request 2026-12-18: fewer bulbs, spaced at
 * random). Gaps of 30 to 58 pt, leaning up to 14° either way, starting on any colour; chosen from
 * the box's id, so a string never rearranges itself.
 */
export function lightBulbs(width: number, id: string): Bulb[] {
  const rnd = seeded(hash(id));
  const bulbs: Bulb[] = [];
  const firstColor = Math.floor(rnd() * 4);
  let x = LIGHT_END + rnd() * (LIGHT_GAP.min / 2);
  while (x <= width - LIGHT_END) {
    const lean = 4 + rnd() * 10;
    bulbs.push({ x, tilt: rnd() < 0.5 ? -lean : lean, color: (firstColor + bulbs.length) % 4 });
    x += LIGHT_GAP.min + rnd() * (LIGHT_GAP.max - LIGHT_GAP.min);
  }
  return bulbs;
}
