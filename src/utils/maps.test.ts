import { compactCount, googleMapsUrl, mapsUrl } from './maps';

const libretto = {
  name: 'Pizzeria Libretto',
  address: '5000 Yonge St, North York, ON M2N 6P1, Canada',
  lat: 43.767,
  lng: -79.413,
  google_place_id: 'ChIJn2abcdefghij',
};

describe('mapsUrl', () => {
  it('uses Apple Maps with the exact coordinates on iOS', () => {
    const url = new URL(mapsUrl(libretto, 'ios'));
    expect(url.host).toBe('maps.apple.com');
    expect(url.searchParams.get('q')).toBe('Pizzeria Libretto');
    expect(url.searchParams.get('ll')).toBe('43.767,-79.413');
  });

  it('falls back to the address on iOS when there are no coordinates', () => {
    const url = new URL(mapsUrl({ ...libretto, lat: null, lng: null }, 'ios'));
    expect(url.searchParams.get('ll')).toBeNull();
    expect(url.searchParams.get('address')).toBe(libretto.address);
  });

  it('uses Google Maps with the place id elsewhere', () => {
    const url = new URL(mapsUrl(libretto, 'android'));
    expect(url.host).toBe('www.google.com');
    expect(url.searchParams.get('query')).toBe(`Pizzeria Libretto, ${libretto.address}`);
    expect(url.searchParams.get('query_place_id')).toBe('ChIJn2abcdefghij');
  });

  it('leaves out made-up demo place ids', () => {
    const url = new URL(mapsUrl({ ...libretto, google_place_id: 'demo:libretto' }, 'android'));
    expect(url.searchParams.get('query_place_id')).toBeNull();
  });
});

describe('googleMapsUrl', () => {
  it('is a Google Maps link on every platform, the iOS one included', () => {
    const url = new URL(googleMapsUrl(libretto));
    expect(url.host).toBe('www.google.com');
    expect(url.searchParams.get('query_place_id')).toBe('ChIJn2abcdefghij');
  });
});

describe('compactCount', () => {
  it('keeps small counts whole and shortens large ones without rounding up', () => {
    expect(compactCount(87)).toBe('87');
    expect(compactCount(999)).toBe('999');
    expect(compactCount(1000)).toBe('1k');
    expect(compactCount(1299)).toBe('1.2k');
    expect(compactCount(12_480)).toBe('12k');
    expect(compactCount(999_999)).toBe('999k');
    expect(compactCount(1_250_000)).toBe('1.2M');
  });
});

