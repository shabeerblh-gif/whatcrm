import { NextResponse } from 'next/server'
import { getCurrentAccount, toErrorResponse } from '@/lib/auth/account'
import { supabaseAdmin } from '@/lib/automations/admin-client'
import { sendPushToSubscriptions } from '@/lib/push/notify-inbound'
import { vapidFromEnv } from '@/lib/push/web-push'

// Sends a test push to every device of the signed-in user.
export async function POST() {
  let ctx
  try {
    ctx = await getCurrentAccount()
  } catch (err) {
    return toErrorResponse(err)
  }
  if (!vapidFromEnv()) {
    return NextResponse.json(
      { error: 'Push is not configured: set NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY in Vercel.' },
      { status: 503 },
    )
  }
  const result = await sendPushToSubscriptions(
    supabaseAdmin(),
    { accountId: ctx.accountId, userId: ctx.userId },
    {
      title: 'Test notification',
      body: 'Push notifications are working. New customer messages will show up like this.',
      tag: 'wacrm-push-test',
      url: '/inbox',
    },
  )
  return NextResponse.json(result)
}
