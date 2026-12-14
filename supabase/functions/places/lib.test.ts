import { parseAutocomplete, parseRequest, pickCity, placeToRestaurant } from './lib';

describe('parseAutocomplete', () => {
  it('reads place predictions and skips query predictions and duplicates', () => {
    const result = parseAutocomplete({
      suggestions: [
        {
          placePrediction: {
            placeId: 'ChIJabc1234567',
            text: { text: 'Pai, Duncan Street, Toronto, ON, Canada' },
            structuredFormat: { mainText: { text: 'Pai' }, secondaryText: { text: 'Duncan Street, Toronto' } },
          },
        },
        {} as never, // a queryPrediction-only entry
        { placePrediction: { placeId: 'ChIJabc1234567', text: { text: 'Pai again' } } },
        { placePrediction: { placeId: 'ChIJxyz7654321', text: { text: 'Fallback name' } } },
      ],
    });
    expect(result).toEqual([
      { placeId: 'ChIJabc1234567', name: 'Pai', secondary: 'Duncan Street, Toronto' },
      { placeId: 'ChIJxyz7654321', name: 'Fallback name', secondary: null },
    ]);
  });

  it('handles an empty response', () => {
    expect(parseAutocomplete({})).toEqual([]);
  });
});

describe('pickCity', () => {
  it('prefers locality, then postal_town', () => {
    expect(
      pickCity([
        { longText: 'Ontario', types: ['administrative_area_level_1'] },
        { longText: 'Toronto', types: ['locality', 'political'] },
      ]),
    ).toBe('Toronto');
    expect(pickCity([{ longText: 'London', types: ['postal_town'] }])).toBe('London');
    expect(pickCity(undefined)).toBeNull();
  });
});

describe('placeToRestaurant', () => {
  it('maps Google details to a restaurants row', () => {
    expect(
      placeToRestaurant({
        id: 'ChIJabc1234567',
        displayName: { text: ' Pai ' },
        formattedAddress: '18 Duncan St, Toronto, ON M5H 3G8, Canada',
        location: { latitude: 43.6479, longitude: -79.3884 },
        addressComponents: [{ longText: 'Toronto', types: ['locality'] }],
      }),
    ).toEqual({
      google_place_id: 'ChIJabc1234567',
      name: 'Pai',
      address: '18 Duncan St, Toronto, ON M5H 3G8, Canada',
      city: 'Toronto',
      lat: 43.6479,
      lng: -79.3884,
    });
  });

  it('rejects a place without an id or name', () => {
    expect(() => placeToRestaurant({ id: 'x' })).toThrow();
  });
});

describe('parseRequest', () => {
  const sessionToken = 'b3a1c2d4-1111-4222-8333-444455556666';

  it('accepts valid autocomplete and details requests', () => {
    expect(parseRequest({ action: 'autocomplete', input: '  pai ', sessionToken })).toEqual({
      action: 'autocomplete',
      input: 'pai',
      sessionToken,
    });
    expect(parseRequest({ action: 'details', placeId: 'ChIJabc1234567', sessionToken })).toEqual({
      action: 'details',
      placeId: 'ChIJabc1234567',
      sessionToken,
    });
  });

  it('rejects bad input with a message', () => {
    expect(parseRequest(null)).toMatch(/JSON/);
    expect(parseRequest({ action: 'autocomplete', input: 'p', sessionToken })).toMatch(/2–100/);
    expect(parseRequest({ action: 'autocomplete', input: 'pai' })).toMatch(/sessionToken/);
    expect(parseRequest({ action: 'details', placeId: '../../etc', sessionToken })).toMatch(/placeId/);
    expect(parseRequest({ action: 'delete', sessionToken })).toMatch(/Unknown action/);
  });
});
