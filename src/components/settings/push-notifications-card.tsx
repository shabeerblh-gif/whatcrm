'use client';

import { useEffect, useState } from 'react';
import { BellRing, CircleAlert, Loader2, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import {
  currentPushSubscription,
  disablePush,
  enablePush,
  isIosOutsideHomeScreen,
  isPushSupported,
  sendTestPush,
  vapidPublicKey,
} from '@/lib/push/client';

type Support = 'checking' | 'ok' | 'ios-browser' | 'unsupported' | 'unconfigured';

/**
 * "Push notifications" card — per-device Web Push opt-in. Unlike the
 * browser-notifications card above it, alerts arrive with the CRM
 * closed and on iPhone home-screen apps.
 */
export function PushNotificationsCard({ className }: { className?: string }) {
  const t = useTranslations('Settings.pushNotifications');
  const [support, setSupport] = useState<Support>('checking');
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      let next: Support;
      if (isIosOutsideHomeScreen()) next = 'ios-browser';
      else if (!isPushSupported()) next = 'unsupported';
      else if (!vapidPublicKey()) next = 'unconfigured';
      else next = 'ok';
      const sub = next === 'ok' ? await currentPushSubscription().catch(() => null) : null;
      if (cancelled) return;
      setSupport(next);
      setSubscribed(Boolean(sub) && Notification.permission === 'granted');
    };
    void check();
    return () => {
      cancelled = true;
    };
  }, []);

  const onToggle = async (next: boolean) => {
    setBusy(true);
    try {
      if (!next) {
        await disablePush();
        setSubscribed(false);
        return;
      }
      const result = await enablePush();
      if (result === 'ok') {
        setSubscribed(true);
        toast.success(t('enabledToast'));
      } else if (result === 'denied') {
        toast.error(t('deniedToast'), { description: t('deniedHint') });
      } else {
        toast.error(t('unconfigured'));
      }
    } catch (err) {
      toast.error(t('failedToast'), {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  const onTest = async () => {
    setBusy(true);
    try {
      const { sent } = await sendTestPush();
      if (sent > 0) toast.success(t('testSent'));
      else toast.error(t('testNone'));
    } catch (err) {
      toast.error(t('failedToast'), {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  const hint =
    support === 'ios-browser'
      ? t('iosHint')
      : support === 'unsupported'
        ? t('unsupported')
        : support === 'unconfigured'
          ? t('unconfigured')
          : null;

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-foreground">
          <Smartphone className="size-4 text-muted-foreground" />
          {t('title')}
        </CardTitle>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {support === 'checking' ? (
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        ) : hint ? (
          <p className="flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
            <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
            <span>{hint}</span>
          </p>
        ) : (
          <>
            <div className="flex items-center justify-between gap-4 rounded-md border border-border p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">{t('toggleLabel')}</p>
                <p className="text-xs text-muted-foreground">{t('toggleDesc')}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {busy && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
                <Switch
                  checked={subscribed}
                  onCheckedChange={(next) => void onToggle(next)}
                  disabled={busy}
                  aria-label={t('toggleLabel')}
                />
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void onTest()}
              disabled={!subscribed || busy}
            >
              <BellRing className="size-4" />
              {t('sendTest')}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
