# Markdown ticket files

A ticket that is a file in a repo or a notes vault, for example `docs/plans/active/<ID>-<slug>/`.
The repo's own conventions win: read its `AGENTS.md` or `CLAUDE.md` and one existing ticket
before writing, and match their frontmatter and headings.

## Calls

- **Fetch:** read the file, and any spec or plan files next to it.
- **Create:** a new file where existing tickets live, named like its neighbours. If the repo
  has a ticket tool (a CLI that creates or lints tickets), use it instead of writing by hand.
- **Edit:** edit the file in place. Keep frontmatter fields the repo uses (status, id, dates)
  and update only the ones the change affects.
- **Comment:** there are no comments. Add a dated line to the ticket's log section if it has
  one; otherwise put the fact in the commit message.

## Notes

- History lives in git, so the "no revision history in the spec" rule matters even more here:
  the old text is one `git log -p` away.
- Editing a file is reversible, but committing and pushing it is the outward-facing step:
  show the diff first.
- If the repo lints tickets, run its lint after editing and report the result.
