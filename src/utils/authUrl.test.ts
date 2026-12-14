import { chooseAuthRedirectUrl, parseUrlParams, readAuthRedirect, redirectUsesIpAddress } from './authUrl';

describe('chooseAuthRedirectUrl', () => {
  const tunnel = 'c-kinglai23-qy7p1u-mxmka2h2swslciqj.on.expo.app';

  it('keeps hostname-based URLs as they are', () => {
    expect(chooseAuthRedirectUrl(`exps://${tunnel}/--/auth/callback`, tunnel)).toBe(
      `exps://${tunnel}/--/auth/callback`,
    );
    expect(chooseAuthRedirectUrl('foodhallto://auth/callback', undefined)).toBe('foodhallto://auth/callback');
  });

  it('switches an IP-based URL to the tunnel host from the manifest', () => {
    expect(chooseAuthRedirectUrl('exp://192.168.2.196:8081/--/auth/callback', tunnel)).toBe(
      `exps://${tunnel}/--/auth/callback`,
    );
    expect(chooseAuthRedirectUrl('exp://192.168.2.196:8081/--/auth/callback', `${tunnel}/`)).toBe(
      `exps://${tunnel}/--/auth/callback`,
    );
  });

  it('uses the first candidate that is a hostname, from hosts or full URLs', () => {
    const lan = 'exp://192.168.2.196:8081/--/auth/callback';
    expect(
      chooseAuthRedirectUrl(lan, [
        '192.168.2.196:8081',
        undefined,
        `https://${tunnel}/node_modules/entry.bundle?x=1`,
      ]),
    ).toBe(`exps://${tunnel}/--/auth/callback`);
    expect(chooseAuthRedirectUrl(lan, [null, tunnel, 'other.on.expo.app'])).toBe(
      `exps://${tunnel}/--/auth/callback`,
    );
  });

  it('leaves the IP URL when there is no tunnel (so the caller can explain)', () => {
    const lan = 'exp://192.168.2.196:8081/--/auth/callback';
    expect(chooseAuthRedirectUrl(lan, '192.168.2.196:8081')).toBe(lan);
    expect(chooseAuthRedirectUrl(lan, undefined)).toBe(lan);
    expect(
      chooseAuthRedirectUrl(lan, ['192.168.2.196:8081', 'http://192.168.2.196:8081/entry.bundle', null]),
    ).toBe(lan);
  });

  it('uses the tunnel when Expo Go hands out the app scheme', () => {
    // Expo Go on Android can report itself as a bare app; foodhallto:// would open an installed build.
    const appScheme = 'foodhallto://auth/callback';
    expect(chooseAuthRedirectUrl(appScheme, tunnel, 'auth/callback', true)).toBe(
      `exps://${tunnel}/--/auth/callback`,
    );
    expect(
      chooseAuthRedirectUrl(appScheme, [null, `https://${tunnel}/entry.bundle`], 'auth/callback', true),
    ).toBe(`exps://${tunnel}/--/auth/callback`);
  });

  it('keeps the app scheme in an installed build, or when no tunnel is known', () => {
    const appScheme = 'foodhallto://auth/callback';
    expect(chooseAuthRedirectUrl(appScheme, tunnel)).toBe(appScheme);
    expect(chooseAuthRedirectUrl(appScheme, [undefined, null], 'auth/callback', true)).toBe(appScheme);
  });

  it('keeps an Expo Go hostname URL when loaded from a dev server', () => {
    const url = `exp://${tunnel}/--/auth/callback`;
    expect(chooseAuthRedirectUrl(url, 'other.on.expo.app', 'auth/callback', true)).toBe(url);
  });
});

describe('redirectUsesIpAddress', () => {
  it('flags IPv4 and IPv6 hosts (what Supabase rejected in testing)', () => {
    expect(redirectUsesIpAddress('exp://192.168.1.5:8081/--/auth/callback')).toBe(true);
    expect(redirectUsesIpAddress('exp://10.0.0.7/--/auth/callback')).toBe(true);
    expect(redirectUsesIpAddress('exp://[fe80::1]:8081/--/auth/callback')).toBe(true);
  });

  it('allows hostnames (tunnel, LAN names) and app schemes', () => {
    expect(redirectUsesIpAddress('exp://abc-anonymous-8081.exp.direct/--/auth/callback')).toBe(false);
    expect(redirectUsesIpAddress('exp://my.host.lan:8081/--/auth/callback')).toBe(false);
    expect(redirectUsesIpAddress('foodhallto://auth/callback')).toBe(false);
    expect(redirectUsesIpAddress('foodhallto:///auth/callback')).toBe(false);
  });
});

describe('parseUrlParams', () => {
  it('reads query and fragment, decoding values', () => {
    expect(parseUrlParams('exp://192.168.1.5:8081/--/auth/callback?code=abc%2F1&x=a+b#y=2')).toEqual({
      code: 'abc/1',
      x: 'a b',
      y: '2',
    });
  });

  it('prefers the query when a key appears in both', () => {
    expect(parseUrlParams('foodhallto://auth/callback?code=q#code=h')).toEqual({ code: 'q' });
  });

  it('handles URLs without params', () => {
    expect(parseUrlParams('foodhallto://auth/callback')).toEqual({});
  });
});

describe('readAuthRedirect', () => {
  it('returns the PKCE code', () => {
    expect(readAuthRedirect('exp://host/--/auth/callback?code=123')).toEqual({ kind: 'code', code: '123' });
  });

  it('returns a readable error, from the query or the fragment', () => {
    expect(
      readAuthRedirect('foodhallto://auth/callback?error=access_denied&error_description=User+cancelled'),
    ).toEqual({ kind: 'error', message: 'User cancelled' });
    expect(readAuthRedirect('foodhallto://auth/callback#error=server_error')).toEqual({
      kind: 'error',
      message: 'server_error',
    });
  });

  it('returns none when there is nothing to read', () => {
    expect(readAuthRedirect('foodhallto://auth/callback')).toEqual({ kind: 'none' });
  });
});
