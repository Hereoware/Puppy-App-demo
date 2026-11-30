// =============================================================================
// PROGRESS RULES — pure functions (no database), tested in tests/progress-rules.test.mjs
// =============================================================================
// Vocabulary:
//   study date   a calendar date "YYYY-MM-DD" in the participant's time zone
//   trial        one row of the participant's trial order (1..TOTAL_TRIALS)
//   closed day   a study date whose deadline has passed
//   missed day   a closed study date on which the trial was not completed;
//                the same trial is offered again on the next study date
// =============================================================================

/** "09:30" -> 570 (minutes after midnight). Throws on a bad value. */
export function parseClock(text) {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(text ?? ""));
  if (!match) throw new Error(`"${text}" is not a 24-hour time like "09:30".`);
  return Number(match[1]) * 60 + Number(match[2]);
}

/** 570 -> "09:30" */
export function formatClock(minutes) {
  const normalized = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(normalized / 60)).padStart(2, "0")}:${String(normalized % 60).padStart(2, "0")}`;
}

/** The local date and minute-of-day of a moment in a time zone. */
export function localDateAndMinutes(now, timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

/** "2026-11-30" + 1 -> "2026-12-01" */
export function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Every date from `from` to `to`, inclusive (empty if to < from). */
export function datesBetween(from, to) {
  const dates = [];
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
  return dates;
}

/** Status of each task right now: done | open | upcoming | closed. */
export function taskStatuses(tasks, { nowMinutes, deadlineMinutes, doneKeys }) {
  const done = new Set(doneKeys);
  return tasks.map((task) => {
    const opensMinutes = parseClock(task.opensAt);
    let status;
    if (done.has(task.key)) status = "done";
    else if (nowMinutes >= deadlineMinutes) status = "closed";
    else if (nowMinutes >= opensMinutes) status = "open";
    else status = "upcoming";
    return { key: task.key, opensAt: task.opensAt, status };
  });
}

/**
 * A participant's first study date, or null while they wait for the study to start.
 *   quick mode: the enrollment date (no waiting).
 *   daily mode: the researchers' study start date, but never earlier than
 *               enrollment + firstDayOffset (so a late enrollee is not
 *               counted as having missed the days before they joined).
 *               No start date set yet = null (waiting).
 * @param {{ quick: boolean, enrolledDate: string, studyStartDate: string|null, firstDayOffset: number }} input
 * @returns {string|null}
 */
export function firstStudyDateFor({ quick, enrolledDate, studyStartDate, firstDayOffset }) {
  if (quick) return enrolledDate;
  if (!studyStartDate) return null;
  const earliest = addDays(enrolledDate, firstDayOffset);
  return studyStartDate > earliest ? studyStartDate : earliest;
}

/**
 * Which study dates were missed, replaying the participant's history in order.
 *
 * @param {object} input
 * @param {string}   input.firstStudyDate   first study date
 * @param {string}   input.today            today's study date
 * @param {boolean}  input.todayClosed      has today's deadline passed?
 * @param {string[]} input.completionDates  study dates on which a trial was completed (one per trial)
 * @param {number}   input.totalTrials
 * @param {number}   input.missedDaysAllowed
 * @returns {{ missed: Array<{date: string, trialNumber: number}>, terminatedOn: string|null }}
 *   missed: each missed date and the trial that was pending on it;
 *   terminatedOn: the date the missed-day limit was exceeded (the study ends), else null.
 */
export function replayStudyDays({ firstStudyDate, today, todayClosed, completionDates, totalTrials, missedDaysAllowed }) {
  const completedOn = new Set(completionDates);
  const lastClosedDate = todayClosed ? today : addDays(today, -1);
  const missed = [];
  // Trials finished before the first study date (e.g. while testing) still count.
  let completed = completionDates.filter((date) => date < firstStudyDate).length;
  for (const date of datesBetween(firstStudyDate, lastClosedDate)) {
    if (completed >= totalTrials) break; // finished: nothing more can be missed
    if (completedOn.has(date)) {
      completed += 1;
      continue;
    }
    missed.push({ date, trialNumber: completed + 1 });
    if (missed.length > missedDaysAllowed) return { missed, terminatedOn: date };
  }
  return { missed, terminatedOn: null };
}

/**
 * Check study-settings.js. Returns { errors, warnings } (lists of strings).
 * Errors stop the server from starting; warnings are printed.
 */
export function checkSettings(settings) {
  const errors = [];
  const warnings = [];
  const { DAILY_TASKS, DAILY_DEADLINE, TOTAL_TRIALS, MISSED_DAYS_ALLOWED, FIRST_STUDY_DAY_OFFSET, REMINDER_TIMES, STILL_TO_DO_TEXT_WHEN } = settings;
  const tryClock = (value, where) => {
    try {
      return parseClock(value);
    } catch (error) {
      errors.push(`${where}: ${error.message}`);
      return null;
    }
  };

  if (!Array.isArray(DAILY_TASKS) || DAILY_TASKS.length === 0) errors.push("DAILY_TASKS needs at least one task.");
  const deadline = tryClock(DAILY_DEADLINE, "DAILY_DEADLINE");
  const keys = new Set();
  for (const [index, task] of (DAILY_TASKS ?? []).entries()) {
    const where = `DAILY_TASKS row ${index + 1}`;
    if (!/^[a-z][a-zA-Z0-9]{0,29}$/.test(task.key ?? "")) errors.push(`${where}: key "${task.key}" must be letters/digits, starting with a lowercase letter.`);
    if (keys.has(task.key)) errors.push(`${where}: key "${task.key}" is used twice.`);
    keys.add(task.key);
    const opens = tryClock(task.opensAt, `${where} opensAt`);
    if (opens !== null && deadline !== null && opens >= deadline) errors.push(`${where}: opens at ${task.opensAt}, not before the deadline ${DAILY_DEADLINE}.`);
    if (task.reminderAfter !== null && task.reminderAfter !== undefined) {
      if (!Number.isInteger(task.reminderAfter) || task.reminderAfter < 0) errors.push(`${where}: reminderAfter must be a whole number of minutes (or null).`);
      else if (opens !== null && deadline !== null && opens + task.reminderAfter >= deadline) warnings.push(`${where}: its reminder (${formatClock(opens + task.reminderAfter)}) is at or after the deadline, so it will never be sent.`);
    }
  }
  if (!Number.isInteger(TOTAL_TRIALS) || TOTAL_TRIALS < 1 || TOTAL_TRIALS > 24) errors.push("TOTAL_TRIALS must be 1-24 (the trial-order files have 24 days).");
  if (!Number.isInteger(MISSED_DAYS_ALLOWED) || MISSED_DAYS_ALLOWED < 0) errors.push("MISSED_DAYS_ALLOWED must be 0 or more.");
  if (![0, 1].includes(FIRST_STUDY_DAY_OFFSET)) errors.push("FIRST_STUDY_DAY_OFFSET must be 0 or 1.");
  if (!["all", "any", "none"].includes(STILL_TO_DO_TEXT_WHEN)) errors.push('STILL_TO_DO_TEXT_WHEN must be "all", "any" or "none".');
  const stillToDo = tryClock(REMINDER_TIMES?.stillToDo, "REMINDER_TIMES.stillToDo");
  const missed = tryClock(REMINDER_TIMES?.missed, "REMINDER_TIMES.missed");
  if (stillToDo !== null && deadline !== null && stillToDo >= deadline) warnings.push(`stillToDo (${REMINDER_TIMES.stillToDo}) is not before the deadline (${DAILY_DEADLINE}); it will never be sent.`);
  if (missed !== null && deadline !== null && missed < deadline) warnings.push(`missed (${REMINDER_TIMES.missed}) is before the deadline (${DAILY_DEADLINE}); participants would hear they "missed" tasks that are still open.`);
  return { errors, warnings };
}
