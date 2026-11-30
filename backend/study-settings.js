// =============================================================================
// STUDY SETTINGS — the file to edit when the daily schedule changes
// =============================================================================
// Restart the backend after editing (`npm run dev` restarts by itself when this
// file is saved). Times are 24-hour "HH:MM" in each participant's time zone
// (America/New_York by default).
//
// Check your edits with:   npm --prefix backend run study:check
// =============================================================================

// --- 1. DAILY TASK TABLE -----------------------------------------------------
// One row per task. The number of rows = the number of tasks each day.
// Every study day uses the same table.
//
//   key            short id, letters only (saved in the data; don't rename mid-study)
//   label          for researchers (Data/admin pages)
//   opensAt        when the task becomes available in the app
//   reminderAfter  minutes after opensAt to send this task's release reminder
//                  (null = no release reminder for this task)
//
// The wording of each task's reminder is in backend/reminders/templates.js.
export const DAILY_TASKS = [
  { key: "feed", label: "Feeding (T)", opensAt: "09:00", reminderAfter: 30 },
  { key: "play", label: "Playing (A)", opensAt: "11:00", reminderAfter: 30 },
];

// --- 2. THE DAY'S DEADLINE ---------------------------------------------------
// Tasks not finished by this time count as a missed day. The whole trial is
// then offered again the next day (the participant redoes every task).
export const DAILY_DEADLINE = "21:00";

// --- 3. STUDY LENGTH AND MISSED DAYS -----------------------------------------
// The study ends after this many completed trials.
export const TOTAL_TRIALS = 24;

// How many missed days are allowed. One more than this ends the study for that
// participant (status TERMINATED). Rottman (2025) used 3.
export const MISSED_DAYS_ALLOWED = 3;

// When the study starts (LONG participants):
//   Researchers set ONE study start date for everyone on the admin page
//   ("Study start date"). Until it is set, participants see a waiting screen:
//   no trials, no reminders, nothing counts as missed.
//   Someone who enrolls after that date starts on the earliest day this
//   offset allows instead:
//     1 = the day AFTER enrollment (enrollment day is for setup only)
//     0 = the enrollment day itself (a late enrollment may then count as missed)
//   SHORT participants (quick mode) ignore all of this and start right away.
export const FIRST_STUDY_DAY_OFFSET = 1;

// --- 4. OTHER REMINDER TIMES -------------------------------------------------
// The task release reminders (above, opensAt + reminderAfter) plus:
export const REMINDER_TIMES = {
  stillToDo: "13:00", // push to anyone with tasks left; ALSO a text if every task is left
  missed: "21:00", // push to anyone who missed tasks today (no text)
};

// When the 13:00 reminder also goes out as a text message:
//   "all"  = only if none of today's tasks is done (current rule)
//   "any"  = whenever a task is left
//   "none" = never text
export const STILL_TO_DO_TEXT_WHEN = "all";

// Text messages per second (one Twilio number ≈ 1 per second).
export const SMS_PER_SECOND = 1;
