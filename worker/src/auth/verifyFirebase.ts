interface GoogleJwk {
  kid: string;
  kty: string;
  alg?: string;
  use?: string;
  n: string;
  e: string;
}

interface JwtHeader {
  alg: string;
  kid?: string;
  typ?: string;
}

interface FirebaseJwtPayload {
  iss: string;
  aud: string;
  auth_time: number;
  user_id?: string;
  sub: string;
  iat: number;
  exp: number;
  email?: string;
  name?: string;
}

const JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let cachedKeys: { keys: GoogleJwk[]; expiresAt: number } | null = null;

function base64UrlToUint8Array(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + padding);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeJwtPart<T>(part: string): T {
  const bytes = base64UrlToUint8Array(part);
  const json = new TextDecoder().decode(bytes);
  return JSON.parse(json) as T;
}

async function getGooglePublicKeys(): Promise<GoogleJwk[]> {
  const now = Date.now();
  if (cachedKeys && cachedKeys.expiresAt > now) {
    return cachedKeys.keys;
  }

  const res = await fetch(JWK_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch Google JWKs (${res.status})`);
  }

  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

  const data = (await res.json()) as { keys?: GoogleJwk[] };
  if (!data.keys || !Array.isArray(data.keys)) {
    throw new Error('Invalid JWK response from Google');
  }

  cachedKeys = {
    keys: data.keys,
    expiresAt: now + maxAgeSeconds * 1000,
  };
  return cachedKeys.keys;
}

/**
 * Verifies a Firebase ID token against Google's RS256 public JWKs using Web Crypto.
 */
export async function verifyFirebaseToken(
  authHeader: string | null,
  projectId: string
): Promise<{ uid: string; email?: string; name?: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Missing or invalid Authorization header');
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed JWT token');
  }

  const [headerPart, payloadPart, signaturePart] = parts;
  const header = decodeJwtPart<JwtHeader>(headerPart);
  const payload = decodeJwtPart<FirebaseJwtPayload>(payloadPart);

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported JWT algorithm or missing key ID');
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (payload.exp <= nowSeconds) {
    throw new Error('Firebase token expired');
  }
  if (payload.iat > nowSeconds + 300) {
    throw new Error('Firebase token issued in the future');
  }
  if (payload.aud !== projectId) {
    throw new Error('Firebase token audience mismatch');
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Firebase token issuer mismatch');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Firebase token missing subject');
  }

  const keys = await getGooglePublicKeys();
  const jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    cachedKeys = null;
    const refreshed = await getGooglePublicKeys();
    const retryJwk = refreshed.find((k) => k.kid === header.kid);
    if (!retryJwk) {
      throw new Error('Matching Google public key not found');
    }
    return verifySignatureAndReturn(retryJwk, headerPart, payloadPart, signaturePart, payload);
  }

  return verifySignatureAndReturn(jwk, headerPart, payloadPart, signaturePart, payload);
}

async function verifySignatureAndReturn(
  jwk: GoogleJwk,
  headerPart: string,
  payloadPart: string,
  signaturePart: string,
  payload: FirebaseJwtPayload
): Promise<{ uid: string; email?: string; name?: string }> {
  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    {
      kty: jwk.kty,
      n: jwk.n,
      e: jwk.e,
      alg: 'RS256',
      ext: true,
    },
    {
      name: 'RSASSA-PKCS1-v1_5',
      hash: 'SHA-256',
    },
    false,
    ['verify']
  );

  const signingInput = new TextEncoder().encode(`${headerPart}.${payloadPart}`);
  const signature = base64UrlToUint8Array(signaturePart);

  const isValid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    signature,
    signingInput
  );

  if (!isValid) {
    throw new Error('Invalid Firebase token signature');
  }

  return {
    uid: payload.sub,
    email: payload.email,
    name: payload.name,
  };
}
