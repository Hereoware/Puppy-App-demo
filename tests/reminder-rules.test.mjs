import test from "node:test";
import assert from "node:assert/strict";
import { decideReminder, fillTemplate, pickTemplate, reminderSlots } from "../backend/reminders/rules.js";
import * as settings from "../backend/study-settings.js";
import * as templates from "../backend/reminders/templates.js";

const slots = Object.fromEntries(reminderSlots(settings).map((slot) => [slot.id, slot]));
const progress = (statuses, over = {}) => ({
  mode: "daily", status: "ACTIVE", started: true, completedToday: false, dayClosed: false,
  tasks: [{ key: "feed", status: statuses[0] }, { key: "play", status: statuses[1] }], ...over,
});
const decide = (slotId, p) => decideReminder(slots[slotId], p, { pet: "Max", settings, templates });
const summary = (result) => result.messages.map((m) => `${m.channel}:${m.body}`);

test("slot times come from the task table", () => {
  assert.deepEqual(Object.values(slots).map((s) => `${s.id}@${s.time}`), ["release:feed@09:30", "release:play@11:30", "stillToDo@13:00", "missed@21:00", "closeDay@21:01"]);
});

const RELEASE = "push:A new study task is now available.";
const STILL = "push:You still have study tasks to complete today. Please complete them by 9:00 PM.";
const CLOSED = "push:Today's study tasks are now closed. The next tasks will be available tomorrow.";

test("release reminders go only to people who haven't done that task (same neutral text for every task)", () => {
  assert.deepEqual(summary(decide("release:feed", progress(["open", "upcoming"]))), [RELEASE]);
  assert.deepEqual(decide("release:feed", progress(["done", "upcoming"])).messages, []);
  assert.deepEqual(summary(decide("release:play", progress(["open", "open"]))), [RELEASE]);
  assert.deepEqual(decide("release:play", progress(["open", "done"])).messages, []);
});

test("13:00: one task left = push only; both left = push + text; same wording either way", () => {
  assert.deepEqual(summary(decide("stillToDo", progress(["done", "open"]))), [STILL]);
  assert.deepEqual(summary(decide("stillToDo", progress(["open", "done"]))), [STILL]);
  const both = decide("stillToDo", progress(["open", "open"]));
  assert.deepEqual(summary(both), [STILL, "sms:CLDM Study: You still have Puppy Day study tasks to complete today. Please complete them by 9:00 PM. Reply STOP to opt out."]);
  assert.ok(both.messages[1].body.length <= 160, "text fits in one SMS");
  assert.deepEqual(decide("stillToDo", progress(["done", "done"])).messages, []);
});

test("21:00 (after the deadline): push only, same neutral text however many were missed", () => {
  const closed = { dayClosed: true };
  assert.deepEqual(summary(decide("missed", progress(["done", "closed"], closed))), [CLOSED]);
  assert.deepEqual(summary(decide("missed", progress(["closed", "closed"], closed))), [CLOSED]);
  assert.deepEqual(decide("missed", progress(["done", "done"], closed)).messages, []);
});

test("reminder wording stays neutral: no puppy name, task names, feelings or exclamation marks", () => {
  const texts = [
    ...Object.values(templates.RELEASE_PUSH).flatMap((m) => [m.title, m.body]),
    ...[...templates.STILL_TO_DO, ...templates.MISSED].flatMap((r) => [r.push.title, r.push.body, r.sms].filter(Boolean)),
    templates.TEST_PUSH.title, templates.TEST_PUSH.body,
  ];
  for (const text of texts) {
    assert.doesNotMatch(text, /\{pet\}|!|\b(feed|fed|food|meal|play|played|walk|waiting|miss(ed|es)? you|hungry|bored|sad|happy|lonely)\b/i, text);
  }
});

test("nobody outside an active study day is reminded", () => {
  for (const over of [{ completedToday: true }, { started: false }, { status: "TERMINATED" }, { status: "COMPLETED" }, { mode: "quick" }]) {
    assert.deepEqual(decide("stillToDo", progress(["open", "open"], over)).messages, [], JSON.stringify(over));
  }
});

test("template matching order: exact set, all, count, default", () => {
  const rules = [{ default: true, n: "d" }, { remainingCount: 1, n: "c1" }, { allRemaining: true, n: "all" }, { remaining: ["walk", "feed"], n: "fw" }];
  assert.equal(pickTemplate(rules, "remaining", ["feed", "walk"], 3).rule.n, "fw");
  assert.equal(pickTemplate(rules, "remaining", ["feed", "play", "walk"], 3).rule.n, "all");
  assert.equal(pickTemplate(rules, "remaining", ["play"], 3).rule.n, "c1");
  assert.equal(pickTemplate(rules, "remaining", ["play", "walk"], 3).rule.n, "d");
});

test("placeholders", () => {
  assert.equal(fillTemplate("by {deadline}", { deadline: "9:00 PM" }), "by 9:00 PM");
  assert.equal(fillTemplate("{pet}: {missed} {tasks}, {times}", { pet: "Max", missed: 1 }), "Max: 1 task, once");
  assert.equal(fillTemplate("{remaining} {tasks}, {times}", { remaining: 3 }), "3 tasks, 3 times");
});
