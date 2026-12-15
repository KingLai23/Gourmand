import { getShowMap, setShowMap } from './useMapView';

describe('map view store', () => {
  afterEach(() => {
    setShowMap('home', false);
    setShowMap('restaurants', false);
  });

  it('starts on the list for every screen', () => {
    expect(getShowMap('home')).toBe(false);
    expect(getShowMap('restaurants')).toBe(false);
  });

  it('remembers each screen separately', () => {
    setShowMap('restaurants', true);
    expect(getShowMap('restaurants')).toBe(true);
    expect(getShowMap('home')).toBe(false);
  });
});
