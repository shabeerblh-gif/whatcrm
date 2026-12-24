import { NextResponse } from 'next/server'
import { getCurrentAccount, toErrorResponse } from '@/lib/auth/account'
import { supabaseAdmin } from '@/lib/automations/admin-client'
import { isAllowedPushEndpoint } from '@/lib/push/web-push'

// Web Push device registration for the signed-in user. POST saves (or
// re-points) this device's subscription; DELETE removes it. Writes use
// the service role after the auth check — the table's RLS only grants
// SELECT on your own rows.

function readSubscription(body: unknown): { endpoint: string; p256dh: string; auth: string } | null {
  const b = body as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null
  const endpoint = typeof b?.endpoint === 'string' ? b.endpoint : ''
  const p256dh = typeof b?.keys?.p256dh === 'string' ? b.keys.p256dh : ''
  const auth = typeof b?.keys?.auth === 'string' ? b.keys.auth : ''
  if (!endpoint || !p256dh || !auth) return null
  if (endpoint.length > 2048 || p256dh.length > 256 || auth.length > 64) return null
  if (!isAllowedPushEndpoint(endpoint)) return null
  return { endpoint, p256dh, auth }
}

export async function POST(request: Request) {
  let ctx
  try {
    ctx = await getCurrentAccount()
  } catch (err) {
    return toErrorResponse(err)
  }
  const sub = readSubscription(await request.json().catch(() => null))
  if (!sub) return NextResponse.json({ error: 'Invalid push subscription' }, { status: 400 })

  const { error } = await supabaseAdmin()
    .from('push_subscriptions')
    .upsert(
      {
        ...sub,
        account_id: ctx.accountId,
        user_id: ctx.userId,
        user_agent: request.headers.get('user-agent')?.slice(0, 300) ?? null,
      },
      { onConflict: 'endpoint' },
    )
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request) {
  let ctx
  try {
    ctx = await getCurrentAccount()
  } catch (err) {
    return toErrorResponse(err)
  }
  const body = (await request.json().catch(() => null)) as { endpoint?: unknown } | null
  const endpoint = typeof body?.endpoint === 'string' ? body.endpoint : ''
  if (!endpoint) return NextResponse.json({ error: 'endpoint is required' }, { status: 400 })

  const { error } = await supabaseAdmin()
    .from('push_subscriptions')
    .delete()
    .eq('endpoint', endpoint)
    .eq('user_id', ctx.userId)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
