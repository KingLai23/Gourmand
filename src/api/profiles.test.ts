import { usernameSaveErrorMessage } from './profiles';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/auth', () => ({ useAuth: () => ({ session: null }) }));

describe('usernameSaveErrorMessage', () => {
  it('explains a taken username (unique violation)', () => {
    expect(usernameSaveErrorMessage({ code: '23505', message: 'duplicate key value' })).toBe(
      'That username is taken. Try another.',
    );
  });

  it('explains a format failure (check violation)', () => {
    expect(usernameSaveErrorMessage({ code: '23514' })).toMatch(/Only letters/);
  });

  it('falls back to the server message, then a generic one', () => {
    expect(usernameSaveErrorMessage({ code: 'PGRST301', message: 'JWT expired' })).toBe('JWT expired');
    expect(usernameSaveErrorMessage({})).toMatch(/Could not save/);
  });
});
