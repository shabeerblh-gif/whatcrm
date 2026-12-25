import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildTelegramAlert, sendTelegram, telegramFromEnv } from './telegram'

const base = {
  conversationId: 'c-1',
  messageId: 'm-1',
  contentType: 'text' as const,
  contentText: 'Hi, table for 4 tonight?',
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('telegramFromEnv', () => {
  it('is off unless both token and chat id are set', () => {
    vi.stubEnv('TELEGRAM_BOT_TOKEN', '')
    vi.stubEnv('TELEGRAM_CHAT_ID', '123')
    expect(telegramFromEnv()).toBeNull()
    vi.stubEnv('TELEGRAM_BOT_TOKEN', 'tok')
    vi.stubEnv('TELEGRAM_CHAT_ID', ' 123 , -100456 ,')
    expect(telegramFromEnv()).toEqual({ token: 'tok', chatIds: ['123', '-100456'] })
  })
})

describe('buildTelegramAlert', () => {
  it('names the contact with their number and links to the conversation', () => {
    const out = buildTelegramAlert(
      { ...base, contact: { name: 'Mark', phone: '971521046611' } },
      'https://crm.example.com',
    )
    expect(out.text).toContain('From: Mark (+971521046611)')
    expect(out.text).toContain('Hi, table for 4 tonight?')
    expect(out.url).toBe('https://crm.example.com/inbox?c=c-1')
  })

  it('does not repeat the number when the name is the number', () => {
    const out = buildTelegramAlert({ ...base, contact: { phone: '+971521046611' } }, null)
    expect(out.text.match(/971521046611/g)).toHaveLength(1)
    expect(out.url).toBeNull()
  })
})

describe('sendTelegram', () => {
  it('sends to every chat with an Open in CRM button and counts failures', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('{}', { status: 200 }))
      .mockResolvedValueOnce(new Response('bad chat', { status: 400 }))
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const r = await sendTelegram('hello', 'https://crm.example.com/inbox?c=1', { token: 'T', chatIds: ['1', '2'] })
    expect(r).toEqual({ sent: 1, failed: 1 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.telegram.org/botT/sendMessage')
    const body = JSON.parse(init.body)
    expect(body.chat_id).toBe('1')
    expect(body.reply_markup.inline_keyboard[0][0]).toEqual({ text: 'Open in CRM', url: 'https://crm.example.com/inbox?c=1' })
  })

  it('does nothing without config', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    expect(await sendTelegram('x', null, null)).toEqual({ sent: 0, failed: 0 })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
