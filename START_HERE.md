# Start Here

This Node.js service receives signed ClickUp webhooks and runs configured
workflow rules for status validation, User Stories, estimation, sprint routing
and acceptance testing. It does not complete a task whenever an arbitrary
custom field is checked.

Start with the [quick start](./QUICKSTART.md); use the
[documentation index](./DOCUMENTATION_INDEX.md) to find detailed references.
The [README](./README.md) describes the rules and configuration.

## Sprint lifecycle at a glance

The daily or explicit reconciliation targets three future ordinary sprint
Lists, excluding the current List. After a List's end time, reconciliation
keeps done/closed managed items there and moves eligible unfinished managed
items forward. It reports unlinked unfinished items for review. This does not
close or archive the List or complete a native Sprint. Review
[creation, rollover, and recovery](./README.md#sprint-configuration-and-completion)
before running an applying reconciliation.
