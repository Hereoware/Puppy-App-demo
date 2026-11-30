# Daily schedule and reminders

## What happens each study day

| Time (`STUDY_TIME_ZONE`) | What happens |
|---|---|
| 09:00 | Task 1 (feed) opens |
| 09:30 | Push to everyone who hasn't fed yet |
| 11:00 | Task 2 (play) opens |
| 11:30 | Push to everyone who hasn't played yet |
| 13:00 | One task left: push. Both tasks left: push and text (at most 1 text per day) |
| 14:00 | Deadline. Push "See you tomorrow" to anyone who didn't finish (no text) |
| 14:01 | `closeDay`: records missed days for everyone (sends nothing) |

- **Done** means every task of the day plus the mood answer. If any part is missing, the day counts as missed.
- A missed day is **repeated**, not skipped: the next day shows the same trial again. The missed day is saved in `MissedDay` with the date, the trial and the tasks that were done.
- If a participant misses more than `MISSED_DAYS_ALLOWED` days, the study ends for them (`status = TERMINATED`). After `TOTAL_TRIALS` completed trials, `status = COMPLETED`.
- Each task is saved the moment it is finished (`TaskCompletion`). Half-finished days are therefore on record.

## Where to change things

| What | File |
|---|---|
| Task opening times, reminder offset, deadline, number of trials, missed days allowed, 13:00/14:00 times, when to text | `backend/study-settings.js` |
| Every word participants see in reminders | `backend/reminders/templates.js` |

After editing, run:

```bash
cd backend
npm run study:check     # prints every reminder each situation would send, and warnings
```

Restart the backend so the new times take effect.

## Turning reminders on (backend/.env)

```
REDIS_URL=redis://localhost:6379        # blank = reminders off
VAPID_PUBLIC_KEY=...                    # npx web-push generate-vapid-keys (once)
VAPID_PRIVATE_KEY=...                   # keep private!
TWILIO_ACCOUNT_SID= / TWILIO_AUTH_TOKEN= / TWILIO_FROM_NUMBER=   # blank = dry run (texts printed, not sent)
REMINDER_TEST_PHONES=4125550123         # testing: only these participants get reminders
```

Locally, `docker compose up -d` starts both Postgres and Redis.

## Testing without waiting for the clock

```bash
npm run reminders:run -- stillToDo                    # send the 13:00 reminder now
npm run reminders:run -- missed --as-if 14:05         # pretend it is 14:05 (nothing is recorded as missed)
npm run reminders:run -- release:feed --participant <id>
```

Results show up in the `NotificationLog` table (`npm run db:studio`). Status values:
`sent`, `no-device` (push not turned on), `dry-run`, `no-consent`, `opted-out` (replied STOP), `daily-limit`, `failed`.

## Quick test mode

`PUPPY_STUDY_DAY_MINUTES` below 1440 turns on quick test mode: no opening times, no deadline, no missed days and no reminders. The next trial is available as soon as one is finished.

## Hosting notes

- Reminders need the backend running all the time, plus Redis. On Render that means a paid instance (the free one sleeps) and a hosted Redis (Render Key Value or Upstash).
- iPhone push only works after "Add to Home Screen" (iOS 16.4+). The app's Reminders screen explains this to participants.
- Texts to US numbers need Twilio A2P 10DLC registration before real use.
