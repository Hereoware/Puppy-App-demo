// =============================================================================
// REMINDER SETTINGS FROM backend/.env  (all optional)
// =============================================================================
//   REDIS_URL            runs the reminder queue. Blank = reminders off.
//   VAPID_PUBLIC_KEY     push notifications. Make the pair once with:
//   VAPID_PRIVATE_KEY      npx web-push generate-vapid-keys
//                        (never share the PRIVATE key: no screenshots, no GitHub, no group chat)
//   VAPID_SUBJECT        contact address for Apple/Google, e.g. mailto:lab@pitt.edu
//   TWILIO_ACCOUNT_SID   text messages. Blank = "dry run": texts are printed
//   TWILIO_AUTH_TOKEN      in the terminal instead of sent.
//   TWILIO_FROM_NUMBER   a Twilio number (+14125551234) ...
//   TWILIO_MESSAGING_SERVICE_SID  ... or a Messaging Service (MG...)
//   REMINDER_TEST_PHONES testing only: comma-separated 10-digit numbers.
//                        When set, ONLY participants with these numbers get reminders.
//   STUDY_TIME_ZONE      clock used for the reminder times (default America/New_York)
// =============================================================================

import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.env"), quiet: true });

const text = (name) => {
  const value = process.env[name];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
};

function validTimeZone(zone) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

const timeZone = text("STUDY_TIME_ZONE") ?? "America/New_York";
if (!validTimeZone(timeZone)) throw new Error(`STUDY_TIME_ZONE "${timeZone}" is not a time zone name like America/New_York.`);

const env = {
  REDIS_URL: text("REDIS_URL"),
  VAPID_PUBLIC_KEY: text("VAPID_PUBLIC_KEY"),
  VAPID_PRIVATE_KEY: text("VAPID_PRIVATE_KEY"),
  VAPID_SUBJECT: text("VAPID_SUBJECT") ?? "mailto:cldm-lab@example.edu",
  TWILIO_ACCOUNT_SID: text("TWILIO_ACCOUNT_SID"),
  TWILIO_AUTH_TOKEN: text("TWILIO_AUTH_TOKEN"),
  TWILIO_FROM_NUMBER: text("TWILIO_FROM_NUMBER"),
  TWILIO_MESSAGING_SERVICE_SID: text("TWILIO_MESSAGING_SERVICE_SID"),
};

export const reminderConfig = Object.freeze({
  ...env,
  timeZone,
  remindersEnabled: Boolean(env.REDIS_URL),
  pushEnabled: Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY),
  smsEnabled: Boolean(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && (env.TWILIO_FROM_NUMBER || env.TWILIO_MESSAGING_SERVICE_SID)),
  testPhones: (text("REMINDER_TEST_PHONES") ?? "").split(",").map((phone) => phone.replace(/\D/g, "")).filter(Boolean),
});
