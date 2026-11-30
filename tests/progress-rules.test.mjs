import test from "node:test";
import assert from "node:assert/strict";
import { addDays, checkSettings, datesBetween, firstStudyDateFor, localDateAndMinutes, parseClock, replayStudyDays, taskStatuses } from "../backend/lib/progress-rules.js";
import * as settings from "../backend/study-settings.js";

const TASKS = [{ key: "feed", opensAt: "09:00" }, { key: "play", opensAt: "11:00" }];

test("clock and dates", () => {
  assert.equal(parseClock("09:30"), 570);
  assert.throws(() => parseClock("9.30"));
  assert.equal(addDays("2026-11-30", 1), "2026-12-01");
  assert.deepEqual(datesBetween("2026-11-01", "2026-11-03"), ["2026-11-01", "2026-11-02", "2026-11-03"]);
  assert.deepEqual(datesBetween("2026-11-03", "2026-11-01"), []);
  // 1:30 AM UTC on Nov 14 is still Nov 13 (8:30 PM) in New York.
  assert.deepEqual(localDateAndMinutes(new Date("2026-11-14T01:30:00Z"), "America/New_York"), { date: "2026-11-13", minutes: 20 * 60 + 30 });
});

test("task windows: upcoming, open, done, closed at the deadline", () => {
  const at = (time, doneKeys = []) => taskStatuses(TASKS, { nowMinutes: parseClock(time), deadlineMinutes: parseClock("14:00"), doneKeys }).map((t) => t.status);
  assert.deepEqual(at("08:59"), ["upcoming", "upcoming"]);
  assert.deepEqual(at("09:00"), ["open", "upcoming"]);
  assert.deepEqual(at("11:00", ["feed"]), ["done", "open"]);
  assert.deepEqual(at("13:59"), ["open", "open"]);
  assert.deepEqual(at("14:00", ["feed"]), ["done", "closed"]);
});

const replay = (over) => replayStudyDays({ firstStudyDate: "2026-11-10", today: "2026-11-15", todayClosed: false, completionDates: [], totalTrials: 24, missedDaysAllowed: 3, ...over });

test("a missed day shifts the trial instead of skipping it", () => {
  // Done on 10, 11; missed 12; done 13, 14 -> trial 3 was missed on the 12th and done on the 13th.
  const result = replay({ completionDates: ["2026-11-10", "2026-11-11", "2026-11-13", "2026-11-14"] });
  assert.deepEqual(result, { missed: [{ date: "2026-11-12", trialNumber: 3 }], terminatedOn: null });
});

test("today only counts once its deadline has passed", () => {
  const base = { completionDates: ["2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14"] };
  assert.deepEqual(replay(base).missed, []);
  assert.deepEqual(replay({ ...base, todayClosed: true }).missed, [{ date: "2026-11-15", trialNumber: 6 }]);
});

test("exceeding the missed-day limit ends the study on that day", () => {
  const result = replay({ completionDates: ["2026-11-10"], missedDaysAllowed: 3, today: "2026-11-20" });
  assert.equal(result.missed.length, 4);
  assert.equal(result.terminatedOn, "2026-11-14");
  assert.deepEqual(result.missed.map((m) => m.trialNumber), [2, 2, 2, 2]);
  // With a limit of 5 the same history is still active.
  assert.equal(replay({ completionDates: ["2026-11-10"], missedDaysAllowed: 5, today: "2026-11-15" }).terminatedOn, null);
});

test("nothing is missed after the last trial", () => {
  const result = replay({ completionDates: ["2026-11-10", "2026-11-11"], totalTrials: 2, today: "2026-11-30", todayClosed: true });
  assert.deepEqual(result, { missed: [], terminatedOn: null });
});

test("before the first study date nothing is missed", () => {
  assert.deepEqual(replay({ firstStudyDate: "2026-11-16", today: "2026-11-15", todayClosed: true }), { missed: [], terminatedOn: null });
});

test("the shipped study-settings.js is valid", () => {
  const { errors, warnings } = checkSettings(settings);
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
});

test("checkSettings catches mistakes", () => {
  const bad = { ...settings, DAILY_DEADLINE: "14:00", DAILY_TASKS: [{ key: "feed", opensAt: "15:00", reminderAfter: 30 }, { key: "feed", opensAt: "9h", reminderAfter: 30 }] };
  const { errors } = checkSettings(bad);
  assert.ok(errors.some((e) => /not before the deadline/.test(e)));
  assert.ok(errors.some((e) => /used twice/.test(e)));
  assert.ok(errors.some((e) => /not a 24-hour time/.test(e)));
  const late = checkSettings({ ...settings, DAILY_DEADLINE: "14:00", REMINDER_TIMES: { stillToDo: "15:00", missed: "13:00" } });
  assert.equal(late.warnings.length, 2);
});

test("first study date: researchers' start date, never before enrollment + offset", () => {
  const first = (over) => firstStudyDateFor({ quick: false, enrolledDate: "2026-12-01", studyStartDate: "2026-12-07", firstDayOffset: 1, ...over });
  assert.equal(first({ studyStartDate: null }), null, "no start date yet = waiting");
  assert.equal(first({}), "2026-12-07", "enrolled early: waits for the start date");
  assert.equal(first({ enrolledDate: "2026-12-06" }), "2026-12-07", "enrolled the day before: starts on the start date");
  assert.equal(first({ enrolledDate: "2026-12-07" }), "2026-12-08", "enrolled on the start date: starts the next day");
  assert.equal(first({ enrolledDate: "2026-12-10" }), "2026-12-11", "late enrollee: starts the day after enrolling, nothing missed before");
  assert.equal(first({ enrolledDate: "2026-12-10", firstDayOffset: 0 }), "2026-12-10");
  assert.equal(first({ quick: true, studyStartDate: null }), "2026-12-01", "quick (SHORT) mode never waits");
});
