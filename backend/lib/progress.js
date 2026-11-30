// =============================================================================
// PARTICIPANT PROGRESS — "where is this participant today?"
// =============================================================================
// One function, getProgress(), answers it for the app, the API and the
// reminders. It also brings the records up to date ("reconciles"):
//   - writes a MissedDay row for every closed study date without a finished trial
//   - ends the study (TERMINATED) when missed days exceed MISSED_DAYS_ALLOWED
//   - marks the participant COMPLETED after the last trial
// Calling it again changes nothing, so it is safe to call often.
//
// Quick mode: no opening times, no deadline, no missed days, no reminders; the
// next trial is available as soon as one is done. It applies to SHORT-timeframe
// participants. Participants without a timeframe (older records) fall back to
// PUPPY_STUDY_DAY_MINUTES below 1440. LONG participants always use daily mode.
// =============================================================================

import * as settings from "../study-settings.js";
import { prisma } from "./prisma.js";
import { addDays, checkSettings, firstStudyDateFor, localDateAndMinutes, parseClock, replayStudyDays, taskStatuses } from "./progress-rules.js";
import { DEFAULT_STUDY_DAY_MINUTES, parseStudyDayMinutes } from "./study-schedule.js";

const DEFAULT_TIME_ZONE = "America/New_York";

// Stop the server early, with a clear message, if study-settings.js is broken.
const settingsCheck = checkSettings(settings);
if (settingsCheck.errors.length) {
  throw new Error(`backend/study-settings.js has problems:\n  - ${settingsCheck.errors.join("\n  - ")}`);
}
for (const warning of settingsCheck.warnings) console.warn(`study-settings.js: ${warning}`);

export function isQuickTestMode(env = process.env) {
  return parseStudyDayMinutes(env.PUPPY_STUDY_DAY_MINUTES) < DEFAULT_STUDY_DAY_MINUTES;
}

/** SHORT timeframe = quick mode, LONG = daily mode; no timeframe = the env setting. */
export function isQuickParticipant(participant, env = process.env) {
  if (participant?.timeframe === "SHORT") return true;
  if (participant?.timeframe === "LONG") return false;
  return isQuickTestMode(env);
}

/** The settings the app needs (no secrets). `mode` is the default for participants without a timeframe. */
export function publicStudySettings() {
  return {
    mode: isQuickTestMode() ? "quick" : "daily",
    tasks: settings.DAILY_TASKS.map(({ key, opensAt }) => ({ key, opensAt })),
    deadline: settings.DAILY_DEADLINE,
    totalTrials: settings.TOTAL_TRIALS,
    missedDaysAllowed: settings.MISSED_DAYS_ALLOWED,
  };
}

const asDate = (isoDate) => new Date(`${isoDate}T00:00:00.000Z`);
const isoOf = (date) => date.toISOString().slice(0, 10);

/** The researchers' study start date ("YYYY-MM-DD"), or null if not set yet. */
export async function getStudyStartDate(client = prisma) {
  const config = await client.studyConfig.findUnique({ where: { id: 1 }, select: { studyStartDate: true } });
  return config?.studyStartDate ? isoOf(config.studyStartDate) : null;
}

/** Set (YYYY-MM-DD) or clear (null) the study start date. */
export async function setStudyStartDate(isoDate, client = prisma) {
  const studyStartDate = isoDate ? asDate(isoDate) : null;
  await client.studyConfig.upsert({ where: { id: 1 }, create: { id: 1, studyStartDate }, update: { studyStartDate } });
  return isoDate || null;
}

/**
 * @param {string|object} participantOrId
 * @param {{ now?: Date, client?: object }} options
 * @returns {Promise<object|null>} null if the participant doesn't exist
 */
export async function getProgress(participantOrId, { now = new Date(), client = prisma } = {}) {
  let participant = typeof participantOrId === "string"
    ? await client.participant.findUnique({ where: { id: participantOrId } })
    : participantOrId;
  if (!participant) return null;

  const timeZone = participant.timeZone || DEFAULT_TIME_ZONE;
  const { date: today, minutes: nowMinutes } = localDateAndMinutes(now, timeZone);
  const quick = isQuickParticipant(participant);
  const enrolledDate = localDateAndMinutes(participant.enrolledAt, timeZone).date;
  const studyStartDate = quick ? null : await getStudyStartDate(client);
  const firstStudyDate = firstStudyDateFor({ quick, enrolledDate, studyStartDate, firstDayOffset: settings.FIRST_STUDY_DAY_OFFSET });
  // Daily mode before the researchers set a start date: wait (nothing counts as missed).
  const waitingForStart = firstStudyDate === null;
  const deadlineMinutes = parseClock(settings.DAILY_DEADLINE);
  const dayClosed = !quick && nowMinutes >= deadlineMinutes;

  const responses = await client.dailyResponse.findMany({
    where: { participantId: participant.id },
    select: { studyDay: true, studyDate: true },
    orderBy: { studyDay: "asc" },
  });
  const completionDates = responses.map((response) => isoOf(response.studyDate));
  const completedTrials = responses.length;

  // --- Reconcile missed days, termination and completion (daily mode only) ---
  if (!quick && !waitingForStart && participant.status === "ACTIVE") {
    const { missed, terminatedOn } = replayStudyDays({
      firstStudyDate,
      today,
      todayClosed: dayClosed,
      completionDates,
      totalTrials: settings.TOTAL_TRIALS,
      missedDaysAllowed: settings.MISSED_DAYS_ALLOWED,
    });
    if (missed.length) {
      const known = await client.missedDay.findMany({ where: { participantId: participant.id }, select: { studyDate: true } });
      const knownDates = new Set(known.map((row) => isoOf(row.studyDate)));
      for (const day of missed.filter((item) => !knownDates.has(item.date))) {
        const done = await client.taskCompletion.findMany({
          where: { participantId: participant.id, studyDate: asDate(day.date) },
          select: { taskKey: true },
        });
        await client.missedDay.createMany({
          data: [{
            participantId: participant.id,
            studyDate: asDate(day.date),
            trialNumber: day.trialNumber,
            tasksDone: done.length,
            tasksTotal: settings.DAILY_TASKS.length,
            doneTaskKeys: done.map((row) => row.taskKey),
          }],
          skipDuplicates: true,
        });
      }
    }
    if (terminatedOn) {
      participant = await client.participant.update({
        where: { id: participant.id },
        data: { status: "TERMINATED", endedAt: now, endReason: `more than ${settings.MISSED_DAYS_ALLOWED} missed days` },
      });
    }
  }
  if (participant.status === "ACTIVE" && completedTrials >= settings.TOTAL_TRIALS) {
    participant = await client.participant.update({
      where: { id: participant.id },
      data: { status: "COMPLETED", endedAt: now, endReason: "all trials completed" },
    });
  }

  // --- Today's picture ---
  const completedToday = !quick && completionDates.includes(today);
  const trialNumber = Math.min(settings.TOTAL_TRIALS, completedToday ? completedTrials : completedTrials + 1);
  const doneToday = quick
    ? []
    : (await client.taskCompletion.findMany({
        where: { participantId: participant.id, studyDate: asDate(today) },
        select: { taskKey: true },
      })).map((row) => row.taskKey);
  const tasks = quick
    ? settings.DAILY_TASKS.map(({ key, opensAt }) => ({ key, opensAt, status: "open" }))
    : taskStatuses(settings.DAILY_TASKS, { nowMinutes, deadlineMinutes, doneKeys: completedToday ? settings.DAILY_TASKS.map((t) => t.key) : doneToday });

  const missedRows = await client.missedDay.findMany({
    where: { participantId: participant.id },
    select: { studyDate: true, trialNumber: true, tasksDone: true },
    orderBy: { studyDate: "desc" },
  });
  const lastMissed = missedRows[0] ? { ...missedRows[0], studyDate: isoOf(missedRows[0].studyDate) } : null;

  return {
    participantId: participant.id,
    mode: quick ? "quick" : "daily",
    status: participant.status,
    endReason: participant.endReason ?? null,
    timeZone,
    studyDate: today,
    waitingForStart,
    studyStartDate,
    firstStudyDate,
    started: !waitingForStart && today >= firstStudyDate,
    trialNumber,
    totalTrials: settings.TOTAL_TRIALS,
    completedTrials,
    completedToday,
    deadline: settings.DAILY_DEADLINE,
    dayClosed,
    tasks,
    missedDays: missedRows.length,
    missedDaysAllowed: settings.MISSED_DAYS_ALLOWED,
    // The most recent missed day, if it was the previous study date (for a gentle "let's try again" message).
    missedYesterday: lastMissed && lastMissed.studyDate === addDays(today, -1) ? lastMissed : null,
  };
}

/**
 * May the participant work on a trial right now? Returns null if yes,
 * otherwise a short reason (for a 409 response).
 */
export function whyTrialUnavailable(progress, trialNumber) {
  if (progress.status !== "ACTIVE") return "The study has ended for this participant.";
  if (progress.waitingForStart) return "The study hasn’t started yet. We’ll let you know when it begins.";
  if (!progress.started) return `The first study day is ${progress.firstStudyDate}.`;
  if (progress.completedToday) return "Today’s trial is already complete.";
  if (progress.dayClosed) return `Today’s tasks closed at ${progress.deadline}.`;
  if (trialNumber !== undefined && trialNumber !== progress.trialNumber) return `Trial ${progress.trialNumber} is the one available now.`;
  return null;
}
