// =============================================================================
// npm run study:check
// Prints the daily schedule and EVERY reminder the current settings can send,
// so wording can be checked before participants see it. Nothing is sent, and
// no database or Redis is needed.
// =============================================================================

import * as settings from "../study-settings.js";
import * as templates from "../reminders/templates.js";
import { checkSettings } from "../lib/progress-rules.js";
import { decideReminder, reminderSlots } from "../reminders/rules.js";

const SAMPLE_PET = process.argv[2] || "Biscuit";
const LONGEST_PET = "X".repeat(24); // puppy names can be up to 24 characters
const SMS_LIMIT = 160;
// Characters outside the basic GSM set turn a text into "Unicode", limited to 70 characters.
const NOT_GSM = /[^A-Za-z0-9 @£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ!"#¤%&'()*+,\-./:;<=>?¡ÄÖÑÜ§¿äöñüà^{}\\[~\]|€]/;

let problems = 0;
const warn = (text) => { problems += 1; console.log(`   ⚠️  ${text}`); };

const check = checkSettings(settings);
for (const error of check.errors) warn(`study-settings.js: ${error}`);
for (const warning of check.warnings) warn(`study-settings.js: ${warning}`);
if (check.errors.length) process.exit(1);

const keys = settings.DAILY_TASKS.map((task) => task.key);
console.log("\nDAILY SCHEDULE (same every study day)");
for (const task of settings.DAILY_TASKS) console.log(`   ${task.key.padEnd(6)} opens ${task.opensAt}   (${task.label})`);
console.log(`   deadline ${settings.DAILY_DEADLINE}: unfinished tasks after this = missed day (trial is repeated tomorrow)`);
console.log(`   ${settings.TOTAL_TRIALS} trials; study ends after more than ${settings.MISSED_DAYS_ALLOWED} missed days; texts: ${settings.STILL_TO_DO_TEXT_WHEN === "all" ? "only when no task is done" : settings.STILL_TO_DO_TEXT_WHEN === "any" ? "whenever a task is left" : "never"} (max 1 per day)`);

const subsets = [];
for (let mask = 1; mask < 1 << keys.length; mask += 1) subsets.push(keys.filter((_key, index) => mask & (1 << index)));

function progressWith(left, { closed = false } = {}) {
  return {
    mode: "daily", status: "ACTIVE", started: true, completedToday: false, dayClosed: closed,
    tasks: keys.map((key) => ({ key, status: left.includes(key) ? (closed ? "closed" : "open") : "done" })),
  };
}

function show(slot, left, closed) {
  const label = left.length === keys.length ? "nothing done yet" : `left: ${left.join(" + ")}`;
  const decision = decideReminder(slot, progressWith(left, { closed }), { pet: SAMPLE_PET, settings, templates });
  if (!decision.messages.length) return;
  console.log(`\n   [${label}]`);
  for (const message of decision.messages) {
    const text = message.title ? `${message.title} — ${message.body}` : message.body;
    console.log(`     ${message.channel.toUpperCase().padEnd(4)} (${message.templateKey}) ${text}`);
    // Only worth a warning when specific templates exist and this case fell through to the default.
    const hasSpecific = [...templates.STILL_TO_DO, ...templates.MISSED].some((rule) => !rule.default);
    if (hasSpecific && message.templateKey === "default" && keys.length <= 3) warn("uses the default template; add a specific one if this case should read differently.");
    if (/\{[a-z]+\}/i.test(text)) warn(`unknown placeholder left in the text: ${text.match(/\{[a-z]+\}/i)[0]}`);
    if (message.channel === "sms") {
      const longest = decideReminder(slot, progressWith(left, { closed }), { pet: LONGEST_PET, settings, templates }).messages.find((m) => m.channel === "sms").body;
      if (NOT_GSM.test(longest)) warn("contains a special character (curly quote, emoji…): the text counts as Unicode, max 70 characters per text.");
      if (longest.length > SMS_LIMIT) warn(`${longest.length} characters with a 24-letter puppy name (over ${SMS_LIMIT} = billed as 2+ texts).`);
      if (!/STOP/.test(longest)) warn('texts should end with "Reply STOP to opt out."');
    }
  }
}

for (const slot of reminderSlots(settings)) {
  if (slot.kind === "closeDay") {
    console.log(`\n${slot.time}  closeDay — sends nothing; records missed days for everyone`);
    continue;
  }
  console.log(`\n${slot.time}  ${slot.id}`);
  if (slot.kind === "release") {
    if (!templates.RELEASE_PUSH[slot.taskKey]) { warn(`templates.js RELEASE_PUSH has no "${slot.taskKey}" entry.`); continue; }
    show(slot, keys, false);
    console.log("     (not sent if that task is already done)");
  } else {
    for (const left of subsets) show(slot, left, slot.kind === "missed");
  }
}
for (const key of Object.keys(templates.RELEASE_PUSH)) {
  if (!keys.includes(key)) warn(`templates.js RELEASE_PUSH has "${key}", which is not in DAILY_TASKS (never used).`);
}
console.log(problems ? `\n${problems} thing(s) to look at.\n` : "\nAll good.\n");
