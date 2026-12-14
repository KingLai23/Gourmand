import { mapsUrl } from './maps';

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
