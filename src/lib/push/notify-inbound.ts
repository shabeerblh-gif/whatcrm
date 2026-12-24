import type { SupabaseClient } from '@supabase/supabase-js'
import type { ContentType } from '@/types'
import {
  buildNotificationContent,
  conversationHref,
  pickContactDisplayName,
} from '@/lib/notifications/browser-notify'
import { sendWebPush, vapidFromEnv, type VapidKeys } from './web-push'

/** What the service worker (public/sw.js) reads from a push. */
export interface PushPayload {
  title: string
  body: string
  /** Notification tag: a second alert for the same thread replaces the first. */
  tag: string
  /** Path opened when the notification is tapped. */
  url: string
}

interface SubscriptionRow {
  id: string
  endpoint: string
  p256dh: string
  auth: string
}

/**
 * Send `payload` to every push subscription matching `filter`, and
 * delete the ones the push service reports as gone (404/410). Never
 * throws: a push failure must not break webhook processing.
 */
export async function sendPushToSubscriptions(
  db: SupabaseClient,
  filter: { accountId: string; userId?: string },
  payload: PushPayload,
  vapid: VapidKeys | null = vapidFromEnv(),
): Promise<{ sent: number; failed: number; removed: number }> {
  const result = { sent: 0, failed: 0, removed: 0 }
  if (!vapid) return result
  try {
    let query = db
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('account_id', filter.accountId)
    if (filter.userId) query = query.eq('user_id', filter.userId)
    const { data, error } = await query
    if (error || !data?.length) return result

    const rows = data as SubscriptionRow[]
    const outcomes = await Promise.allSettled(rows.map((row) => sendWebPush(row, payload, vapid)))
    const expiredIds: string[] = []
    outcomes.forEach((o, i) => {
      if (o.status === 'fulfilled' && o.value.ok) result.sent++
      else {
        result.failed++
        if (o.status === 'fulfilled' && o.value.expired) expiredIds.push(rows[i].id)
        else console.error('[push] send failed:', o.status === 'fulfilled' ? o.value.status : o.reason)
      }
    })
    if (expiredIds.length) {
      await db.from('push_subscriptions').delete().in('id', expiredIds)
      result.removed = expiredIds.length
    }
  } catch (err) {
    console.error('[push] unexpected error:', err)
  }
  return result
}

/** Push alert for one new inbound customer message. */
export async function notifyInboundMessagePush(
  db: SupabaseClient,
  input: {
    accountId: string
    conversationId: string
    messageId: string
    contentType: ContentType
    contentText: string | null
    contact: { name?: string | null; wa_username?: string | null; phone?: string | null } | null
  },
): Promise<void> {
  const { title, body } = buildNotificationContent(
    {
      id: input.messageId,
      conversation_id: input.conversationId,
      sender_type: 'customer',
      content_type: input.contentType,
      content_text: input.contentText,
    },
    pickContactDisplayName(input.contact),
  )
  await sendPushToSubscriptions(
    db,
    { accountId: input.accountId },
    { title, body: body || 'New message', tag: input.conversationId, url: conversationHref(input.conversationId) },
  )
}
