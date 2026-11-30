// =============================================================================
// REMINDER TEMPLATES — every word participants see. Edit freely.
// =============================================================================
// Placeholders, filled in for each participant:
//   {pet}        the puppy's name (chosen by the participant)
//   {remaining}  how many of today's tasks are left        (stillToDo)
//   {missed}     how many of today's tasks were missed     (missed)
//   {times}      "once" / "twice" / "3 times", matching {missed}
//   {tasks}      "task" / "tasks", matching {remaining} or {missed}
//
// The wording is kept neutral on purpose: no "hungry", "bored" or "misses you",
// so reminders don't hint that feeding or playing changes the puppy's mood.
//
// After editing, run:   npm --prefix backend run study:check
// It prints every situation the current task table can produce, the exact text
// each one would send, and warns about missing templates or texts that are too
// long (over 160 characters = billed as more than one text).
// =============================================================================

// --- 1. TASK RELEASE REMINDERS (one per task in study-settings.js) -----------
export const RELEASE_PUSH = {
  feed: { title: "{pet}'s mealtime is here!", body: "It's time to feed {pet}." },
  play: { title: "{pet}'s playtime is here!", body: "It's time to play with {pet}." },
};

// --- 2. "STILL TO DO" (13:00) ------------------------------------------------
// The system picks the FIRST rule that fits, in this order:
//   1. remaining: [...]   exactly these tasks are left (order doesn't matter)
//   2. allRemaining: true none of today's tasks is done
//   3. remainingCount: n  this many tasks are left
//   4. default: true      anything else (keep one, so a reminder never comes out blank)
// "sms" is used only when study-settings.js says to text (STILL_TO_DO_TEXT_WHEN).
export const STILL_TO_DO = [
  {
    remaining: ["feed"],
    push: { title: "{pet} is still waiting", body: "You haven't fed {pet} yet today. {pet} is still waiting!" },
  },
  {
    remaining: ["play"],
    push: { title: "{pet} is still waiting", body: "You haven't played with {pet} yet today. {pet} is still waiting!" },
  },
  {
    allRemaining: true,
    push: { title: "{pet} is still waiting", body: "You haven't fed or played with {pet} yet today." },
    sms: "CLDM Study: You haven't fed or played with {pet} yet today. {pet} is still waiting for you! Reply STOP to opt out.",
  },
  {
    default: true,
    push: { title: "{pet} is still waiting", body: "{pet} still has {remaining} {tasks} waiting for you today." },
    sms: "CLDM Study: {pet} still has {remaining} {tasks} waiting for you today. Please open the app soon. Reply STOP to opt out.",
  },
];

// --- 3. "MISSED" (14:00) -----------------------------------------------------
// Same matching order, with missed / allMissed / missedCount / default.
export const MISSED = [
  {
    missedCount: 1,
    push: { title: "See you tomorrow", body: "You missed {pet}'s call once today. {pet} will be waiting for you tomorrow!" },
  },
  {
    missedCount: 2,
    push: { title: "See you tomorrow", body: "You missed {pet}'s call twice today. {pet} will be waiting for you tomorrow!" },
  },
  {
    default: true,
    push: { title: "See you tomorrow", body: "You missed {pet}'s call {times} today. {pet} will be waiting for you tomorrow!" },
  },
];

// --- 4. THE "SEND A TEST NOTIFICATION" BUTTON --------------------------------
export const TEST_PUSH = { title: "Notifications are working", body: "You'll get {pet}'s reminders here." };
