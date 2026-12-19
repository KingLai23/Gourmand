import {
  FRIEND_EVERY,
  LIGHTS_EVERY,
  LIGHT_END,
  LIGHT_GAP,
  christmasFriendFor,
  christmasLightsFor,
  lightBulbs,
  rightSnowFor,
} from './christmas';

const ids = Array.from({ length: 6000 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);

describe('christmasFriendFor', () => {
  it('gives no friend without an id', () => {
    expect(christmasFriendFor(null)).toBeNull();
    expect(christmasFriendFor(undefined)).toBeNull();
    expect(christmasFriendFor('')).toBeNull();
  });

  it('always picks the same friend for the same id', () => {
    for (const id of ids.slice(0, 200)) {
      expect(christmasFriendFor(id)).toBe(christmasFriendFor(id));
    }
  });

  it('puts a friend on about one box in six, both kinds', () => {
    const picks = ids.map(christmasFriendFor);
    const friends = picks.filter(Boolean).length;
    expect(friends / ids.length).toBeGreaterThan(1 / FRIEND_EVERY - 0.03);
    expect(friends / ids.length).toBeLessThan(1 / FRIEND_EVERY + 0.03);
    const snowmen = picks.filter((p) => p === 'snowman').length;
    expect(snowmen / friends).toBeGreaterThan(0.4);
    expect(snowmen / friends).toBeLessThan(0.6);
  });
});

describe('rightSnowFor', () => {
  it('puts a right-hand pile on about half the boxes, never with a friend', () => {
    const piles = ids.filter(rightSnowFor);
    expect(piles.length / ids.length).toBeGreaterThan(0.3);
    expect(piles.length / ids.length).toBeLessThan(0.55);
    expect(piles.every((id) => christmasFriendFor(id) === null)).toBe(true);
    expect(rightSnowFor(null)).toBe(false);
  });
});

describe('christmasLightsFor', () => {
  it('strings lights on about one box in three, and none without an id', () => {
    const lit = ids.filter(christmasLightsFor).length;
    expect(lit / ids.length).toBeGreaterThan(1 / LIGHTS_EVERY - 0.03);
    expect(lit / ids.length).toBeLessThan(1 / LIGHTS_EVERY + 0.03);
    expect(christmasLightsFor(null)).toBe(false);
  });

  it('is independent of the friends', () => {
    const withFriend = ids.filter((id) => christmasFriendFor(id));
    const lit = withFriend.filter(christmasLightsFor).length;
    expect(lit / withFriend.length).toBeGreaterThan(0.25);
    expect(lit / withFriend.length).toBeLessThan(0.42);
  });
});

describe('lightBulbs', () => {
  it('spaces bulbs unevenly within the gaps, clear of both ends', () => {
    for (const id of ids.slice(0, 300)) {
      const bulbs = lightBulbs(358, id);
      expect(bulbs[0].x).toBeGreaterThanOrEqual(LIGHT_END);
      expect(bulbs[bulbs.length - 1].x).toBeLessThanOrEqual(358 - LIGHT_END);
      for (let i = 1; i < bulbs.length; i++) {
        const gap = bulbs[i].x - bulbs[i - 1].x;
        expect(gap).toBeGreaterThanOrEqual(LIGHT_GAP.min);
        expect(gap).toBeLessThanOrEqual(LIGHT_GAP.max);
      }
      for (const b of bulbs) expect(Math.abs(b.tilt)).toBeLessThanOrEqual(14);
    }
  });

  it('has about half as many bulbs as an even 22 pt string, and some variety', () => {
    const counts = ids.slice(0, 300).map((id) => lightBulbs(358, id).length);
    const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
    expect(mean).toBeGreaterThan(6);
    expect(mean).toBeLessThan(10);
    expect(new Set(counts).size).toBeGreaterThan(1);
    expect(lightBulbs(150, ids[0]).length).toBeGreaterThanOrEqual(2);
  });

  it('is the same every time for the same box, and nothing on an unmeasured box', () => {
    expect(lightBulbs(358, ids[1])).toEqual(lightBulbs(358, ids[1]));
    expect(lightBulbs(0, ids[1])).toEqual([]);
  });
});
