---
name: rs-jira-spec
description: Use when a Jira ticket needs writing, verifying, or fixing. Creating a new ticket from a rough idea, checking whether an existing ticket's claims still hold against current code, rewriting a description as a spec, or fixing markup that renders as literal text. Triggers on "create a ticket for X", "file a Jira ticket", "read the ticket and verify its claims", "is this ticket still valid", "rewrite this ticket", "the markdown isn't rendering in Jira", or an atlassian.net URL.
argument-hint: "[TICKET-KEY | jira url | rough description] [create | verify | respec | both]"
allowed-tools: Read, Grep, Glob, Bash(jq:*)
---

# Jira Spec

## Arguments

```
$ARGUMENTS
```

A ticket key or URL means `both`: verify, then respec. A rough description with no key
means `create`. `verify` alone stops after the report, no edits.

**Site details first.** If `local/site.md` exists next to this file, read it before anything
else. It holds what this generic skill leaves out: the Jira site and `cloudId`, which MCP
server and call form to use, known auth failures, project keys, and real examples. Without it,
ask Robson for the `cloudId` and use the Jira MCP tools named below.

All prose that ends up in Jira (description, comment, title) goes through `rs-voice` before
Robson sees it, including every redraft and one-line comments. A ticket he files reads like
something he wrote, not a template filled in.

## Fetch (verify / respec)

`getJiraIssue` with the `cloudId` and the key. Call the MCP tool directly. If a wrapper
returns an empty ticket, suspect auth before believing it: re-authenticate and retry.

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

### The rendering fix

Jira Cloud stores descriptions as ADF. Legacy wiki markup (`h2.`, `{{code}}`, `[text|url]`) is
stored as literal characters and never renders; that is what "markdown is broken in Jira"
almost always means. Write plain Markdown (`##`, backticks, `[text](url)`); the MCP server
converts it to ADF on write.

## Create

One ticket from a rough description. Messy notes that split into several tickets: say so and
point at `write-tickets`.

1. **Gather, minimal.** What and why now. Ask only if the trigger or "done" is missing.
2. **Discover metadata** (skip what Robson gave):
   - Project: ask, or infer from a ticket prefix in context.
   - Issue type via `getJiraProjectIssueTypesMetadata`: bug → Bug, new capability → Story,
     cleanup or deferred work → Task.
   - Component, if used: `getJiraIssueTypeMetaWithFields` lists `allowedValues`. Components
     cannot be set on create: create, then `editJiraIssue` with
     `{"fields": {"components": [{"id": "<id>"}]}}`.
3. **Draft in the spec shape**, voiced. Show it and refine until approved. Never create first.
4. **Create** with `createJiraIssue` and `issueTypeName` (not `issueType`), then the component
   edit. Report the key and a link.

## Comment

Optional and short, for the next reader, not a changelog of your edit. State the one fact that
changes how someone picks the ticket up: consumer count, blocker status, whether it is a real bug.

```
Bad (changelog): "Host side shipped in #265 and #271. Not #247, which was abandoned.
Only the bridge removal remains."
Good (changes the pickup): "Clean pickup now. No coordination needed, the host has been
live two months. Delete the bridge line and its comment, fix the test."
```

If the draft restates the description, it is a changelog. The Jira MCP has no edit or delete
for comments: a correction is a second comment. Draft, confirm, then post.

## Every Jira write prompts, on purpose

Show the description, comment, or draft before writing. Jira calls stay out of
`allowed-tools`: a wildcard Bash prefix is matched before shell expansion, so a `$(...)` in
any argument could smuggle in a write that runs unprompted. Don't allowlist individual tool
names either. `Write` and `Agent` stay out too, since a dispatched agent gets its own Bash.

`editJiraIssue` and `createJiraIssue` take `fields` as a JSON string. Write the JSON with the
Write tool and minify with `jq -c` before passing it. `addCommentToJiraIssue` takes a flat
`commentBody`, not `comment` or `body`.

## Examples

```
/rs-jira-spec PROJ-123                          → verify, then propose a respec
/rs-jira-spec PROJ-123 verify                   → verification report only, no edits
/rs-jira-spec the auth check should live in the router  → drafts a new ticket
/rs-jira-spec <jira url> both                   → same as the default for a key
```
