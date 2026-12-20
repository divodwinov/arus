import { describe, expect, it } from 'vitest'
import { b64uDecode, b64uEncode, encryptPayload, vapidAuth } from './webpush'

// RFC 8291, Appendix A
const V = {
  plaintext: 'When I grow up, I want to be a watermelon',
  asPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  asPublic: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  uaPublic: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  body: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
}

const jwkFor = (raw: string, d?: string): JsonWebKey => {
  const p = b64uDecode(raw)
  return { kty: 'EC', crv: 'P-256', x: b64uEncode(p.slice(1, 33)), y: b64uEncode(p.slice(33, 65)), ...(d ? { d } : {}), ext: true }
}

describe('web push', () => {
  it('encrypts exactly like the RFC 8291 example', async () => {
    const out = await encryptPayload(
      new TextEncoder().encode(V.plaintext),
      { p256dh: V.uaPublic, auth: V.auth },
      { privateJwk: jwkFor(V.asPublic, V.asPrivate), publicRaw: b64uDecode(V.asPublic) },
      b64uDecode(V.salt),
    )
    expect(b64uEncode(out)).toBe(V.body)
  })

  it('signs a VAPID token the public key verifies', async () => {
    const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair
    const publicKey = b64uEncode(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)))
    const privateJwk = await crypto.subtle.exportKey('jwk', pair.privateKey)
    const h = await vapidAuth('https://web.push.apple.com/abc', { privateJwk, publicKey, subject: 'https://arus-keuangan.pages.dev' }, 0)
    const [, t, k] = /^vapid t=([^,]+), k=(.+)$/.exec(h)!
    expect(k).toBe(publicKey)
    const [hd, cl, sig] = t.split('.')
    expect(JSON.parse(new TextDecoder().decode(b64uDecode(cl)))).toEqual({ aud: 'https://web.push.apple.com', exp: 43200, sub: 'https://arus-keuangan.pages.dev' })
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, b64uDecode(sig), new TextEncoder().encode(`${hd}.${cl}`))
    expect(ok).toBe(true)
  })
})
