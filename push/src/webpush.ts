/**
 * Web Push with WebCrypto only (runs on Cloudflare Workers and Node):
 * payload encryption (RFC 8291, aes128gcm) and VAPID (RFC 8292).
 */

const te = new TextEncoder()

export function b64uEncode(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function b64uDecode(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4))
  const out = new Uint8Array(b.length)
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i)
  return out
}

export function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let o = 0
  for (const p of parts) {
    out.set(p, o)
    o += p.length
  }
  return out
}

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8))
}

export interface PushKeys {
  /** the subscription's p256dh key (uncompressed P-256 point, base64url) */
  p256dh: string
  /** the subscription's auth secret (16 bytes, base64url) */
  auth: string
}

/**
 * Encrypt `payload` for one subscription. `sender` and `salt` are only passed by tests;
 * normally a fresh key pair and salt are made for every message.
 */
export async function encryptPayload(
  payload: Uint8Array,
  keys: PushKeys,
  sender?: { privateJwk: JsonWebKey; publicRaw: Uint8Array },
  salt: Uint8Array = crypto.getRandomValues(new Uint8Array(16)),
): Promise<Uint8Array> {
  const uaPublic = b64uDecode(keys.p256dh)
  const authSecret = b64uDecode(keys.auth)
  let asPrivate: CryptoKey
  let asPublic: Uint8Array
  if (sender) {
    asPrivate = await crypto.subtle.importKey('jwk', sender.privateJwk, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits'])
    asPublic = sender.publicRaw
  } else {
    const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair
    asPrivate = pair.privateKey
    asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))
  }
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asPrivate, 256))

  const keyInfo = concat(te.encode('WebPush: info\0'), uaPublic, asPublic)
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32)
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12)

  // one record: payload + 0x02 delimiter (last record), no padding
  const record = concat(payload, new Uint8Array([2]))
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, record))

  const rs = 4096
  const header = concat(salt, new Uint8Array([(rs >>> 24) & 255, (rs >>> 16) & 255, (rs >>> 8) & 255, rs & 255, asPublic.length]), asPublic)
  return concat(header, ciphertext)
}

/** VAPID `Authorization` header value for a push service origin. */
export async function vapidAuth(endpoint: string, vapid: { privateJwk: JsonWebKey; publicKey: string; subject: string }, now = Date.now()): Promise<string> {
  const header = b64uEncode(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const claims = b64uEncode(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: vapid.subject })))
  const key = await crypto.subtle.importKey('jwk', vapid.privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(`${header}.${claims}`)))
  return `vapid t=${header}.${claims}.${b64uEncode(sig)}, k=${vapid.publicKey}`
}

export interface Subscription extends PushKeys {
  endpoint: string
}

/** Send one push. Returns the push service's answer (201 = accepted; 404/410 = subscription gone). */
export async function sendPush(sub: Subscription, payload: object, vapid: { privateJwk: JsonWebKey; publicKey: string; subject: string }, ttl = 86_400): Promise<{ status: number; reason: string }> {
  const body = await encryptPayload(te.encode(JSON.stringify(payload)), sub)
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidAuth(sub.endpoint, vapid),
      TTL: String(ttl),
      Urgency: 'normal',
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
    },
    body,
  })
  return { status: res.status, reason: res.ok ? '' : (await res.text()).slice(0, 200) }
}
