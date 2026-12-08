# Quick Start

## Configure and run

1. Install Node.js and dependencies:

   ```powershell
   npm install
   ```

2. Set `CLICKUP_API_TOKEN` and `CLICKUP_WEBHOOK_SECRET` in `.env`; optionally
   set `PORT` (default `3000`) and `NODE_ENV`. Keep credentials private. See
   [README](./README.md) for credential and webhook setup.
3. Configure a ClickUp webhook for the relevant **Space**, subscribing to
   `taskUpdated`. Its endpoint must be publicly reachable over HTTPS:
   `https://<public-host>/webhook/clickup`. `localhost` is only reachable
   locally, not by ClickUp. Use the secret returned for that webhook.
4. Start the service:

   ```powershell
   npm run dev
   ```

5. Check `http://localhost:3000/health` locally, adjusting the port if needed.
   The health endpoint does not confirm webhook delivery or automation success.

On Windows, `start-dev.bat` can start the service and a Cloudflare Quick
Tunnel and synchronize an existing matching Quick Tunnel webhook; it requires
`cloudflared` and the existing webhook secret. It does not create the webhook
or change its scope or event subscriptions. It first stops identified service
processes and asks before stopping an unidentified port owner. See
[README](./README.md).

## Verify the workflow

Run `node --test` for tests without ClickUp API calls. For live verification,
use a disposable Master Backlog task: set a positive Effort Estimate and, once
it is READY TO SCHEDULE, move it to SPRINT +1. Verify the assignment, dates,
linked sprint item and logs. See [webhook examples](./WEBHOOK_EXAMPLES.md)
for details. Requests to the webhook must have a valid signature; arbitrary
field changes do not mark a task complete.

## Sprint creation and closure

The running service checks daily at 00:05 America/New_York and targets three
future **ordinary Lists**, in addition to the current List. It rolls eligible
unfinished managed items out of ended Lists; done/closed items stay. It does
not mark Lists or native Sprints complete. Preview before applying a missed
run:

```powershell
npm run sprints:preview
npm run sprints:reconcile
```

Inspect the preview's errors and `sprintCreation.error` first. See the
[sprint lifecycle](./README.md#sprint-configuration-and-completion) and
[troubleshooting](./TROUBLESHOOTING.md) for prerequisites, limitations and
recovery.
