import webpush from "web-push";
import { ENV } from "./_core/env";

export type PushSubscriptionInput = { endpoint: string; p256dh: string | null; auth: string | null };

export function getPushStatus() {
  const configured = Boolean(ENV.vapidPublicKey && ENV.vapidPrivateKey && ENV.vapidSubject);
  return { configured, publicKey: ENV.vapidPublicKey || null };
}

export async function sendOperationalPush(input: { subscription: PushSubscriptionInput; title: string; content: string; categoryCode: string }) {
  if (!input.subscription.endpoint || !input.subscription.p256dh || !input.subscription.auth) return { status: "skipped" as const, reason: "subscription-incomplete" };
  const push = getPushStatus();
  if (!push.configured) return { status: "skipped" as const, reason: "vapid-not-configured" };
  try {
    webpush.setVapidDetails(ENV.vapidSubject, ENV.vapidPublicKey, ENV.vapidPrivateKey);
    await webpush.sendNotification({ endpoint: input.subscription.endpoint, keys: { p256dh: input.subscription.p256dh, auth: input.subscription.auth } }, JSON.stringify({ title: input.title, body: input.content, tag: `mainalo-${input.categoryCode}` }));
    return { status: "sent" as const };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Web Push delivery failed";
    return { status: "failed" as const, reason };
  }
}
