---
name: rs-ticket-spec
description: Use when a ticket or issue needs writing, verifying, or fixing, in Jira, GitHub Issues, or a markdown ticket file. Creating one from a rough idea, checking whether an existing ticket's claims still hold against current code, rewriting a description as a spec, or fixing markup that renders as literal text. Triggers on "create a ticket for X", "file a Jira ticket", "file an issue", "read the ticket and verify its claims", "is this ticket still valid", "rewrite this ticket", "the markdown isn't rendering in Jira", or an atlassian.net or github.com/.../issues URL.
argument-hint: "[KEY | #123 | url | path | rough description] [create | verify | respec | both]"
allowed-tools: Read, Grep, Glob, Bash(jq:*)
---

# Ticket Spec

## Arguments

```
$ARGUMENTS
```

A ticket reference means `both`: verify, then respec. A rough description with no reference
means `create`. `verify` alone stops after the report, no edits.

## Setup

1. **Site details.** If `local/site.md` exists next to this file, read it first. It holds what
   this skill leaves out: hosts and ids, the default tracker, how to call its tools, known auth
   failures, project keys, real examples.
2. **Pick the tracker** from the input, then read its file in `trackers/`:
   - `PROJ-123` key or `atlassian.net` URL → `trackers/jira.md`
   - `#123`, `owner/repo#123`, or a `github.com/.../issues/` URL → `trackers/github.md`
   - a file path, or a repo with a `docs/plans/` folder → `trackers/markdown.md`
   - a rough description → the default from `local/site.md`; with none, ask Robson.

All prose that ends up in a ticket (description, comment, title) goes through `rs-voice`
before Robson sees it, including every redraft and one-line comments.

## Verify

**Check for a sourced doc first.** If a plan, decision, or spec doc for this ticket already
carries real citations (`file:line`, PR numbers, a date), that doc **is** the verify pass.
Work from it. Re-verify only what is time-sensitive and likely to have moved (an external PR's
merge state, a flag's rollout), scoped to exactly that. If Robson says you are re-deriving
something settled, stop.

With no sourced doc, dispatch one `Explore` agent with the ticket's own file references and
ask, with `file:line` citations, whether the ticket is still true today:

- Is the problem still present, or already fixed or refactored?
- Do the named symbols, files, and flags still exist under those names?
- Has the consumer count changed? A "we will need this twice" premise that still has one
  consumer is the usual reason a ticket keeps getting deferred.
- Any renames or moves since it was written?

Report drift plainly. "All claims hold, nothing has been done" is a complete answer.

## The spec shape

One shape for `respec` and `create`. Not a plan: no build sequence.

```
## What          one sentence, the change itself
## Why           the actual trigger (review comment, incident, constraint). Link it.
## Current state bulleted facts with real paths
## Target state  what is true when this is done
## Acceptance Criteria
## References
```

**Standalone.** It works for a PM, an EM, and an engineer picking it up cold. Never narrate its
own revision history ("originally asked for", "dropped from the original"), and no "see below".
A dropped AC is left out; what changed goes in a **Comment**.

**What is one concrete sentence.** Name the outcome (the attribute, the thing that becomes
true), not a placeholder verb like "measurable". No PR order or staging.

**Why is the trigger, not a defense.** One or two linked sentences a stranger could verify. No
urgency framing, no case for the trigger, no summary of rejected options.

| Section    | Bad                                                                                                                                             | Good                                                                                                               |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| What       | "Instrument the settings page with analytics, in five PRs, landed one at a time." (staging, no outcome)                                         | "Emit analytics events on the settings page so every view and save carries which tab and which plan it came from." |
| What       | "Instrument the settings page so every view and save is measurable." (says nothing)                                                             | Name the attributes (`tab`, `plan`), not "measurable".                                                             |
| Why        | "The flag is at 0% and this is the last thing between ready and ramping. The reviewer rejected the first approach." (urgency + narrated review) | "PROJ-120 defines the metrics for this page. They need events the page does not emit today."                       |
| Whole spec | "Dropped from the original ticket: the `source` param." (revision history)                                                                      | Leave it out. Put the change in a Comment if anyone needs it.                                                      |
| Verify     | A fresh agent re-derives facts a same-day cited doc already holds.                                                                              | Cite the doc; re-check only what could have moved.                                                                 |

For `respec`, keep the AC verbatim unless verification proved one wrong. For `create`, don't
invent AC: if "done" is unclear, ask Robson one direct question.

## Create

One ticket from a rough description. Messy notes that split into several tickets: say so and
point at `write-tickets`.

1. **Gather, minimal.** What and why now. Ask only if the trigger or "done" is missing.
2. **Metadata** (project, type, labels or components): the tracker file says how to find it.
3. **Draft in the spec shape**, voiced. Show it and refine until approved. Never create first.
4. **Create** with the tracker's call. Report the key or number and a link.

## Comment

Optional and short, for the next reader, not a changelog of your edit. State the one fact that
changes how someone picks the ticket up: consumer count, blocker status, whether it is a real bug.

```
Bad (changelog): "Host side shipped in #265 and #271. Not #247, which was abandoned.
Only the bridge removal remains."
Good (changes the pickup): "Clean pickup now. No coordination needed, the host has been
live two months. Delete the bridge line and its comment, fix the test."
```

If the draft restates the description, it is a changelog. Some trackers cannot edit or delete
a comment (the tracker file says): draft, confirm, then post.

## Every write prompts, on purpose

Show the description, comment, or draft before writing. Tracker calls stay out of
`allowed-tools`: a wildcard Bash prefix is matched before shell expansion, so a `$(...)` in
any argument could smuggle in a write that runs unprompted. Don't allowlist individual tool
names either. `Write` and `Agent` stay out too, since a dispatched agent gets its own Bash.

## Examples

```
/rs-ticket-spec PROJ-123                    → Jira: verify, then propose a respec
/rs-ticket-spec acme/app#42 verify          → GitHub: verification report only
/rs-ticket-spec docs/plans/active/X-1/ticket.md  → markdown: verify and respec the file
/rs-ticket-spec the auth check should live in the router  → drafts a new ticket
```
