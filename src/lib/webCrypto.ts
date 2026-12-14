import * as ExpoCrypto from 'expo-crypto';

/**
 * Fills in the two Web Crypto functions Supabase's PKCE sign-in needs, using expo-crypto.
 *
 * React Native has no global `crypto`. Without it, @supabase/auth-js makes the PKCE code verifier
 * with Math.random(), which is not secure randomness, and sends the verifier itself as the code
 * challenge (method "plain", with the warning "WebCrypto API is not supported"). With these two
 * functions it uses secure random bytes and a SHA-256 challenge (method "S256").
 *
 * Only `subtle.digest` is provided. auth-js uses the rest of SubtleCrypto (importKey, verify) only
 * in `auth.getClaims()`, which this app doesn't call; calling it would fail until those exist too.
 * Existing implementations (browsers, Node) are left alone.
 *
 * Imported for its side effect by src/lib/supabase.ts, before the client is created.
 */

type IntegerArray = Parameters<typeof ExpoCrypto.getRandomValues>[0];
type CryptoSubset = {
  getRandomValues?: (array: IntegerArray) => IntegerArray;
  subtle?: {
    digest?: (algorithm: string | { name: string }, data: BufferSource) => Promise<ArrayBuffer>;
  };
};

const DIGESTS: Record<string, ExpoCrypto.CryptoDigestAlgorithm> = {
  'SHA-1': ExpoCrypto.CryptoDigestAlgorithm.SHA1,
  'SHA-256': ExpoCrypto.CryptoDigestAlgorithm.SHA256,
  'SHA-384': ExpoCrypto.CryptoDigestAlgorithm.SHA384,
  'SHA-512': ExpoCrypto.CryptoDigestAlgorithm.SHA512,
};

const scope = globalThis as unknown as { crypto?: CryptoSubset };
// Assign only when missing: browsers expose `crypto` as a read-only property.
if (!scope.crypto) scope.crypto = {};
const webCrypto = scope.crypto;

if (typeof webCrypto.getRandomValues !== 'function') {
  webCrypto.getRandomValues = (array) => ExpoCrypto.getRandomValues(array);
}

if (!webCrypto.subtle) webCrypto.subtle = {};
const subtle = webCrypto.subtle;
if (typeof subtle.digest !== 'function') {
  subtle.digest = (algorithm, data) => {
    const name = typeof algorithm === 'string' ? algorithm : algorithm.name;
    const expoAlgorithm = DIGESTS[name.toUpperCase()];
    if (!expoAlgorithm) return Promise.reject(new Error(`Unsupported digest algorithm: ${name}`));
    return ExpoCrypto.digest(expoAlgorithm, data);
  };
}
