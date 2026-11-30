// =============================================================================
// PUSH SENDER — one notification to every device a participant turned on
// =============================================================================
// Free Web Push: our server hands the encrypted message to Apple's / Google's
// push service, which delivers it; service-worker.js then shows it, even when
// the app is closed. iPhone: only after "Add to Home Screen" (iOS 16.4+).
// =============================================================================

import { prisma } from "../../lib/prisma.js";
import { reminderConfig } from "../config.js";

let webpush = null;
async function pushLibrary() {
  if (!webpush) {
    ({ default: webpush } = await import("web-push"));
    webpush.setVapidDetails(reminderConfig.VAPID_SUBJECT, reminderConfig.VAPID_PUBLIC_KEY, reminderConfig.VAPID_PRIVATE_KEY);
  }
  return webpush;
}

// A reminder that arrives hours late is confusing: let push services drop it after 3 h.
const TIME_TO_LIVE_SECONDS = 3 * 60 * 60;

/**
 * @param {string} participantId
 * @param {{ title: string, body: string, url: string, tag: string }} payload
 * @returns {Promise<{ devices: number, delivered: number }>}
 *   Throws (so the job is retried) only when every device failed for a temporary reason.
 */
export async function sendPush(participantId, payload) {
  if (!reminderConfig.pushEnabled) throw new Error("Push is not set up: add VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY to backend/.env.");
  const webpush = await pushLibrary();
  const subscriptions = await prisma.pushSubscription.findMany({ where: { participantId } });

  let delivered = 0;
  const temporaryErrors = [];
  for (const subscription of subscriptions) {
    try {
      await webpush.sendNotification(
        { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
        JSON.stringify(payload),
        { TTL: TIME_TO_LIVE_SECONDS, urgency: "high" },
      );
      delivered += 1;
      await prisma.pushSubscription.update({ where: { id: subscription.id }, data: { lastSuccessAt: new Date() } });
    } catch (error) {
      // 404/410: notifications were turned off on that device, or the app was removed. Forget it.
      if (error.statusCode === 404 || error.statusCode === 410) {
        await prisma.pushSubscription.deleteMany({ where: { id: subscription.id } });
      } else {
        temporaryErrors.push(error);
      }
    }
  }
  if (delivered === 0 && temporaryErrors.length) {
    const first = temporaryErrors[0];
    throw new Error(`Push failed (${first.statusCode ?? "network"}): ${first.body || first.message}`);
  }
  return { devices: subscriptions.length, delivered };
}
