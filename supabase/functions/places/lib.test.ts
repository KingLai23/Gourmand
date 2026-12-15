import {
  DAILY_LIMITS,
  GLOBAL_DAILY_LIMITS,
  globalLimitFor,
  isLimitVerdict,
  limitMessage,
  parseAutocomplete,
  parseNearby,
  parseRequest,
  pickCity,
  placeToArea,
  placeToRestaurant,
} from './lib';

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
      kind: 'food',
      near: null,
    });
    expect(
      parseRequest({
        action: 'autocomplete',
        input: 'queen st',
        sessionToken,
        kind: 'area',
        near: { lat: 43.65, lng: -79.4 },
      }),
    ).toEqual({ action: 'autocomplete', input: 'queen st', sessionToken, kind: 'area', near: { lat: 43.65, lng: -79.4 } });
    expect(parseRequest({ action: 'locate', placeId: 'ChIJabc1234567', sessionToken })).toEqual({
      action: 'locate',
      placeId: 'ChIJabc1234567',
      sessionToken,
    });
    // Nearby search needs no session token.
    expect(parseRequest({ action: 'nearby', near: { lat: 43.65, lng: -79.4 } })).toEqual({
      action: 'nearby',
      near: { lat: 43.65, lng: -79.4 },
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
    expect(parseRequest({ action: 'nearby' })).toMatch(/needs a location/);
    expect(parseRequest({ action: 'nearby', near: { lat: 91, lng: 0 } })).toMatch(/in range/);
    expect(parseRequest({ action: 'nearby', near: { lat: '43', lng: 0 } })).toMatch(/in range/);
  });
});

describe('parseNearby', () => {
  it('keeps places with an id, a name and a location', () => {
    expect(
      parseNearby({
        places: [
          {
            id: 'ChIJabc1234567',
            displayName: { text: 'Pai' },
            formattedAddress: '18 Duncan St',
            location: { latitude: 43.6479, longitude: -79.3884 },
          },
          { id: 'ChIJnoLocation1', displayName: { text: 'Nowhere' } },
          { displayName: { text: 'No id' }, location: { latitude: 1, longitude: 2 } },
        ],
      }),
    ).toEqual([{ placeId: 'ChIJabc1234567', name: 'Pai', address: '18 Duncan St', lat: 43.6479, lng: -79.3884 }]);
    expect(parseNearby({})).toEqual([]);
  });
});

describe('placeToArea', () => {
  it('returns the name and position', () => {
    expect(
      placeToArea({ id: 'x', displayName: { text: 'Queen St W' }, location: { latitude: 43.64, longitude: -79.4 } }),
    ).toEqual({ label: 'Queen St W', lat: 43.64, lng: -79.4 });
    expect(() => placeToArea({ id: 'x', displayName: { text: 'No location' } })).toThrow();
  });
});

describe('daily limits', () => {
  it('gives every action a user limit well under its global limit', () => {
    for (const action of ['autocomplete', 'details', 'locate', 'nearby'] as const) {
      expect(DAILY_LIMITS[action]).toBeGreaterThan(0);
      // One user alone must not be able to use up the day for everyone.
      expect(DAILY_LIMITS[action] * 3).toBeLessThanOrEqual(globalLimitFor(action).limit);
    }
  });

  it('puts details and locate under one global limit, since both are Place Details', () => {
    expect(globalLimitFor('details')).toBe(globalLimitFor('locate'));
    expect(globalLimitFor('nearby').actions).toEqual(['nearby']);
  });

  it('keeps 30 days at the global limits inside Google’s free monthly allowance', () => {
    const freePerMonth: Record<string, number> = { autocomplete: 10_000, details: 5_000, nearby: 5_000 };
    for (const group of GLOBAL_DAILY_LIMITS) {
      expect(group.limit * 30).toBeLessThanOrEqual(freePerMonth[group.actions[0]]);
    }
  });

  it('lets an ok call through and explains a refused one', () => {
    expect(limitMessage('ok')).toBeNull();
    expect(limitMessage('user_limit')).toMatch(/today’s limit/);
    expect(limitMessage('global_limit')).toMatch(/Try again tomorrow/);
  });

  it('only trusts the answers take_places_call gives', () => {
    expect(isLimitVerdict('ok')).toBe(true);
    expect(isLimitVerdict('user_limit')).toBe(true);
    expect(isLimitVerdict('global_limit')).toBe(true);
    expect(isLimitVerdict(null)).toBe(false);
    expect(isLimitVerdict('OK')).toBe(false);
  });
});
