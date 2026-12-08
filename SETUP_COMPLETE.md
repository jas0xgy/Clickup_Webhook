# Setup Checklist

This checklist does not assert that a particular deployment is configured or
running. Follow [Quick Start](./QUICKSTART.md), then verify:

- [ ] The API token and matching webhook secret are configured privately.
- [ ] The ClickUp webhook uses a public HTTPS endpoint, covers the relevant
      Space, and subscribes to `taskUpdated`.
- [ ] The service is running, its local health endpoint responds, and a
      disposable task produces the expected workflow changes and logs.
- [ ] Sprint Lists have valid dates and required statuses; review
      [sprint creation and rollover](./README.md#sprint-configuration-and-completion).
- [ ] You understand the daily check requires the service to remain running and
      a missed check needs a reviewed preview and explicit reconciliation.

Creation targets three future **ordinary Lists**, excluding the current List.
After an end date, reconciliation moves eligible unfinished managed items
forward and retains done/closed items. It does not close or archive a List or
complete a native Sprint. Unlinked unfinished items require review.

Do not commit credentials. Restrict log access: logs may include webhook
payloads and sensitive task data. A webhook HTTP 200 confirms receipt, not
successful processing. See [troubleshooting](./TROUBLESHOOTING.md).
