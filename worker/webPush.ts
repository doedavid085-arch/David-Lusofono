/**
 * RFC 8291 (aes128gcm) + RFC 8292 (VAPID ES256) Web Push sender
 * Implemented purely with Web Crypto API for Cloudflare Workers Free tier
 * (zero paid services, zero Node dependencies).
 */

export interface PushSubscriptionRecord {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface WebPushPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
  sessionId?: string;
  requireInteraction?: boolean;
}

const ALLOWED_PUSH_HOST_SUFFIXES = [
  'fcm.googleapis.com',
  'push.services.mozilla.com',
  'web.push.apple.com',
  'push.apple.com',
  'notify.windows.com',
  'wns.windows.com',
];

const MAX_WEB_PUSH_PLAINTEXT_BYTES = 4079; // 4096 - 16 (GCM tag) - 1 (RFC 8188 delimiter)

export function isAllowedPushEndpoint(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_PUSH_HOST_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`),
    );
  } catch {
    return false;
  }
}

export function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(
    Math.ceil(input.length / 4) * 4,
    '=',
  );
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function hmacSha256(keyBytes: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(keyBytes),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, toArrayBuffer(data));
  return new Uint8Array(sig);
}

async function hkdfExtractAndExpand(
  salt: Uint8Array,
  ikm: Uint8Array,
  info: Uint8Array,
  length: number,
): Promise<Uint8Array> {
  const prk = await hmacSha256(salt, ikm);
  const t1 = await hmacSha256(prk, concatBytes(info, new Uint8Array([1])));
  return t1.slice(0, length);
}

function derToRawEcdsaSignature(sig: Uint8Array): Uint8Array {
  // Web Crypto ECDSA returns IEEE P1363 raw (r||s, 64 bytes for P-256) in modern runtimes.
  // Convert only if DER-encoded.
  if (sig.length === 64) return sig;
  if (sig[0] !== 0x30) return sig;

  let offset = 2;
  if (sig[1] & 0x80) {
    offset = 2 + (sig[1] & 0x7f);
  }
  const rLen = sig[offset + 1];
  const r = sig.slice(offset + 2, offset + 2 + rLen);
  const sStart = offset + 2 + rLen;
  const sLen = sig[sStart + 1];
  const s = sig.slice(sStart + 2, sStart + 2 + sLen);

  const out = new Uint8Array(64);
  out.set(r.slice(-32), 32 - Math.min(32, r.length));
  out.set(s.slice(-32), 64 - Math.min(32, s.length));
  return out;
}

async function createVapidJwt(
  audience: string,
  subject: string,
  vapidPublicKeyB64: string,
  vapidPrivateKeyB64: string,
): Promise<string> {
  const encoder = new TextEncoder();
  const headerB64 = bytesToBase64Url(encoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const exp = Math.floor(Date.now() / 1000) + 12 * 60 * 60;
  const payloadB64 = bytesToBase64Url(
    encoder.encode(JSON.stringify({ aud: audience, exp, sub: subject })),
  );
  const signingInput = `${headerB64}.${payloadB64}`;

  const pubBytes = base64UrlToBytes(vapidPublicKeyB64);
  if (pubBytes.length !== 65 || pubBytes[0] !== 0x04) {
    throw new Error('Clé publique VAPID invalide (65 octets non compressés attendus).');
  }
  const jwk: JsonWebKey = {
    kty: 'EC',
    crv: 'P-256',
    x: bytesToBase64Url(pubBytes.slice(1, 33)),
    y: bytesToBase64Url(pubBytes.slice(33, 65)),
    d: vapidPrivateKeyB64.trim(),
    ext: true,
  };

  const privateKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );

  const rawSig = new Uint8Array(
    await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      privateKey,
      toArrayBuffer(encoder.encode(signingInput)),
    ),
  );

  const normalizedSig = derToRawEcdsaSignature(rawSig);
  return `${signingInput}.${bytesToBase64Url(normalizedSig)}`;
}

async function encryptPayloadAes128Gcm(
  subscription: PushSubscriptionRecord,
  payloadJson: string,
): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const plaintext = encoder.encode(payloadJson);
  if (plaintext.byteLength > MAX_WEB_PUSH_PLAINTEXT_BYTES) {
    throw new Error(`Payload Web Push trop volumineux (${plaintext.byteLength} > ${MAX_WEB_PUSH_PLAINTEXT_BYTES} octets).`);
  }

  const uaPublicBytes = base64UrlToBytes(subscription.keys.p256dh);
  const authSecret = base64UrlToBytes(subscription.keys.auth);

  if (uaPublicBytes.length !== 65 || uaPublicBytes[0] !== 0x04) {
    throw new Error('Clé p256dh du navigateur invalide.');
  }
  if (authSecret.length < 16) {
    throw new Error('Secret auth du navigateur invalide.');
  }

  const uaPublicKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(uaPublicBytes),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );

  const serverKeys = (await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits'],
  )) as CryptoKeyPair;

  const serverPublicBytes = new Uint8Array(
    (await crypto.subtle.exportKey('raw', serverKeys.publicKey)) as ArrayBuffer,
  );

  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: uaPublicKey },
      serverKeys.privateKey,
      256,
    ),
  );

  // RFC 8291 Section 3.4 key derivation
  const keyInfo = concatBytes(
    encoder.encode('WebPush: info\0'),
    uaPublicBytes,
    serverPublicBytes,
  );
  const ikm = await hkdfExtractAndExpand(authSecret, sharedSecret, keyInfo, 32);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cekInfo = encoder.encode('Content-Encoding: aes128gcm\0');
  const nonceInfo = encoder.encode('Content-Encoding: nonce\0');

  const cekBytes = await hkdfExtractAndExpand(salt, ikm, cekInfo, 16);
  const nonce = await hkdfExtractAndExpand(salt, ikm, nonceInfo, 12);

  const cekKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(cekBytes),
    { name: 'AES-GCM' },
    false,
    ['encrypt'],
  );

  // RFC 8188 delimiter byte (0x02 for final record)
  const paddedPlaintext = concatBytes(plaintext, new Uint8Array([0x02]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(nonce) },
      cekKey,
      toArrayBuffer(paddedPlaintext),
    ),
  );

  // aes128gcm header: salt(16) || rs(4 BE) || idlen(1) || keyid(65)
  const recordSize = new Uint8Array(4);
  new DataView(recordSize.buffer).setUint32(0, 4096, false);
  const keyLen = new Uint8Array([serverPublicBytes.length]);

  return concatBytes(salt, recordSize, keyLen, serverPublicBytes, ciphertext);
}

export async function sendWebPush(params: {
  subscription: PushSubscriptionRecord;
  payload: WebPushPayload;
  vapidPublicKey: string;
  vapidPrivateKey: string;
  vapidSubject: string;
  ttlSeconds?: number;
}): Promise<{ ok: boolean; status: number; expired: boolean; error?: string }> {
  const { subscription, payload, vapidPublicKey, vapidPrivateKey, vapidSubject } = params;
  if (!isAllowedPushEndpoint(subscription.endpoint)) {
    return { ok: false, status: 400, expired: true, error: 'Endpoint push non autorisé.' };
  }

  try {
    const endpointOrigin = new URL(subscription.endpoint).origin;
    const jwt = await createVapidJwt(
      endpointOrigin,
      vapidSubject,
      vapidPublicKey,
      vapidPrivateKey,
    );
    const encrypted = await encryptPayloadAes128Gcm(subscription, JSON.stringify(payload));

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    let response: Response;
    try {
      response = await fetch(subscription.endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `vapid t=${jwt}, k=${vapidPublicKey.trim()}`,
          'Content-Encoding': 'aes128gcm',
          'Content-Type': 'application/octet-stream',
          TTL: String(params.ttlSeconds ?? 3600),
          Urgency: 'high',
        },
        body: toArrayBuffer(encrypted),
      });
    } finally {
      clearTimeout(timeout);
    }

    const expired = response.status === 404 || response.status === 410;
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      return {
        ok: false,
        status: response.status,
        expired,
        error: text.slice(0, 180) || `HTTP ${response.status}`,
      };
    }

    return { ok: true, status: response.status, expired: false };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      expired: false,
      error: err instanceof Error ? err.message.slice(0, 180) : 'Erreur réseau push',
    };
  }
}
