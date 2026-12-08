# Troubleshooting

## Service, webhook and API

- **Missing module:** run `npm install` from the repository directory.
- **Port in use:** stop the known service in its terminal with Ctrl+C, or
  change `PORT` and restart. Identify the owning process before stopping
  anything; do not terminate unrelated processes.
- **No webhook delivery:** check local `/health`, the public HTTPS tunnel or
  proxy, the exact `/webhook/clickup` endpoint, the Space scope and the
  `taskUpdated` subscription. ClickUp cannot reach your machine's `localhost`.
- **Invalid signature:** ensure `CLICKUP_WEBHOOK_SECRET` matches the specific
  webhook, restart after changing `.env`, and ensure the proxy preserves the
  request body. Unsigned requests must be rejected.
- **API authentication or permission error:** check the token and its access
  to the relevant workspace, Lists, fields and tasks; check ClickUp API
  availability and outbound HTTPS. Never paste credentials into shared logs.
- **Acknowledged but no change:** a 200 only acknowledges the signed request;
  processing happens afterward. Inspect the event and automation error logs,
  configured rule, task List, current status and field values. Arbitrary field
  completion does not complete a task.

Logs can contain full webhook payloads and sensitive task information; restrict
access and redact them before sharing. `NODE_ENV=development` enables debug
console output, while debug entries are also written to log files.

## Sprint creation

- **No future List or an error in the preview:** check `sprintCreation.error`
  and logs. Creation needs a dated seed List whose latest name starts with
  `Sprint <number>`; malformed or missing dates and invalid names prevent
  planning. Check folder access and inspect the planned dates.
- **Missing `sprint items` or testing status:** Lists inherit statuses from
  ClickUp; verify the created List contains `sprint items` and the configured
  testing statuses, including the status needed by the task being moved.
  Correct the List/status configuration in ClickUp before retrying. Failed
  creation validation can leave an already-created List; inspect it rather than
  creating a duplicate blindly.
- **Fewer than three future Lists:** the target counts Lists starting after the
  check, not the current List. The service must be running at the scheduled
  check; after downtime or an API error, review a preview and reconcile.
  Planning fails if it would require more than ten Lists in one run.

## Ended Lists and rollover

- **Nothing moved at the end time:** rollover happens on the daily check or
  explicit reconciliation, not merely when the date passes or a task webhook
  arrives. Starting after the daily scheduled time does not catch up that day.
  Confirm `sprintRollover.enabled` and inspect a preview.
- **Unlinked unfinished item:** review it manually; the service reports it but
  does not move it. Do not copy or remove the ownership marker on managed items.
- **Missing or archived managed copy, missing estimate, ambiguous ownership,
  unknown status type, incompatible destination status, or protected later
  backlog status:** inspect the reported task and Lists and correct the
  underlying inconsistency. The service does not guess. IN TESTING is allowed
  for unfinished rollover; later protected stages can cause conflicts.
- **Partial failure:** ClickUp writes are not atomic. Check logs and actual
  tasks, resolve reported conflicts, then run a fresh preview before retrying.
  Avoid overlapping applying reconciliations and multiple service instances.

```powershell
npm run sprints:preview
# Review plans, warnings, errors and sprintCreation.error before applying:
npm run sprints:reconcile
```

`node src\reconcileSprints.js --preview-rollover` previews rollover even if it
is disabled; it cannot be combined with `--apply`. An exit code of zero does
not guarantee creation succeeded: inspect `sprintCreation.error`. If task
reconciliation fails, the CLI may not print result JSON; inspect the reported
errors and logs. The preview does not add planned Lists to the task catalog,
so rollover can fail in preview when its destination is only planned.

The service creates ordinary Lists and does not mark them done or archive them.
It cannot infer an early native Complete Sprint action from List metadata.
For full eligibility and completion-ID behavior, see
[sprint configuration and completion](./README.md#sprint-configuration-and-completion).
