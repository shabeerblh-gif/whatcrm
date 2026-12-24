import { createECDH, createPublicKey, verify } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  b64urlDecode,
  b64urlEncode,
  buildVapidJwt,
  encryptPayload,
  isAllowedPushEndpoint,
} from './web-push'

describe('encryptPayload', () => {
  it('matches the RFC 8291 section 5 test vector', () => {
    const out = encryptPayload(
      Buffer.from('When I grow up, I want to be a watermelon'),
      {
        p256dh:
          'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
        auth: 'BTBZMqHH6r4Tts7J_aSIgg',
      },
      {
        salt: b64urlDecode('DGv6ra1nlYgDCS1FRnbzlw'),
        ephemeralPrivateKey: b64urlDecode('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'),
      },
    )
    expect(b64urlEncode(out)).toBe(
      'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
    )
  })

  it('rejects malformed subscription keys', () => {
    expect(() => encryptPayload(Buffer.from('x'), { p256dh: 'AAAA', auth: 'BTBZMqHH6r4Tts7J_aSIgg' })).toThrow()
  })
})

describe('buildVapidJwt', () => {
  it('signs an ES256 token for the endpoint origin', () => {
    const ecdh = createECDH('prime256v1')
    ecdh.generateKeys()
    const pub = ecdh.getPublicKey()
    const jwt = buildVapidJwt(
      'https://web.push.apple.com/QabcDEF',
      { publicKey: b64urlEncode(pub), privateKey: b64urlEncode(ecdh.getPrivateKey()), subject: 'mailto:ops@example.com' },
      1_000,
    )
    const [h, c, s] = jwt.split('.')
    expect(JSON.parse(b64urlDecode(h).toString())).toEqual({ typ: 'JWT', alg: 'ES256' })
    expect(JSON.parse(b64urlDecode(c).toString())).toEqual({
      aud: 'https://web.push.apple.com',
      exp: 1_000 + 12 * 60 * 60,
      sub: 'mailto:ops@example.com',
    })
    const key = createPublicKey({
      key: { kty: 'EC', crv: 'P-256', x: b64urlEncode(pub.subarray(1, 33)), y: b64urlEncode(pub.subarray(33)) },
      format: 'jwk',
    })
    expect(verify('sha256', Buffer.from(`${h}.${c}`), { key, dsaEncoding: 'ieee-p1363' }, b64urlDecode(s))).toBe(true)
  })
})

describe('isAllowedPushEndpoint', () => {
  it('allows known push services over https only', () => {
    expect(isAllowedPushEndpoint('https://web.push.apple.com/abc')).toBe(true)
    expect(isAllowedPushEndpoint('https://fcm.googleapis.com/fcm/send/abc')).toBe(true)
    expect(isAllowedPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/abc')).toBe(true)
    expect(isAllowedPushEndpoint('http://web.push.apple.com/abc')).toBe(false)
    expect(isAllowedPushEndpoint('https://push.apple.com.evil.example/abc')).toBe(false)
    expect(isAllowedPushEndpoint('https://169.254.169.254/latest')).toBe(false)
    expect(isAllowedPushEndpoint('not a url')).toBe(false)
  })
})
