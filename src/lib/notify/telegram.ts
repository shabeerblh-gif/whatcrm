import type { ContentType } from '@/types'
import {
  buildNotificationContent,
  conversationHref,
  pickContactDisplayName,
} from '@/lib/notifications/browser-notify'

/**
 * Telegram alerts for new inbound customer messages.
 *
 * Free and instant on any phone: create a bot with @BotFather, then set
 *   TELEGRAM_BOT_TOKEN = the token BotFather gives you
 *   TELEGRAM_CHAT_ID   = your chat id (comma-separate several people
 *                        or use a group id to alert a whole team)
 * Nothing is sent when either is missing.
 */

export interface TelegramConfig {
  token: string
  chatIds: string[]
}

export function telegramFromEnv(): TelegramConfig | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim()
  const chatIds = (process.env.TELEGRAM_CHAT_ID ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (!token || chatIds.length === 0) return null
  return { token, chatIds }
}

/** Public base URL of the CRM, for the "Open in CRM" button. */
export function siteBaseUrl(): string | null {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  if (explicit) return explicit.replace(/\/+$/, '')
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
  return vercel ? `https://${vercel}` : null
}

export interface InboundAlertInput {
  conversationId: string
  messageId: string
  contentType: ContentType
  contentText: string | null
  contact: { name?: string | null; wa_username?: string | null; phone?: string | null } | null
}

/** Telegram message text + optional "Open in CRM" link for one inbound message. */
export function buildTelegramAlert(
  input: InboundAlertInput,
  baseUrl: string | null,
): { text: string; url: string | null } {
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
  const phone = input.contact?.phone?.trim()
  const from = phone && !title.includes(phone) ? `${title} (${phone.startsWith('+') ? phone : `+${phone}`})` : title
  const text = `💬 New WhatsApp message\nFrom: ${from}\n\n${body || 'New message'}`.slice(0, 4000)
  const url = baseUrl ? `${baseUrl}${conversationHref(input.conversationId)}` : null
  return { text, url }
}

/** Send `text` to every configured chat. Never throws. */
export async function sendTelegram(
  text: string,
  url: string | null,
  config: TelegramConfig | null = telegramFromEnv(),
): Promise<{ sent: number; failed: number }> {
  const result = { sent: 0, failed: 0 }
  if (!config) return result
  const outcomes = await Promise.allSettled(
    config.chatIds.map(async (chatId) => {
      const res = await fetch(`https://api.telegram.org/bot${config.token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          disable_web_page_preview: true,
          ...(url && url.startsWith('https://')
            ? { reply_markup: { inline_keyboard: [[{ text: 'Open in CRM', url }]] } }
            : {}),
        }),
        signal: AbortSignal.timeout(8000),
      })
      if (!res.ok) throw new Error(`Telegram ${res.status}: ${(await res.text()).slice(0, 200)}`)
    }),
  )
  for (const o of outcomes) {
    if (o.status === 'fulfilled') result.sent++
    else {
      result.failed++
      console.error('[telegram] alert failed:', o.reason instanceof Error ? o.reason.message : o.reason)
    }
  }
  return result
}

export async function notifyInboundMessageTelegram(input: InboundAlertInput): Promise<void> {
  const config = telegramFromEnv()
  if (!config) return
  try {
    const { text, url } = buildTelegramAlert(input, siteBaseUrl())
    await sendTelegram(text, url, config)
  } catch (err) {
    console.error('[telegram] unexpected error:', err)
  }
}
