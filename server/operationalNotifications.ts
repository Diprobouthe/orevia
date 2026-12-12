import { and, eq, inArray, sql } from "drizzle-orm";
import { deviceSubscriptions, notificationCategories, notificationDeliveries, operationalRecipientPreferences, operationalRecipients } from "../drizzle/schema";
import { getDb } from "./db";
import { sendOperationalEmail } from "./operationalEmail";
import { sendOperationalPush } from "./operationalPush";

export type OperationalCategory = "booking" | "food" | "capacity" | "daily-summary";

export function recipientChannels(recipient: { emailEnabled: boolean; pushEnabled: boolean; userId: number | null }) {
  return { email: recipient.emailEnabled, push: recipient.pushEnabled && recipient.userId !== null };
}

export async function dispatchOperationalNotification(input: { shelterId: number; categoryCode: OperationalCategory; title: string; content: string; recipientIds?: number[] }) {
  const db = await getDb();
  if (!db) return { emailSent: 0, emailSkipped: 0, pushQueued: 0 };
  const category = (await db.select().from(notificationCategories).where(eq(notificationCategories.code, input.categoryCode)).limit(1))[0];
  if (!category) return { emailSent: 0, emailSkipped: 0, pushQueued: 0 };
  const recipients = await db.select().from(operationalRecipients).where(and(eq(operationalRecipients.shelterId, input.shelterId), eq(operationalRecipients.active, true), input.recipientIds?.length ? inArray(operationalRecipients.id, input.recipientIds) : undefined));
  const preferences = await db.select().from(operationalRecipientPreferences).where(and(eq(operationalRecipientPreferences.categoryId, category.id), eq(operationalRecipientPreferences.enabled, true)));
  const allowed = new Set(preferences.map(preference => preference.recipientId));
  const selected = recipients.filter(recipient => allowed.has(recipient.id));
  let emailSent = 0;
  let emailSkipped = 0;
  let pushQueued = 0;
  for (const recipient of selected) {
    const channels = recipientChannels(recipient);
    if (channels.email) {
      const [delivery] = await db.insert(notificationDeliveries).values({ shelterId: input.shelterId, operationalRecipientId: recipient.id, categoryCode: input.categoryCode, channel: "email", title: input.title, content: input.content, status: "queued" }).returning({ id: notificationDeliveries.id });
      const outcome = await sendOperationalEmail({ to: recipient.email, subject: input.title, text: input.content });
      await db.update(notificationDeliveries).set({ status: outcome.status === "sent" ? "sent" : outcome.status === "failed" ? "failed" : "skipped" }).where(eq(notificationDeliveries.id, delivery.id));
      if (outcome.status === "sent") emailSent += 1;
      else emailSkipped += 1;
    }
    if (channels.push && recipient.userId) {
      const devices = await db.select().from(deviceSubscriptions).where(and(eq(deviceSubscriptions.userId, recipient.userId), eq(deviceSubscriptions.enabled, true)));
      for (const device of devices) {
        const [delivery] = await db.insert(notificationDeliveries).values({ shelterId: input.shelterId, recipientUserId: recipient.userId, operationalRecipientId: recipient.id, categoryCode: input.categoryCode, channel: "push", title: input.title, content: input.content, status: "queued" }).returning({ id: notificationDeliveries.id });
        const outcome = await sendOperationalPush({ subscription: { endpoint: device.endpoint, p256dh: device.p256dh, auth: device.auth }, title: input.title, content: input.content, categoryCode: input.categoryCode });
        await db.update(notificationDeliveries).set({ status: outcome.status === "sent" ? "sent" : outcome.status === "failed" ? "failed" : "skipped" }).where(eq(notificationDeliveries.id, delivery.id));
        if (outcome.status === "sent") pushQueued += 1;
      }
    }
  }
  return { emailSent, emailSkipped, pushQueued };
}
