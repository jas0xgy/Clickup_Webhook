# Documentation Index

| Guide | Purpose |
| --- | --- |
| [Start Here](./START_HERE.md) | Service overview and where to begin |
| [Quick Start](./QUICKSTART.md) | Credentials, webhook, startup and safe verification |
| [Quick Reference](./QUICK_REFERENCE.md) | Commands, events and sprint lifecycle summary |
| [README](./README.md) | Configuration and authoritative workflow reference |
| [Troubleshooting](./TROUBLESHOOTING.md) | Delivery, API, creation and rollover diagnostics |
| [Webhook Examples](./WEBHOOK_EXAMPLES.md) | Event shapes, signed testing and workflow scenarios |
| [Architecture](./ARCHITECTURE.md) | Dispatcher, scheduler, ClickUp APIs and linked items |
| [Setup Checklist](./SETUP_COMPLETE.md) | Configuration and operational checks |

For sprint creation, closure semantics, preview and recovery, start with the
[sprint lifecycle](./README.md#sprint-configuration-and-completion) and
[automatic creation](./README.md#automatic-sprint-creation). The service
creates ordinary Lists and rolls managed tasks forward; it does not close
Lists or native Sprints.

For implementation details, see [configuration](./src/config.js),
[automation rules](./src/services/automationRules.js),
[webhook dispatcher](./src/services/webhookHandler.js),
[sprint creation](./src/services/sprintCreation.js), and
[sprint routing](./src/services/sprintRouting.js). Credentials belong in
`.env`, not source control.
