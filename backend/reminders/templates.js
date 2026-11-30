// =============================================================================
// REMINDER TEMPLATES — every word participants see. Edit freely.
// =============================================================================
// NEUTRAL WORDING (required by the study design):
// Reminders only tell participants THAT tasks are open or unfinished. They must
// not add any extra push toward the tasks, so:
//   - no puppy name and no feelings ("waiting for you", "misses you", "hungry")
//   - never name a specific task (feeding = T, playing = A are study cues;
//     naming one would draw extra attention to it), so every task gets the
//     same text
//   - no exclamation marks, rewards, praise or guilt ("You missed ... call")
// Keep it that way when editing.
//
// Placeholders, filled in for each participant:
//   {deadline}   the day's deadline from study-settings.js, e.g. "9:00 PM"
//   {remaining}  how many of today's tasks are left        (stillToDo)
//   {missed}     how many of today's tasks were missed     (missed)
//   {tasks}      "task" / "tasks", matching {remaining} or {missed}
//   ({pet} and {times} still exist but are deliberately not used.)
//
// After editing, run:   npm --prefix backend run study:check
// It prints every situation the current task table can produce, the exact text
// each one would send, and warns about missing templates or texts that are too
// long (over 160 characters = billed as more than one text).
// =============================================================================

const TITLE = "Puppy Day";

// --- 1. TASK RELEASE REMINDERS (one per task in study-settings.js) -----------
// Same text for every task on purpose (see above).
const RELEASE = { title: TITLE, body: "A new study task is now available." };
export const RELEASE_PUSH = {
  feed: RELEASE,
  play: RELEASE,
};

// --- 2. "STILL TO DO" (13:00) ------------------------------------------------
// The system picks the FIRST rule that fits, in this order:
//   1. remaining: [...]   exactly these tasks are left (order doesn't matter)
//   2. allRemaining: true none of today's tasks is done
//   3. remainingCount: n  this many tasks are left
//   4. default: true      anything else (keep one, so a reminder never comes out blank)
// Only the default is used now, so the text is the same however many tasks are left.
// "sms" is used only when study-settings.js says to text (STILL_TO_DO_TEXT_WHEN).
export const STILL_TO_DO = [
  {
    default: true,
    push: { title: TITLE, body: "You still have study tasks to complete today. Please complete them by {deadline}." },
    sms: "CLDM Study: You still have Puppy Day study tasks to complete today. Please complete them by {deadline}. Reply STOP to opt out.",
  },
];

// --- 3. "MISSED" (21:00) -----------------------------------------------------
// Same matching order, with missed / allMissed / missedCount / default.
export const MISSED = [
  {
    default: true,
    push: { title: TITLE, body: "Today's study tasks are now closed. The next tasks will be available tomorrow." },
  },
];

// --- 4. THE "SEND A TEST NOTIFICATION" BUTTON --------------------------------
export const TEST_PUSH = { title: TITLE, body: "Notifications are on. Study reminders will appear here." };
