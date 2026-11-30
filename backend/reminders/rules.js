// =============================================================================
// REMINDER RULES — who gets which reminder, and which template is used.
// Pure functions (no database, no network); tested in tests/reminder-rules.test.mjs
// =============================================================================

import { formatClock, parseClock } from "../lib/progress-rules.js";

/** The daily reminder slots, built from study-settings.js. */
export function reminderSlots(settings) {
  const slots = [];
  for (const task of settings.DAILY_TASKS) {
    if (task.reminderAfter === null || task.reminderAfter === undefined) continue;
    slots.push({ id: `release:${task.key}`, kind: "release", taskKey: task.key, time: formatClock(parseClock(task.opensAt) + task.reminderAfter) });
  }
  slots.push({ id: "stillToDo", kind: "stillToDo", time: settings.REMINDER_TIMES.stillToDo });
  slots.push({ id: "missed", kind: "missed", time: settings.REMINDER_TIMES.missed });
  // Not a message: one minute after the deadline, record missed days for everyone.
  slots.push({ id: "closeDay", kind: "closeDay", time: formatClock(parseClock(settings.DAILY_DEADLINE) + 1) });
  return slots;
}

/** "21:00" -> "9:00 PM" (how participants read the deadline). */
export function clockForPeople(hhmm) {
  const minutes = parseClock(hhmm);
  const hours24 = Math.floor(minutes / 60);
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(minutes % 60).padStart(2, "0")} ${hours24 < 12 ? "AM" : "PM"}`;
}

/** "{pet} missed {times}" -> filled in. */
export function fillTemplate(text, values) {
  const count = values.remaining ?? values.missed ?? 0;
  return String(text)
    .replaceAll("{deadline}", values.deadline ?? "")
    .replaceAll("{pet}", values.pet ?? "your puppy")
    .replaceAll("{remaining}", String(values.remaining ?? ""))
    .replaceAll("{missed}", String(values.missed ?? ""))
    .replaceAll("{times}", count === 1 ? "once" : count === 2 ? "twice" : `${count} times`)
    .replaceAll("{tasks}", count === 1 ? "task" : "tasks");
}

/**
 * Pick the first template rule that fits.
 * @param {object[]} rules  STILL_TO_DO or MISSED from templates.js
 * @param {"remaining"|"missed"} word
 * @param {string[]} keys   the tasks left (or missed)
 * @param {number} totalTasks
 * @returns {{ rule: object, matchedBy: string } | null}
 */
export function pickTemplate(rules, word, keys, totalTasks) {
  const wanted = [...keys].sort().join(",");
  const capital = word[0].toUpperCase() + word.slice(1);
  const tests = [
    [word, (rule) => Array.isArray(rule[word]) && [...rule[word]].sort().join(",") === wanted],
    [`all${capital}`, (rule) => rule[`all${capital}`] === true && keys.length === totalTasks],
    [`${word}Count`, (rule) => rule[`${word}Count`] === keys.length],
    ["default", (rule) => rule.default === true],
  ];
  for (const [matchedBy, test] of tests) {
    const rule = rules.find(test);
    if (rule) return { rule, matchedBy };
  }
  return null;
}

/** A short label for the log, e.g. "remaining=feed" or "missedCount=2". */
function templateKey(rule, matchedBy) {
  const value = rule[matchedBy];
  return Array.isArray(value) ? `${matchedBy}=${[...value].sort().join("+")}` : matchedBy === "default" ? "default" : `${matchedBy}=${value}`;
}

/**
 * What to send one participant for one slot.
 * @param {object} slot      from reminderSlots()
 * @param {object} progress  from getProgress(): { mode, status, started, completedToday, dayClosed, tasks: [{key, status}] }
 * @param {object} context   { pet, settings, templates }
 * @returns {{ messages: Array<{channel: "push"|"sms", title?: string, body: string, templateKey: string}>, tasksLeft: number }}
 */
export function decideReminder(slot, progress, { pet, settings, templates }) {
  const none = { messages: [], tasksLeft: 0 };
  if (slot.kind === "closeDay") return none;
  if (progress.mode !== "daily" || progress.status !== "ACTIVE" || !progress.started || progress.completedToday) return none;

  const left = progress.tasks.filter((task) => task.status !== "done").map((task) => task.key);
  const total = progress.tasks.length;
  const values = { pet, remaining: left.length, missed: left.length, deadline: clockForPeople(settings.DAILY_DEADLINE) };

  if (slot.kind === "release") {
    if (progress.dayClosed || !left.includes(slot.taskKey)) return { ...none, tasksLeft: left.length };
    const template = templates.RELEASE_PUSH[slot.taskKey];
    if (!template) throw new Error(`No release reminder for task "${slot.taskKey}" in templates.js (RELEASE_PUSH).`);
    return {
      tasksLeft: left.length,
      messages: [{ channel: "push", title: fillTemplate(template.title, values), body: fillTemplate(template.body, values), templateKey: `release=${slot.taskKey}` }],
    };
  }

  if (slot.kind === "stillToDo") {
    if (progress.dayClosed || left.length === 0) return { ...none, tasksLeft: left.length };
    const picked = pickTemplate(templates.STILL_TO_DO, "remaining", left, total);
    if (!picked) throw new Error("templates.js STILL_TO_DO needs a { default: true } entry.");
    const key = templateKey(picked.rule, picked.matchedBy);
    const messages = [{ channel: "push", title: fillTemplate(picked.rule.push.title, values), body: fillTemplate(picked.rule.push.body, values), templateKey: key }];
    const textWhen = settings.STILL_TO_DO_TEXT_WHEN;
    if (textWhen === "any" || (textWhen === "all" && left.length === total)) {
      const smsRule = picked.rule.sms ? picked.rule : templates.STILL_TO_DO.find((rule) => rule.default && rule.sms);
      if (smsRule) messages.push({ channel: "sms", body: fillTemplate(smsRule.sms, values), templateKey: smsRule === picked.rule ? key : "default" });
    }
    return { tasksLeft: left.length, messages };
  }

  if (slot.kind === "missed") {
    if (!progress.dayClosed || left.length === 0) return { ...none, tasksLeft: left.length };
    const picked = pickTemplate(templates.MISSED, "missed", left, total);
    if (!picked) throw new Error("templates.js MISSED needs a { default: true } entry.");
    return {
      tasksLeft: left.length,
      messages: [{ channel: "push", title: fillTemplate(picked.rule.push.title, values), body: fillTemplate(picked.rule.push.body, values), templateKey: templateKey(picked.rule, picked.matchedBy) }],
    };
  }
  throw new Error(`Unknown reminder slot "${slot.id}".`);
}
