// =============================================================================
// REMINDER ROUTES (participant app)
// =============================================================================
//   GET  /api/push/public-key            -> { publicKey }   (404 if push isn't set up)
//   POST /api/push/subscribe             { endpoint, keys: { p256dh, auth } }
//   POST /api/push/unsubscribe           { endpoint }
//   POST /api/push/test                  -> { devices, delivered }
//   POST /api/notifications/:id/clicked  (the app was opened from a reminder)
//   GET  /api/reminders/status           -> what this participant will receive
// Researchers:
//   GET  /api/notification-log           every reminder sent (newest first)
// =============================================================================

import { Router } from "express";
import { z } from "zod";
import { bearerSession, requireAdmin } from "../lib/auth.js";
import { prisma } from "../lib/prisma.js";
import { reminderConfig } from "./config.js";
import { sendPush } from "./senders/push.js";
import { fillTemplate } from "./rules.js";
import { TEST_PUSH } from "./templates.js";

const router = Router();

function requireParticipantSession(request, response, next) {
  const session = bearerSession(request);
  if (session?.role !== "participant") return response.status(401).json({ error: "Participant login is required." });
  request.participantId = session.sub;
  next();
}

function requirePushSetUp(_request, response, next) {
  if (!reminderConfig.pushEnabled) return response.status(404).json({ error: "Notifications aren't set up on this server yet." });
  next();
}

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});
const unsubscribeSchema = z.object({ endpoint: z.string().url().max(1000) });

router.get("/push/public-key", requireParticipantSession, requirePushSetUp, (_request, response) => {
  response.json({ publicKey: reminderConfig.VAPID_PUBLIC_KEY });
});

router.post("/push/subscribe", requireParticipantSession, requirePushSetUp, async (request, response) => {
  const parsed = subscriptionSchema.safeParse(request.body);
  if (!parsed.success) return response.status(400).json({ error: "Invalid push subscription." });
  const { endpoint, keys } = parsed.data;
  const data = { participantId: request.participantId, p256dh: keys.p256dh, auth: keys.auth };
  // Same device again (or a shared device now used by someone else): update it.
  await prisma.pushSubscription.upsert({ where: { endpoint }, create: { endpoint, ...data }, update: data });
  response.status(201).json({ success: true });
});

router.post("/push/unsubscribe", requireParticipantSession, async (request, response) => {
  const parsed = unsubscribeSchema.safeParse(request.body);
  if (!parsed.success) return response.status(400).json({ error: "Invalid push subscription." });
  await prisma.pushSubscription.deleteMany({ where: { endpoint: parsed.data.endpoint, participantId: request.participantId } });
  response.json({ success: true });
});

// "Send a test notification" button: at most 10 per participant per hour.
const testsByParticipant = new Map();
router.post("/push/test", requireParticipantSession, requirePushSetUp, async (request, response) => {
  const hourAgo = Date.now() - 60 * 60 * 1000;
  const recent = (testsByParticipant.get(request.participantId) ?? []).filter((time) => time > hourAgo);
  if (recent.length >= 10) return response.status(429).json({ error: "Too many test notifications. Try again in an hour." });
  testsByParticipant.set(request.participantId, [...recent, Date.now()]);

  const participant = await prisma.participant.findUnique({ where: { id: request.participantId }, select: { puppyName: true } });
  const values = { pet: participant?.puppyName };
  const result = await sendPush(request.participantId, {
    title: fillTemplate(TEST_PUSH.title, values),
    body: fillTemplate(TEST_PUSH.body, values),
    url: "./?backend=postgres",
    tag: "puppy-test",
  });
  response.json(result);
});

router.post("/notifications/:id/clicked", requireParticipantSession, async (request, response) => {
  const id = String(request.params.id).slice(0, 40);
  await prisma.notificationLog.updateMany({ where: { id, participantId: request.participantId, clickedAt: null }, data: { clickedAt: new Date() } });
  response.json({ success: true });
});

router.get("/reminders/status", requireParticipantSession, async (request, response) => {
  const [devices, contact] = await Promise.all([
    prisma.pushSubscription.count({ where: { participantId: request.participantId } }),
    prisma.participantContact.findUnique({ where: { participantId: request.participantId }, select: { smsConsent: true, smsOptedOut: true, phoneNumber: true } }),
  ]);
  response.json({
    pushAvailable: reminderConfig.pushEnabled,
    pushDevices: devices,
    textReminders: Boolean(contact?.phoneNumber && contact.smsConsent && !contact.smsOptedOut),
    // Only the last 4 digits go back to the app.
    phoneEnding: contact?.phoneNumber ? contact.phoneNumber.slice(-4) : null,
  });
});

router.get("/notification-log", requireAdmin, async (request, response) => {
  const take = Math.min(Number(request.query.limit) || 500, 5000);
  const rows = await prisma.notificationLog.findMany({
    include: { participant: { select: { puppyName: true } } },
    orderBy: { createdAt: "desc" },
    take,
  });
  response.json(rows);
});

export default router;
