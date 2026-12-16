import {
  distanceMeters,
  formatDistance,
  inRegion,
  isSearched,
  movedFar,
  regionAround,
  regionFitting,
  roundPoint,
  searchRadiusFor,
} from './geo';

const spadina = { lat: 43.6532, lng: -79.3976 };

describe('distanceMeters', () => {
  it('is zero for the same point and about 1.1 km for 0.01° of latitude', () => {
    expect(distanceMeters(spadina, spadina)).toBe(0);
    const d = distanceMeters(spadina, {
      lat: spadina.lat + 0.01,
      lng: spadina.lng,
    });
    expect(d).toBeGreaterThan(1100);
    expect(d).toBeLessThan(1125);
  });
});

describe('formatDistance', () => {
  it('uses metres under 1 km and one decimal under 10 km', () => {
    expect(formatDistance(3)).toBe('10 m');
    expect(formatDistance(124)).toBe('120 m');
    expect(formatDistance(1440)).toBe('1.4 km');
    expect(formatDistance(12_400)).toBe('12 km');
  });
});

describe('regions', () => {
  it('centres a region on a point and contains it', () => {
    const r = regionAround(spadina, 3);
    expect(r.latitude).toBe(spadina.lat);
    expect(r.latitudeDelta).toBeCloseTo(3 / 111);
    expect(r.longitudeDelta).toBeGreaterThan(r.latitudeDelta); // wider in degrees away from the equator
    expect(inRegion(spadina, r)).toBe(true);
    expect(inRegion({ lat: spadina.lat + 0.1, lng: spadina.lng }, r)).toBe(false);
  });

  it('fits several points, and returns null for none', () => {
    const points = [spadina, { lat: 43.7, lng: -79.3 }];
    const r = regionFitting(points)!;
    points.forEach((p) => expect(inRegion(p, r)).toBe(true));
    expect(regionFitting([])).toBeNull();
    expect(regionFitting([spadina])!.latitudeDelta).toBeCloseTo(2 / 111);
  });

  it('rounds points to about 100 m', () => {
    expect(roundPoint({ lat: 43.65324, lng: -79.39768 })).toEqual({
      lat: 43.653,
      lng: -79.398,
    });
  });

  it('notices when the map moved a real distance', () => {
    const r = regionAround(spadina, 3);
    expect(movedFar(spadina, r)).toBe(false);
    expect(movedFar(spadina, { ...r, latitude: spadina.lat + 0.02 })).toBe(true);
  });

  it('searches a radius between half the width and half the height of the view', () => {
    // regionAround makes a square: 3 km tall and 3 km wide, so the radius is 1.5 km.
    expect(searchRadiusFor(regionAround(spadina, 3))).toBeCloseTo(1500, -1);
    // A view twice as tall as it is wide (1 km by 2 km) searches 750 m.
    const tall = regionAround(spadina, 2);
    expect(searchRadiusFor({ ...tall, longitudeDelta: tall.longitudeDelta / 2 })).toBeCloseTo(750, -1);
  });
});

describe('isSearched', () => {
  const view = regionAround(spadina, 3);
  const here = { center: spadina, radius: searchRadiusFor(view) };

  it('is false before any search', () => {
    expect(isSearched(view, [])).toBe(false);
  });

  it('counts a search of this view, or one a short way off', () => {
    expect(isSearched(view, [here])).toBe(true);
    expect(isSearched(view, [{ ...here, center: { lat: spadina.lat + 0.004, lng: spadina.lng } }])).toBe(true); // ~440 m
  });

  it('ignores a search far from the view', () => {
    expect(isSearched(view, [{ ...here, center: { lat: spadina.lat + 0.03, lng: spadina.lng } }])).toBe(false); // ~3.3 km
  });

  it('ignores a search much narrower than this zoom, and finds the one that fits among several', () => {
    const narrow = { center: spadina, radius: here.radius / 3 };
    expect(isSearched(view, [narrow])).toBe(false);
    expect(isSearched(view, [narrow, here])).toBe(true);
    expect(isSearched(regionAround(spadina, 1), [narrow])).toBe(true); // zoomed in to its size
  });
});
