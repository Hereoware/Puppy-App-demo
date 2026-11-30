// =============================================================================
// TEXT MESSAGE SENDER (Twilio)
// =============================================================================
// Without Twilio settings in backend/.env this is a "dry run": the text is
// printed in the backend terminal (with the participant id, never the phone
// number), so the schedule and wording can be tested for free.
// =============================================================================

import { reminderConfig } from "../config.js";

/** Twilio's error code for "this person replied STOP; we may not text them". */
export const TWILIO_UNSUBSCRIBED = 21610;

let client = null;
async function twilioClient() {
  if (!client) {
    const { default: twilio } = await import("twilio");
    client = twilio(reminderConfig.TWILIO_ACCOUNT_SID, reminderConfig.TWILIO_AUTH_TOKEN);
  }
  return client;
}

/** 4125551234 -> +14125551234 (US numbers). */
export function toE164(phoneNumber) {
  const digits = String(phoneNumber).replace(/\D/g, "");
  if (/^\d{10}$/.test(digits)) return `+1${digits}`;
  if (/^1\d{10}$/.test(digits)) return `+${digits}`;
  throw new Error("Phone number is not a 10-digit US number.");
}

/**
 * @param {{ participantId: string, phoneNumber: string }} contact
 * @param {string} body
 * @returns {Promise<{ dryRun: boolean }>} Throws on failure (the job is retried).
 */
export async function sendSms(contact, body) {
  if (!reminderConfig.smsEnabled) {
    console.log(`[text message, dry run] participant ${contact.participantId}: ${body}`);
    return { dryRun: true };
  }
  const twilio = await twilioClient();
  await twilio.messages.create({
    to: toE164(contact.phoneNumber),
    body,
    ...(reminderConfig.TWILIO_MESSAGING_SERVICE_SID
      ? { messagingServiceSid: reminderConfig.TWILIO_MESSAGING_SERVICE_SID }
      : { from: reminderConfig.TWILIO_FROM_NUMBER }),
  });
  return { dryRun: false };
}
