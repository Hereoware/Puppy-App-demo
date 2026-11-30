// =============================================================================
// Testing: send one reminder slot NOW instead of waiting for its time.
//   npm run reminders:run -- stillToDo
//   npm run reminders:run -- missed --as-if 14:05          (pretend it's 14:05)
//   npm run reminders:run -- release:feed --participant <id>
// The backend must be running (it does the sending). Manual runs are marked
// "(manual test)" in NotificationLog and don't block the real reminder later.
// --as-if only changes the decision; nothing is recorded as missed.
// =============================================================================

import { Queue } from "bullmq";
import { reminderConfig } from "../reminders/config.js";
import { openRedisConnection, queueManualRun, REMINDER_QUEUE, SLOTS } from "../reminders/queue.js";

const args = process.argv.slice(2);
const slotId = args[0];
const option = (name) => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : null; };

if (!slotId) {
  console.log(`Usage: npm run reminders:run -- <slot> [--as-if HH:MM] [--participant id]\nSlots: ${SLOTS.map((slot) => slot.id).join(", ")}`);
  process.exit(1);
}
if (!reminderConfig.remindersEnabled) {
  console.error("REDIS_URL is blank in backend/.env, so reminders are off.");
  process.exit(1);
}
const connection = await openRedisConnection();
const queue = new Queue(REMINDER_QUEUE, { connection });
try {
  const runId = await queueManualRun(queue, slotId, { asIf: option("--as-if"), participantId: option("--participant") });
  console.log(`Queued "${slotId}" (${runId}). Watch the backend terminal; results appear in NotificationLog (npm run db:studio).`);
} finally {
  await queue.close();
  await connection.quit();
}
