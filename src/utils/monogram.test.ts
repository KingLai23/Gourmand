import { monogram } from './monogram';

describe('monogram', () => {
  it.each([
    ['The Copper Ladle', 'CL'],
    ['Saffron & Stone', 'SS'],
    ['Pizzeria Libretto', 'PL'],
    ['Morning Crumb Bakery', 'MC'],
    ['Pho', 'P'],
    ['The', 'T'],
    ['café', 'C'],
    ['  ', '?'],
    ['24 Hour Diner', '2H'],
  ])('%s → %s', (name, expected) => {
    expect(monogram(name)).toBe(expected);
  });
});
