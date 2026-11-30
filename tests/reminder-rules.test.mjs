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
  assert.deepEqual(Object.values(slots).map((s) => `${s.id}@${s.time}`), ["release:feed@09:30", "release:play@11:30", "stillToDo@13:00", "missed@14:00", "closeDay@14:01"]);
});

test("release reminders go only to people who haven't done that task", () => {
  assert.deepEqual(summary(decide("release:feed", progress(["open", "upcoming"]))), ["push:It's time to feed Max."]);
  assert.deepEqual(decide("release:feed", progress(["done", "upcoming"])).messages, []);
  assert.deepEqual(summary(decide("release:play", progress(["open", "open"]))), ["push:It's time to play with Max."]);
  assert.deepEqual(decide("release:play", progress(["open", "done"])).messages, []);
});

test("13:00: one task left = push only; both left = push + text", () => {
  assert.deepEqual(summary(decide("stillToDo", progress(["done", "open"]))), ["push:You haven't played with Max yet today. Max is still waiting!"]);
  assert.deepEqual(summary(decide("stillToDo", progress(["open", "done"]))), ["push:You haven't fed Max yet today. Max is still waiting!"]);
  const both = decide("stillToDo", progress(["open", "open"]));
  assert.deepEqual(both.messages.map((m) => m.channel), ["push", "sms"]);
  assert.match(both.messages[1].body, /^CLDM Study: You haven't fed or played with Max yet today\./);
  assert.deepEqual(decide("stillToDo", progress(["done", "done"])).messages, []);
});

test("14:00 (after the deadline): push only, wording by how many were missed", () => {
  const closed = { dayClosed: true };
  assert.deepEqual(summary(decide("missed", progress(["done", "closed"], closed))), ["push:You missed Max's call once today. Max will be waiting for you tomorrow!"]);
  assert.deepEqual(summary(decide("missed", progress(["closed", "closed"], closed))), ["push:You missed Max's call twice today. Max will be waiting for you tomorrow!"]);
  assert.deepEqual(decide("missed", progress(["done", "done"], closed)).messages, []);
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
  assert.equal(fillTemplate("{pet}: {missed} {tasks}, {times}", { pet: "Max", missed: 1 }), "Max: 1 task, once");
  assert.equal(fillTemplate("{remaining} {tasks}, {times}", { remaining: 3 }), "3 tasks, 3 times");
});
