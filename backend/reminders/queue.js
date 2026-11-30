// =============================================================================
// REMINDER QUEUE — sends the daily reminders through Redis + BullMQ
// =============================================================================
//   at each reminder time ─▶ "run-slot" job: lists active participants
//                              └─▶ one "notify" job per participant
//                                    - checks their progress RIGHT NOW (getProgress)
//                                    - decides what to send (rules.js + templates.js)
//                                    - push: sent immediately
//                                    - text: handed to the "sms" queue (max SMS_PER_SECOND)
//
// The reminder times come from study-settings.js (task opening time +
// reminderAfter, REMINDER_TIMES) and follow STUDY_TIME_ZONE. One extra slot,
// "closeDay" (one minute after DAILY_DEADLINE), sends nothing: it records
// missed days for everyone, so the researcher page is up to date even for
// participants who never open the app again.
//
// Every message is written to NotificationLog. Its dedupeKey makes sure no
// reminder is sent twice, even after a restart or with two servers running.
// At most ONE text per participant per day.
// =============================================================================

import * as settings from "../study-settings.js";
import { prisma } from "../lib/prisma.js";
import { getProgress } from "../lib/progress.js";
import { parseClock, taskStatuses } from "../lib/progress-rules.js";
import { reminderConfig } from "./config.js";
import { decideReminder, reminderSlots } from "./rules.js";
import { sendPush } from "./senders/push.js";
import { sendSms, TWILIO_UNSUBSCRIBED } from "./senders/sms.js";
import * as templates from "./templates.js";

const REMINDER_QUEUE = "puppy-reminders";
const SMS_QUEUE = "puppy-reminder-sms";
const JOB_OPTIONS = Object.freeze({
  attempts: 3,
  backoff: { type: "exponential", delay: 30_000 },
  removeOnComplete: { age: 7 * 24 * 3600 },
  removeOnFail: { age: 30 * 24 * 3600 },
});
const UNIQUE_CONSTRAINT_FAILED = "P2002";

export const SLOTS = reminderSlots(settings);
const slotById = new Map(SLOTS.map((slot) => [slot.id, slot]));
// BullMQ ids may not contain ":".
const safeId = (value) => String(value).replaceAll(":", "-");

// The current time (replaceable in tests).
let clock = () => new Date();
export function setClockForTests(next) { clock = next; }

let connection = null;
let reminderQueue = null;
let smsQueue = null;
const workers = [];

// --- Start / stop ------------------------------------------------------------

/** Called by server.js once it is listening. Does nothing when REDIS_URL is blank. */
export async function startReminders() {
  if (!reminderConfig.remindersEnabled) {
    console.log("Reminders: off (set REDIS_URL in backend/.env to turn them on).");
    return;
  }
  const { Queue, Worker } = await import("bullmq");
  connection = await openRedisConnection();
  reminderQueue = new Queue(REMINDER_QUEUE, { connection });
  smsQueue = new Queue(SMS_QUEUE, { connection });
  await scheduleSlots();

  workers.push(
    new Worker(REMINDER_QUEUE, handleReminderJob, { connection, concurrency: 5 }),
    new Worker(SMS_QUEUE, handleSmsJob, { connection, concurrency: 1, limiter: { max: settings.SMS_PER_SECOND, duration: 1000 } }),
  );
  for (const worker of workers) {
    worker.on("failed", (job, error) => {
      if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) console.error(`Reminder job ${job.name} (${job.data?.slotId}) failed:`, error.message);
    });
    worker.on("error", reportRedisProblem);
  }

  console.log(
    `Reminders: on (${reminderConfig.timeZone}) — ${SLOTS.map((slot) => `${slot.id} ${slot.time}`).join(", ")}. ` +
      `Push ${reminderConfig.pushEnabled ? "on" : "OFF (no VAPID keys)"}; texts ${reminderConfig.smsEnabled ? "on" : "dry run (no Twilio settings)"}` +
      (reminderConfig.testPhones.length ? `; TEST MODE: only ${reminderConfig.testPhones.length} test phone number(s).` : "."),
  );
}

export async function stopReminders() {
  await Promise.allSettled(workers.map((worker) => worker.close()));
  await Promise.allSettled([reminderQueue?.close(), smsQueue?.close()]);
  await connection?.quit().catch(() => {});
}

export async function openRedisConnection() {
  const { default: IORedis } = await import("ioredis");
  // maxRetriesPerRequest: null is required by BullMQ workers.
  const redis = new IORedis(reminderConfig.REDIS_URL, { maxRetriesPerRequest: null });
  redis.on("error", reportRedisProblem);
  return redis;
}

let lastRedisWarning = 0;
function reportRedisProblem(error) {
  if (Date.now() - lastRedisWarning < 60_000) return;
  lastRedisWarning = Date.now();
  console.error(`Reminders need Redis (${error.message}). Locally: is Rancher Desktop running, and did you run \`docker compose up -d\`?`);
}

/** "09:30" -> "30 9 * * *" */
export function cronPatternFor(time) {
  const minutes = parseClock(time);
  return `${minutes % 60} ${Math.floor(minutes / 60)} * * *`;
}

/** One repeating job per slot; schedules for slots removed from study-settings.js are deleted. */
async function scheduleSlots() {
  const wanted = new Set();
  for (const slot of SLOTS) {
    const schedulerId = `daily-${safeId(slot.id)}`;
    wanted.add(schedulerId);
    await reminderQueue.upsertJobScheduler(
      schedulerId,
      { pattern: cronPatternFor(slot.time), tz: reminderConfig.timeZone },
      { name: "run-slot", data: { slotId: slot.id }, opts: JOB_OPTIONS },
    );
  }
  for (const scheduler of await reminderQueue.getJobSchedulers()) {
    const id = scheduler.key ?? scheduler.id;
    if (id && !wanted.has(id)) await reminderQueue.removeJobScheduler(id);
  }
}

/**
 * Testing: queue a slot right now (scripts/run-reminder.js).
 * `asIf` ("14:05") pretends it is that time for the decision only; nothing is written as missed.
 * Manual runs never block the real reminder later that day.
 */
export async function queueManualRun(queue, slotId, { asIf = null, participantId = null } = {}) {
  if (!slotById.has(slotId)) throw new Error(`Unknown reminder "${slotId}". Choose one of: ${SLOTS.map((slot) => slot.id).join(", ")}`);
  const runId = `manual${Date.now().toString(36)}`;
  await queue.add("run-slot", { slotId, runId, asIf, onlyParticipantId: participantId }, JOB_OPTIONS);
  return runId;
}
export { REMINDER_QUEUE };

// --- Jobs --------------------------------------------------------------------

export async function handleReminderJob(job) {
  if (job.name === "run-slot") return runSlot(job.data);
  if (job.name === "notify") return notifyParticipant(job.data);
  throw new Error(`Unknown reminder job "${job.name}"`);
}

async function runSlot({ slotId, runId = null, asIf = null, onlyParticipantId = null }) {
  // closeDay sends nothing, so it covers every active participant (to record missed days).
  const sendsMessages = slotById.get(slotId)?.kind !== "closeDay";
  const participants = await prisma.participant.findMany({
    where: {
      status: "ACTIVE",
      ...(sendsMessages ? { remindersEnabled: true } : {}),
      ...(onlyParticipantId ? { id: onlyParticipantId } : {}),
      ...(sendsMessages && reminderConfig.testPhones.length ? { contact: { is: { phoneNumber: { in: reminderConfig.testPhones } } } } : {}),
    },
    select: { id: true },
  });
  const day = clock().toISOString().slice(0, 10);
  const jobs = participants.map((participant) => ({
    name: "notify",
    data: { slotId, participantId: participant.id, runId, asIf },
    // Same id = BullMQ ignores the duplicate.
    opts: { ...JOB_OPTIONS, jobId: ["notify", day, safeId(slotId), participant.id, runId].filter(Boolean).join("-") },
  }));
  if (jobs.length) await reminderQueue.addBulk(jobs);
  return { participantsQueued: jobs.length };
}

/** Progress as the rules see it; with asIf, today's clock is replaced for the decision only. */
async function progressFor(participant, asIf) {
  const progress = await getProgress(participant, { now: clock() });
  if (!progress || !asIf) return progress;
  const nowMinutes = parseClock(asIf);
  const deadlineMinutes = parseClock(settings.DAILY_DEADLINE);
  const doneKeys = progress.tasks.filter((task) => task.status === "done").map((task) => task.key);
  return { ...progress, dayClosed: nowMinutes >= deadlineMinutes, tasks: taskStatuses(settings.DAILY_TASKS, { nowMinutes, deadlineMinutes, doneKeys }) };
}

async function notifyParticipant({ slotId, participantId, runId = null, asIf = null }) {
  const slot = slotById.get(slotId);
  if (!slot) return { skipped: `slot ${slotId} no longer exists` };
  const participant = await prisma.participant.findUnique({ where: { id: participantId } });
  if (!participant) return { skipped: "participant not found" };
  if (!participant.remindersEnabled && slot.kind !== "closeDay") return { skipped: "reminders off" };

  // getProgress also records missed days / ends the study when needed (closeDay relies on this).
  const progress = await progressFor(participant, asIf);
  const { messages, tasksLeft } = decideReminder(slot, progress, { pet: participant.puppyName, settings, templates });

  for (const message of messages) {
    const details = { participantId, slotId, studyDate: progress.studyDate, trialNumber: progress.trialNumber, tasksLeft, runId, message };
    if (message.channel === "push") {
      await deliverOnce(details, async (logId) => {
        const result = await sendPush(participantId, {
          title: message.title,
          body: message.body,
          url: `./?backend=postgres&notification=${logId}`,
          tag: `puppy-${safeId(slotId)}`,
        });
        return result.devices === 0 ? "no-device" : "sent";
      });
    } else if (message.channel === "sms") {
      // Texts go through their own rate-limited queue.
      await smsQueue?.add(
        "send-sms",
        { slotId, participantId, runId, asIf },
        { ...JOB_OPTIONS, jobId: ["sms", progress.studyDate, safeId(slotId), participantId, runId].filter(Boolean).join("-") },
      );
    }
  }
  return { tasksLeft, sent: messages.map((message) => message.channel) };
}

const TEXT_SENT = ["sent", "dry-run"];

export async function handleSmsJob(job) {
  const { slotId, participantId, runId = null, asIf = null } = job.data;
  const slot = slotById.get(slotId);
  const participant = await prisma.participant.findUnique({ where: { id: participantId }, include: { contact: true } });
  if (!slot || !participant?.remindersEnabled) return { skipped: "reminders off" };

  // Re-check: they may have finished a task since the push went out.
  const progress = await progressFor(participant, asIf);
  const message = decideReminder(slot, progress, { pet: participant.puppyName, settings, templates }).messages.find((item) => item.channel === "sms");
  if (!message) return { skipped: "no longer needed" };

  const contact = participant.contact;
  const details = { participantId, slotId, studyDate: progress.studyDate, trialNumber: progress.trialNumber, tasksLeft: progress.tasks.filter((task) => task.status !== "done").length, runId, message };
  return deliverOnce(details, async () => {
    if (!contact?.phoneNumber || !contact.smsConsent) return "no-consent";
    if (contact.smsOptedOut) return "opted-out";
    // At most one text per participant per day (manual test runs don't count).
    const textsToday = await prisma.notificationLog.count({
      where: { participantId, studyDate: progress.studyDate, channel: "sms", status: { in: TEXT_SENT }, slot: { not: { contains: "manual" } } },
    });
    if (!runId && textsToday >= 1) return "daily-limit";
    try {
      const { dryRun } = await sendSms({ participantId, phoneNumber: contact.phoneNumber }, message.body);
      return dryRun ? "dry-run" : "sent";
    } catch (error) {
      if (error.code === TWILIO_UNSUBSCRIBED) {
        await prisma.participantContact.update({ where: { participantId }, data: { smsOptedOut: true } });
        return "opted-out";
      }
      throw error;
    }
  });
}

// --- Log + "never send twice" ------------------------------------------------

const FINAL_STATUSES = new Set(["sent", "dry-run", "no-device", "opted-out", "no-consent", "daily-limit"]);

/**
 * Write a NotificationLog row, run send(logId), store the result.
 * Already handled -> does nothing. If send throws, the row is marked "failed"
 * and the error re-thrown so BullMQ retries.
 */
export async function deliverOnce({ participantId, slotId, studyDate, trialNumber, tasksLeft, runId, message }, send) {
  const dedupeKey = [participantId, studyDate, slotId, message.channel, runId].filter(Boolean).join("|");
  let row = await prisma.notificationLog.findUnique({ where: { dedupeKey } });
  if (row && FINAL_STATUSES.has(row.status)) return { status: row.status, duplicate: true };
  if (!row) {
    try {
      row = await prisma.notificationLog.create({
        data: {
          participantId,
          studyDate,
          trialNumber,
          slot: runId ? `${slotId} (manual test)` : slotId,
          channel: message.channel,
          status: "sending",
          templateKey: message.templateKey,
          tasksLeft,
          message: message.title ? `${message.title} — ${message.body}` : message.body,
          dedupeKey,
        },
      });
    } catch (error) {
      if (error?.code === UNIQUE_CONSTRAINT_FAILED) return { status: "in-progress", duplicate: true };
      throw error;
    }
  }
  try {
    const status = await send(row.id);
    await prisma.notificationLog.update({ where: { id: row.id }, data: { status, error: null } });
    return { status };
  } catch (error) {
    await prisma.notificationLog.update({ where: { id: row.id }, data: { status: "failed", error: String(error?.message ?? error).slice(0, 500) } });
    throw error;
  }
}
