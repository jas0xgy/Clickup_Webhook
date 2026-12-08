# Quick Reference

## Commands

```powershell
npm install                     # Install dependencies
npm run dev                     # Start with nodemon
npm start                       # Start the service
node --test                     # Tests; no ClickUp API calls
npm run sprints:preview         # Read-only creation and reconciliation preview
npm run sprints:reconcile       # Apply creation and reconciliation
node src\reconcileSprints.js --preview-rollover  # Preview rollover even if disabled
```

Review the preview, including `sprintCreation.error`, before applying. Avoid
overlapping applying sweeps or running multiple service instances.

## Setup and events

- Set `CLICKUP_API_TOKEN`, `CLICKUP_WEBHOOK_SECRET`, and optionally `PORT` and
  `NODE_ENV` in `.env`. Never share credentials.
- Subscribe the relevant ClickUp Space to `taskUpdated`; it includes status
  changes. `taskStatusUpdated` is also supported. `taskCommentAdded` and
  `listUpdated` are logged only.
- ClickUp must reach a public HTTPS `/webhook/clickup` URL. Local
  `http://localhost:3000/health` checks the process only.
- Webhook signatures are required. A valid HTTP acknowledgement is not proof
  that asynchronous automation succeeded; inspect logs.
- Configured workflows include status validation, User Story generation,
  estimation, sprint routing, acceptance testing and Backlog Priority to
  Business Value mapping. Arbitrary custom-field completion does not complete
  a task.

## Sprint lifecycle

Creation targets three future ordinary Lists at each successful daily or
explicit check, excluding the current List. On reconciliation after a List
ends, unfinished managed sprint items move forward; done/closed items stay.
Unlinked unfinished items are reported for review. The service does not close
or archive Lists or complete native Sprints. A stopped service misses its daily
run; preview and apply manually to catch up.

Details and safeguards: [sprint lifecycle](./README.md#sprint-configuration-and-completion),
[examples](./WEBHOOK_EXAMPLES.md), and [troubleshooting](./TROUBLESHOOTING.md).
