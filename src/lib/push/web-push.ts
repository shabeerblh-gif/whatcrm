import {
  createCipheriv,
  createECDH,
  createHmac,
  createPrivateKey,
  randomBytes,
  sign,
} from 'node:crypto'

/**
 * Minimal Web Push sender (RFC 8030) with VAPID (RFC 8292) and
 * aes128gcm payload encryption (RFC 8291 / RFC 8188), built on
 * node:crypto so it needs no extra dependency.
 *
 * Used to deliver "new customer message" alerts to devices that have
 * subscribed from Settings — including iPhone home-screen web apps
 * (iOS 16.4+), which can't receive the in-tab Notification alerts.
 */

export interface PushSubscriptionKeys {
  endpoint: string
  /** Browser public key, base64url, 65-byte uncompressed P-256 point. */
  p256dh: string
  /** Browser auth secret, base64url, 16 bytes. */
  auth: string
}

export interface VapidKeys {
  /** base64url, 65-byte uncompressed P-256 point. */
  publicKey: string
  /** base64url, 32-byte P-256 private scalar. */
  privateKey: string
  /** mailto: or https: contact for the push service operator. */
  subject: string
}

export interface PushResult {
  ok: boolean
  status: number
  /** 404/410: the subscription is gone and should be deleted. */
  expired: boolean
}

export function b64urlDecode(value: string): Buffer {
  return Buffer.from(value.replace(/-/g, '+').replace(/_/g, '/'), 'base64')
}

export function b64urlEncode(value: Buffer): string {
  return value.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function hmac(key: Buffer, data: Buffer): Buffer {
  return createHmac('sha256', key).update(data).digest()
}

/** VAPID keys from env, or null when push isn't configured. */
export function vapidFromEnv(): VapidKeys | null {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim()
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim()
  if (!publicKey || !privateKey) return null
  return {
    publicKey,
    privateKey,
    subject: process.env.VAPID_SUBJECT?.trim() || 'mailto:admin@example.com',
  }
}

/** Signed VAPID JWT for the push service that owns `endpoint`. */
export function buildVapidJwt(endpoint: string, vapid: VapidKeys, nowSec = Math.floor(Date.now() / 1000)): string {
  const pub = b64urlDecode(vapid.publicKey)
  if (pub.length !== 65 || pub[0] !== 0x04) throw new Error('Invalid VAPID public key')
  const key = createPrivateKey({
    key: {
      kty: 'EC',
      crv: 'P-256',
      // JWK needs exactly 32 bytes; some generators drop a leading zero.
      d: b64urlEncode(Buffer.concat([Buffer.alloc(32), b64urlDecode(vapid.privateKey)]).subarray(-32)),
      x: b64urlEncode(pub.subarray(1, 33)),
      y: b64urlEncode(pub.subarray(33, 65)),
    },
    format: 'jwk',
  })
  const header = b64urlEncode(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const claims = b64urlEncode(
    Buffer.from(
      JSON.stringify({
        aud: new URL(endpoint).origin,
        exp: nowSec + 12 * 60 * 60,
        sub: vapid.subject,
      }),
    ),
  )
  const unsigned = `${header}.${claims}`
  const signature = sign('sha256', Buffer.from(unsigned), { key, dsaEncoding: 'ieee-p1363' })
  return `${unsigned}.${b64urlEncode(signature)}`
}

/**
 * Encrypt `payload` for one subscription (RFC 8291, single aes128gcm
 * record). `salt` / `ephemeral` are injectable for tests only.
 */
export function encryptPayload(
  payload: Buffer,
  sub: Pick<PushSubscriptionKeys, 'p256dh' | 'auth'>,
  testing?: { salt?: Buffer; ephemeralPrivateKey?: Buffer },
): Buffer {
  const uaPublic = b64urlDecode(sub.p256dh)
  const authSecret = b64urlDecode(sub.auth)
  if (uaPublic.length !== 65) throw new Error('Invalid subscription p256dh key')
  if (authSecret.length < 16) throw new Error('Invalid subscription auth secret')

  const ecdh = createECDH('prime256v1')
  if (testing?.ephemeralPrivateKey) ecdh.setPrivateKey(testing.ephemeralPrivateKey)
  else ecdh.generateKeys()
  const asPublic = ecdh.getPublicKey()
  const shared = ecdh.computeSecret(uaPublic)

  const prkKey = hmac(authSecret, shared)
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic, Buffer.from([1])])
  const ikm = hmac(prkKey, keyInfo)

  const salt = testing?.salt ?? randomBytes(16)
  const prk = hmac(salt, ikm)
  const cek = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01', 'binary')).subarray(0, 16)
  const nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0\x01', 'binary')).subarray(0, 12)

  const cipher = createCipheriv('aes-128-gcm', cek, nonce)
  // 0x02 = padding delimiter for the last (and only) record.
  const body = Buffer.concat([cipher.update(Buffer.concat([payload, Buffer.from([2])])), cipher.final(), cipher.getAuthTag()])

  const rs = Buffer.alloc(4)
  rs.writeUInt32BE(4096)
  return Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic, body])
}

/** Hosts we will POST to. Stops a stored subscription being used for SSRF. */
const PUSH_HOST_SUFFIXES = [
  '.push.apple.com',
  'fcm.googleapis.com',
  'android.googleapis.com',
  '.push.services.mozilla.com',
  '.notify.windows.com',
]

export function isAllowedPushEndpoint(endpoint: string): boolean {
  let url: URL
  try {
    url = new URL(endpoint)
  } catch {
    return false
  }
  if (url.protocol !== 'https:') return false
  const host = url.hostname.toLowerCase()
  return PUSH_HOST_SUFFIXES.some((s) => (s.startsWith('.') ? host.endsWith(s) : host === s))
}

export async function sendWebPush(
  sub: PushSubscriptionKeys,
  payload: unknown,
  vapid: VapidKeys,
  opts: { ttlSeconds?: number; timeoutMs?: number } = {},
): Promise<PushResult> {
  if (!isAllowedPushEndpoint(sub.endpoint)) return { ok: false, status: 0, expired: true }
  const body = encryptPayload(Buffer.from(JSON.stringify(payload)), sub)
  const jwt = buildVapidJwt(sub.endpoint, vapid)
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${jwt}, k=${vapid.publicKey}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(opts.ttlSeconds ?? 24 * 60 * 60),
      Urgency: 'high',
    },
    body: new Uint8Array(body),
    signal: AbortSignal.timeout(opts.timeoutMs ?? 8000),
  })
  return { ok: res.ok, status: res.status, expired: res.status === 404 || res.status === 410 }
}
