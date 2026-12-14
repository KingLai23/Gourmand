export type AuthRedirectResult =
  | { kind: 'code'; code: string }
  | { kind: 'error'; message: string }
  | { kind: 'none' };

function decode(part: string): string {
  try {
    return decodeURIComponent(part.replace(/\+/g, ' '));
  } catch {
    return part;
  }
}

/** Collect key/value pairs from both the query (?a=1) and the fragment (#b=2) of a URL. */
export function parseUrlParams(url: string): Record<string, string> {
  const params: Record<string, string> = {};
  const hashIndex = url.indexOf('#');
  const beforeHash = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const hash = hashIndex === -1 ? '' : url.slice(hashIndex + 1);
  const queryIndex = beforeHash.indexOf('?');
  const query = queryIndex === -1 ? '' : beforeHash.slice(queryIndex + 1);

  for (const section of [query, hash]) {
    for (const pair of section.split('&')) {
      if (!pair) continue;
      const eq = pair.indexOf('=');
      const key = decode(eq === -1 ? pair : pair.slice(0, eq));
      const value = eq === -1 ? '' : decode(pair.slice(eq + 1));
      if (key && !(key in params)) params[key] = value;
    }
  }
  return params;
}

/**
 * True when a redirect URL points at a raw IP address, e.g. exp://192.168.1.5:8081/--/auth/callback.
 * Supabase won't redirect to IP-address URLs (it falls back to the Site URL), so in Expo Go the dev
 * server must be started with --tunnel, which serves the app from a hostname (…on.expo.app).
 */
export function redirectUsesIpAddress(url: string): boolean {
  const match = /^[a-z][a-z0-9+.-]*:\/\/(\[[^\]]+\]|[^/:?#]+)/i.exec(url);
  if (!match) return false;
  const host = match[1];
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[');
}

/**
 * Choose the URL Supabase should send the user back to after Google sign-in.
 *
 * `linkingUrl` comes from Linking.createURL, which uses the address the app's code was downloaded from.
 * In tunnel mode Expo Go can still download the code over the local network, so that address can be
 * an IP (exp://192.168.x.x:8081/…), which Supabase rejects. The manifest's `hostUri` still names the
 * tunnel host then, so use it instead. Tunnels are HTTPS, which Expo Go spells `exps://`.
 * Returns the IP-based URL unchanged when there's no hostname to switch to.
 */
export function chooseAuthRedirectUrl(
  linkingUrl: string,
  manifestHostUri: string | null | undefined,
  path = 'auth/callback',
): string {
  if (!redirectUsesIpAddress(linkingUrl)) return linkingUrl;
  const host = manifestHostUri?.replace(/\/+$/, '');
  if (host && !redirectUsesIpAddress(`exp://${host}`)) {
    return `exps://${host}/--/${path}`;
  }
  return linkingUrl;
}

/**
 * Read the result of the OAuth redirect back into the app,
 * e.g. exp://192.168.1.5:8081/--/auth/callback?code=abc or …?error=access_denied&error_description=…
 */
export function readAuthRedirect(url: string): AuthRedirectResult {
  const params = parseUrlParams(url);
  if (params.error || params.error_description) {
    return { kind: 'error', message: params.error_description || params.error };
  }
  if (params.code) return { kind: 'code', code: params.code };
  return { kind: 'none' };
}
