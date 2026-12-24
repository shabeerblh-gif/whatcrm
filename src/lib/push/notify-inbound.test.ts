import { beforeEach, describe, expect, it, vi } from 'vitest'

const sendWebPush = vi.fn()
vi.mock('./web-push', () => ({
  sendWebPush: (...args: unknown[]) => sendWebPush(...args),
  vapidFromEnv: () => null,
}))

import { sendPushToSubscriptions } from './notify-inbound'

const vapid = { publicKey: 'pub', privateKey: 'priv', subject: 'mailto:a@b.c' }
const payload = { title: 'Mark', body: 'hi', tag: 'c1', url: '/inbox?c=c1' }

function fakeDb(rows: Array<{ id: string; endpoint: string; p256dh: string; auth: string }>) {
  const deleted: string[][] = []
  const filters: Array<[string, string]> = []
  const select = {
    eq(col: string, val: string) {
      filters.push([col, val])
      return select
    },
    then(resolve: (v: unknown) => void) {
      resolve({ data: rows, error: null })
    },
  }
  const db = {
    from: () => ({
      select: () => select,
      delete: () => ({
        in: async (_col: string, ids: string[]) => {
          deleted.push(ids)
          return { error: null }
        },
      }),
    }),
  }
  return { db, deleted, filters }
}

describe('sendPushToSubscriptions', () => {
  beforeEach(() => sendWebPush.mockReset())

  it('does nothing when VAPID keys are not configured', async () => {
    const { db } = fakeDb([{ id: '1', endpoint: 'e', p256dh: 'p', auth: 'a' }])
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const r = await sendPushToSubscriptions(db as any, { accountId: 'acc' }, payload, null)
    expect(r).toEqual({ sent: 0, failed: 0, removed: 0 })
    expect(sendWebPush).not.toHaveBeenCalled()
  })

  it('sends to every device and removes expired subscriptions', async () => {
    const { db, deleted, filters } = fakeDb([
      { id: '1', endpoint: 'e1', p256dh: 'p', auth: 'a' },
      { id: '2', endpoint: 'e2', p256dh: 'p', auth: 'a' },
      { id: '3', endpoint: 'e3', p256dh: 'p', auth: 'a' },
    ])
    sendWebPush
      .mockResolvedValueOnce({ ok: true, status: 201, expired: false })
      .mockResolvedValueOnce({ ok: false, status: 410, expired: true })
      .mockRejectedValueOnce(new Error('timeout'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const r = await sendPushToSubscriptions(db as any, { accountId: 'acc', userId: 'u1' }, payload, vapid)
    expect(r).toEqual({ sent: 1, failed: 2, removed: 1 })
    expect(deleted).toEqual([['2']])
    expect(filters).toEqual([['account_id', 'acc'], ['user_id', 'u1']])
    expect(sendWebPush).toHaveBeenCalledWith(expect.objectContaining({ endpoint: 'e1' }), payload, vapid)
  })
})
