import { containsPattern } from './search';

describe('containsPattern', () => {
  it('wraps the trimmed query and squeezes spaces', () => {
    expect(containsPattern('  copper   ladle ')).toBe('%copper ladle%');
  });

  it('escapes LIKE wildcards so they match literally', () => {
    expect(containsPattern('50%_off\\')).toBe('%50\\%\\_off\\\\%');
  });

  it('returns null for blank input', () => {
    expect(containsPattern('')).toBeNull();
    expect(containsPattern('   ')).toBeNull();
  });
});
