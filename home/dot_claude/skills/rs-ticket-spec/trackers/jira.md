# Jira

Through the Atlassian MCP tools. Every call needs the site's `cloudId` (from `local/site.md`,
or ask Robson). How to call the server on this machine is in `local/site.md` too.

## Calls

- **Fetch:** `getJiraIssue` with `cloudId` and `issueIdOrKey`. Call the tool directly. If a
  wrapper returns an empty ticket, suspect auth before believing it: re-authenticate, retry.
- **Create:** `createJiraIssue` with `issueTypeName` (not `issueType`).
- **Edit:** `editJiraIssue`. `fields` (or `additional_fields`) is a JSON string: write the JSON
  with the Write tool, minify with `jq -c`, pass it as one argument.
- **Comment:** `addCommentToJiraIssue` takes a flat `commentBody`, not `comment` or `body`.
  There is no edit or delete for comments: a correction is a second comment.

## Metadata

- Project: ask, or infer from a ticket prefix in context.
- Issue type via `getJiraProjectIssueTypesMetadata`: bug → Bug, new capability → Story,
  cleanup or deferred work → Task.
- Components, if the project uses them: `getJiraIssueTypeMetaWithFields` lists `allowedValues`.
  They cannot be set on create: create, then `editJiraIssue` with
  `{"fields": {"components": [{"id": "<id>"}]}}`.

## Rendering

Jira Cloud stores descriptions as ADF. Legacy wiki markup (`h2.`, `{{code}}`, `[text|url]`) is
stored as literal characters and never renders; that is what "markdown is broken in Jira"
almost always means. Write plain Markdown (`##`, backticks, `[text](url)`); the MCP server
converts it to ADF on write.
