import {
  DAILY_LIMITS,
  FOOD_TYPES,
  GLOBAL_DAILY_LIMITS,
  globalLimitFor,
  isLimitVerdict,
  isFoodPlace,
  limitMessage,
  NEARBY_TYPES,
  NotFoodPlaceError,
  parseAutocomplete,
  parseNearby,
  parseRating,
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
      { placeId: 'ChIJabc1234567', name: 'Pai', secondary: 'Duncan Street, Toronto', distanceMeters: null },
      { placeId: 'ChIJxyz7654321', name: 'Fallback name', secondary: null, distanceMeters: null },
    ]);
  });

  it('handles an empty response', () => {
    expect(parseAutocomplete({})).toEqual([]);
  });

  it('drops places Google typed as something other than food, in food searches only', () => {
    const json = {
      suggestions: [
        { placePrediction: { placeId: 'ChIJburger0001', text: { text: 'Fresh Burger' }, types: ['hamburger_restaurant', 'restaurant', 'food'] } },
        { placePrediction: { placeId: 'ChIJmarket0001', text: { text: 'T&T Supermarket' }, types: ['supermarket', 'grocery_store', 'food', 'store'] } },
        { placePrediction: { placeId: 'ChIJnotypes001', text: { text: 'No types given' } } },
      ],
    };
    expect(parseAutocomplete(json, { foodOnly: true }).map((s) => s.name)).toEqual(['Fresh Burger', 'No types given']);
    expect(parseAutocomplete(json).map((s) => s.name)).toEqual(['Fresh Burger', 'T&T Supermarket', 'No types given']);
  });

  it('passes on the distance from the search point, but not a zero one', () => {
    const json = {
      suggestions: [
        { placePrediction: { placeId: 'ChIJfar0000001', text: { text: 'Far' }, distanceMeters: 2300 } },
        { placePrediction: { placeId: 'ChIJhere000001', text: { text: 'Here' }, distanceMeters: 0 } },
      ],
    };
    expect(parseAutocomplete(json).map((s) => s.distanceMeters)).toEqual([2300, null]);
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
        types: ['thai_restaurant', 'restaurant', 'food', 'point_of_interest', 'establishment'],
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

  it('refuses places that aren’t food or drink places, such as a house or a school', () => {
    const base = { id: 'ChIJabc1234567', displayName: { text: 'Somewhere' } };
    expect(() => placeToRestaurant({ ...base, types: ['premise', 'street_address'] })).toThrow(NotFoodPlaceError);
    expect(() => placeToRestaurant({ ...base, types: ['school', 'point_of_interest'] })).toThrow(NotFoodPlaceError);
    expect(() => placeToRestaurant(base)).toThrow(NotFoodPlaceError); // no types at all
  });
});

describe('isFoodPlace', () => {
  it('accepts a food type anywhere in the list, not only the first', () => {
    expect(isFoodPlace(['hotel', 'lodging', 'restaurant', 'establishment'])).toBe(true);
    expect(isFoodPlace(['gas_station', 'cafe'])).toBe(true);
    expect(isFoodPlace(['coffee_shop', 'store'])).toBe(true);
    expect(isFoodPlace(['ramen_restaurant'])).toBe(true);
  });

  it('refuses places with no food or drink type, such as a supermarket Google also calls "food"', () => {
    expect(isFoodPlace(['supermarket', 'grocery_store', 'food', 'store'])).toBe(false);
    expect(isFoodPlace(['food'])).toBe(false);
    expect(isFoodPlace(['grocery_store', 'store'])).toBe(false);
    expect(isFoodPlace([])).toBe(false);
    expect(isFoodPlace(undefined)).toBe(false);
  });

  it('accepts every specific type autocomplete and nearby search ask Google for', () => {
    // "food" is the broad collection autocomplete filters on; results are then checked one by one.
    for (const t of [...FOOD_TYPES.filter((t) => t !== 'food'), ...NEARBY_TYPES]) expect(isFoodPlace([t])).toBe(true);
  });
});

describe('parseRequest', () => {
  const sessionToken = 'b3a1c2d4-1111-4222-8333-444455556666';

  it('accepts a rating lookup without a session token, and checks its place ID', () => {
    expect(parseRequest({ action: 'rating', placeId: 'ChIJabc1234567' })).toEqual({
      action: 'rating',
      placeId: 'ChIJabc1234567',
    });
    expect(parseRequest({ action: 'rating', placeId: 'demo:1' })).toBe('Missing or invalid placeId.');
    expect(parseRequest({ action: 'rating' })).toBe('Missing or invalid placeId.');
  });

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
      radius: 1500,
      rank: 'distance',
    });
    expect(
      parseRequest({ action: 'nearby', near: { lat: 43.65, lng: -79.4 }, radius: 812.4, rank: 'popularity' }),
    ).toEqual({ action: 'nearby', near: { lat: 43.65, lng: -79.4 }, radius: 812, rank: 'popularity' });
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
    expect(parseRequest({ action: 'nearby', near: { lat: 43, lng: 0 }, radius: '900' })).toMatch(/Radius/);
  });

  it('keeps a nearby radius inside the allowed range', () => {
    const near = { lat: 43.65, lng: -79.4 };
    expect(parseRequest({ action: 'nearby', near, radius: 5 })).toMatchObject({ radius: 200 });
    expect(parseRequest({ action: 'nearby', near, radius: 50_000 })).toMatchObject({ radius: 3000 });
    expect(parseRequest({ action: 'nearby', near, rank: 'cheapest' })).toMatchObject({ rank: 'distance' });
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
    for (const action of ['autocomplete', 'details', 'locate', 'nearby', 'rating'] as const) {
      expect(DAILY_LIMITS[action]).toBeGreaterThan(0);
      // One user alone must not be able to use up the day for everyone.
      expect(DAILY_LIMITS[action] * 3).toBeLessThanOrEqual(globalLimitFor(action).limit);
    }
  });

  it('puts details and locate under one global limit, since both are Place Details', () => {
    expect(globalLimitFor('details')).toBe(globalLimitFor('locate'));
    expect(globalLimitFor('nearby').actions).toEqual(['nearby']);
  });

  it('keeps a month at the global limits inside Google’s free monthly allowance', () => {
    const freePerMonth: Record<string, number> = { autocomplete: 10_000, details: 5_000, nearby: 5_000, rating: 1_000 };
    for (const group of GLOBAL_DAILY_LIMITS) {
      expect(group.limit * 31).toBeLessThanOrEqual(freePerMonth[group.actions[0]]);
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

describe('parseRating', () => {
  it('keeps a rating with its count, rounded to one decimal', () => {
    expect(
      parseRating({ rating: 4.46, userRatingCount: 1234, googleMapsUri: 'https://maps.google.com/?cid=123' }),
    ).toEqual({ rating: 4.5, count: 1234, url: 'https://maps.google.com/?cid=123' });
  });

  it('drops a rating without a count, or a count without a rating, but keeps the link', () => {
    const url = 'https://www.google.com/maps/place/?q=place_id:abc';
    expect(parseRating({ rating: 4.2, googleMapsUri: url })).toEqual({ rating: null, count: null, url });
    expect(parseRating({ userRatingCount: 12 })).toEqual({ rating: null, count: null, url: null });
  });

  it('refuses out-of-range values and links that are not Google Maps', () => {
    expect(parseRating({ rating: 7, userRatingCount: 3 }).rating).toBeNull();
    expect(parseRating({ rating: 4, userRatingCount: 0 }).count).toBeNull();
    expect(parseRating({ googleMapsUri: 'https://evil.example/maps' }).url).toBeNull();
  });
});
