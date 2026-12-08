# Architecture Overview

## System Flow

```text
ClickUp -- signed POST --> webhook route -- valid --> HTTP 200
                                  |
                                  +--> asynchronous event dispatcher
                                       --> configured workflow rules
                                       --> ClickUp API v2 / v3

Daily timer or explicit CLI --> sprint creation and reconciliation
                            --> ClickUp API v2 / v3
```

An HTTP 200 acknowledges receipt, not successful automation. Failures after
acknowledgement are logged; inspect logs and reconcile when needed.

## Project Structure

```
clickup-webhook-service/
├── src/
│   ├── index.js                 # Main Express server
│   ├── routes/
│   │   └── webhook.js           # Webhook route handler
│   ├── services/
│   │   ├── clickupClient.js     # ClickUp API client
│   │   ├── webhookHandler.js    # Dispatcher and reconciliation
│   │   ├── sprintCreation.js   # Future List planning and creation
│   │   ├── sprintRouting.js    # Backlog scheduling and rollover
│   │   ├── sprintTasks.js      # Linked sprint item lifecycle
│   │   └── dailySprintCheck.js # Daily scheduler
│   └── utils/
│       ├── logger.js            # Logging utility
│       └── security.js          # Webhook signature validation
├── .env                         # Environment variables (keep secret!)
├── .gitignore                   # Git ignore file
├── package.json                 # NPM dependencies & scripts
├── README.md                    # Full documentation
├── QUICKSTART.md                # 5-minute setup guide
├── WEBHOOK_EXAMPLES.md          # Example payloads for testing
└── ARCHITECTURE.md              # This file
```

## Key Components

### Express Server (index.js)
- Sets up HTTP server on configurable port
- Registers routes and middleware
- Provides health check endpoint
- Handles errors globally

### Webhook Route (routes/webhook.js)
- Accepts POST requests at `/webhook/clickup`
- Validates webhook signature for security
- Passes event to handler asynchronously
- Returns 200 immediately (prevents retries)

### ClickUp Client (services/clickupClient.js)
- Abstracts ClickUp API v2 calls and the v3 home-List move endpoint
- Handles authentication with API token
- Reads and updates tasks, custom fields and Lists; moves task home Lists via v3
- Includes error handling and logging

### Webhook Handler (services/webhookHandler.js)
- Routes events to specific handlers
- Serializes task work in-process and dispatches the enabled rules in `src/config.js`
- Handles status validation, User Story generation, estimation, sprint routing,
  linked sprint tasks and acceptance testing; arbitrary field completion does
  not mark a task complete
- Logs `taskCommentAdded` and `listUpdated` events without running closure

### Security (utils/security.js)
- Validates webhook signatures with HMAC-SHA256
- Ensures requests come from ClickUp
- Uses webhook secret from environment

### Logger (utils/logger.js)
- Consistent timestamp logging
- Levels: info, error, warn, debug
- Debug messages go to log files even in production; webhook payloads can contain
  sensitive task data. Restrict access to logs.

## Event Handling Flow

1. Validate the signature against the raw body; reject an invalid signature.
2. Acknowledge a valid request, then dispatch it asynchronously.
3. `taskUpdated` and `taskStatusUpdated` run applicable configured rules;
   `taskCommentAdded` and `listUpdated` are logged only.
4. Rule results and failures are logged. Valid receipt does not imply the
   downstream ClickUp API calls succeeded.

## Security Model

1. **Webhook Signature Validation**
   - ClickUp signs each webhook with HMAC-SHA256
   - Service validates signature using webhook secret
   - Only valid signatures are processed

2. **API Token Security**
   - Stored in environment variables only
   - Do not put credentials in source code or share them
   - Should be rotated regularly

3. **HTTPS Only (Production)**
   - Use HTTPS URLs for ClickUp webhook settings
   - Protects data in transit

4. **Logging**
   - Errors and debug payloads are logged; logs may contain sensitive task data
   - Post-acknowledgement processing errors cannot be returned to ClickUp

## Deployment Architecture

ClickUp needs a publicly reachable HTTPS endpoint, such as a configured
reverse proxy or development tunnel. The service is a long-running Node.js
process; no serverless adapter or turnkey cloud deployment is supplied. The
daily job only runs while the process is active.

## Data Flow for Task Status Update

```
1. ClickUp User Action
   └─ User changes status, Effort Estimate, or Assigned Sprint

2. ClickUp Webhook
   └─ Sends event: taskUpdated (taskStatusUpdated is also supported)
      └─ Includes: history_items with field details

3. Node.js Service
   └─ Receives webhook
   └─ Validates signature
   └─ Serializes work per task and verifies a positive estimate
   └─ Resolves explicit scheduling intent or reconciles the permanent assignment
   └─ Protects testing/later statuses; reads configured completion IDs
   └─ Calls ClickUp API: setCustomFieldValue / updateTask, only when needed

4. ClickUp API Response
   └─ Updates status to READY TO SCHEDULE, SPRINT 0/+1/+2, or IN TESTING
   └─ Synchronizes sprint dates; clears them when unassigned
   └─ Returns updated task object

5. ClickUp UI Update
   └─ Task appears in the resolved status (refresh the view if needed)
   └─ Notification sent to assignee (if configured)
```

The 00:05 America/New_York daily check and explicit reconciliation first plan
or create ordinary Lists to maintain three future Lists, then reconcile
assignments. With rollover enabled, ended Lists are processed by managed
sprint-task status type: done/closed items stay, unfinished items move forward,
and unlinked unfinished items are reported for manual review. Neither native
Sprint completion nor List archiving is performed. When rollover is disabled,
relative status reconciliation does not reassign unfinished items; manual
completion IDs remain available. See the [sprint lifecycle](./README.md#sprint-configuration-and-completion)
for eligibility, errors and recovery.

### Linked Sprint Item Lifecycle

`services/sprintTasks.js` is called by `SprintRouting`, not by a separate
scheduler or duplicate automation rule. The resolver selects the sprint once.
The item planner preflights destination statuses before any backlog
assignment/date writes. Sprint tasks carry no custom fields. Preview returns
the plan without calling its applying methods.

Creation uses API v2 with the source name, description, Sprint Points, priority
(from Backlog Priority), Item Type, Product, and Platform tags, the initial
`sprint items` status (`sprintTasks.initialStatus`), a native task
link, and a `Backlog task: <url>` line that doubles as the ownership marker.
Restoring or moving refreshes the copied description, points, priority, and tags.
Rescheduling uses API v3 to change the same item's home List. Existing
development status is preserved by matching destination status names and mapping
status IDs when necessary; no progress is copied back to Master Backlog.
Names and the Product tag flow only from backlog to sprint.

Discovery prefers native links and falls back to a per-run inventory of sprint
Lists, including archived tasks, matched by exact source-ID markers. This also
recovers creation whose response was lost. Inventory reads run in batches of up
to four; previews can reuse ended-List reads from the same reconciliation.
Applying sweeps do not reuse that earlier report snapshot. Successful writes are checked with
fresh task reads. Do not remove ownership markers or clone managed descriptions.
Ambiguous ownership and incompatible fields/statuses fail explicitly.

Metadata-only events synchronize existing items without scheduling. Protected
backlog stages can receive this metadata sync without changing backlog dates or
status. An explicit READY TO SCHEDULE status event clears Assigned Sprint and
backlog dates rather than reconciling to the previous assignment. Unassigned
items are archived using API v2; scheduling again restores the same item before
moving it, preserving its development status. Archived inventory participates
in discovery, so restart recovery does not create a replacement task. Metadata
events do not restore archived items; protected or completed/archived assignments
do not backfill or restore them.

The workflow is not an atomic transaction: a later API failure can leave earlier
writes applied. Reconciliation repairs partial results using the same linked
task instead of intentionally making another copy. Locks are in-process only;
run a single service instance and avoid overlapping applying CLI sweeps.

## Extension Points

Future enhancements can be added at:

1. **More Event Handlers**
   - Add cases in webhookHandler.js for new event types

2. **Custom Business Logic**
   - Complex field value checking
   - Multiple field combinations
   - Conditional status updates

3. **Integrations**
   - Slack notifications
   - Email alerts
   - Database logging
   - Third-party APIs

4. **Advanced Features**
   - Queue system for high volume
   - Webhook retry logic
   - Request throttling
   - Analytics/metrics

## Environment Configuration

```
Production Requirements:
├─ CLICKUP_API_TOKEN: Valid ClickUp API token
├─ CLICKUP_WEBHOOK_SECRET: Webhook secret from ClickUp
├─ PORT: Usually 443 or 80 (or higher number if behind proxy)
└─ NODE_ENV: "production" (controls console logging)
```

For more details, see [README.md](./README.md) and [QUICKSTART.md](./QUICKSTART.md)
