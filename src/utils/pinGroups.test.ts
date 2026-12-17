import { regionAround } from './geo';
import { coveredBy, fanOut, groupPins, isStacked, type MapPin } from './pinGroups';

const center = { lat: 43.7677, lng: -79.4141 }; // North York Centre
const region = regionAround(center, 1); // about 1 km top to bottom
const size = { width: 400, height: 400 }; // so one screen point is about 2.5 m
const pin = (key: string, dLat: number, score: number | null = null): MapPin => ({
  key,
  lat: center.lat + dLat,
  lng: center.lng,
  score,
});
const M = 1 / 111_000; // degrees of latitude per metre

describe('groupPins', () => {
  it('groups pins that would overlap and leaves far ones alone', () => {
    const groups = groupPins([pin('a', 0), pin('b', 30 * M), pin('c', 400 * M)], region, size);
    expect(groups.map((g) => g.members.map((m) => m.key))).toEqual([['a', 'b'], ['c']]);
  });

  it('puts the best-scored place in front, at its own spot', () => {
    const groups = groupPins([pin('plain', 0), pin('good', 20 * M, 8), pin('ok', 10 * M, 6)], region, size);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ key: 'good', best: 8, lat: center.lat + 20 * M });
    expect(groups[0].members.map((m) => m.key)).toEqual(['good', 'ok', 'plain']);
  });

  it('never groups the selected pin', () => {
    const groups = groupPins([pin('a', 0), pin('b', 5 * M)], region, size, { alone: new Set(['b']) });
    expect(groups.map((g) => g.key).sort()).toEqual(['a', 'b']);
  });

  it('splits a group once the map is zoomed in far enough', () => {
    const pins = [pin('a', 0), pin('b', 60 * M)];
    expect(groupPins(pins, region, size)).toHaveLength(1);
    expect(groupPins(pins, regionAround(center, 0.2), size)).toHaveLength(2);
  });
});

describe('isStacked and fanOut', () => {
  it('knows places in one building can only be fanned out', () => {
    const [same] = groupPins([pin('a', 0), pin('b', 5 * M)], region, size);
    const [near] = groupPins([pin('a', 0), pin('b', 60 * M)], region, size);
    expect(isStacked(same)).toBe(true);
    expect(isStacked(near)).toBe(false);
  });

  it('spreads members on a ring, the first one straight above', () => {
    const spots = fanOut(center, 4, region, size);
    expect(spots).toHaveLength(4);
    expect(spots[0].lat).toBeGreaterThan(center.lat);
    expect(spots[0].lng).toBeCloseTo(center.lng, 6);
    expect(spots[2].lat).toBeLessThan(center.lat);
  });
});

describe('coveredBy', () => {
  it('finds the pins under a selected one, and only those', () => {
    const pins = [pin('near', 30 * M), pin('far', 300 * M)]; // ~12 and ~120 screen points away
    expect(coveredBy(pins, [center], region, size)).toEqual(new Set(['near']));
  });

  it('covers nothing without a selected pin', () => {
    expect(coveredBy([pin('near', 30 * M)], [], region, size).size).toBe(0);
  });
});
