# GitHub Issues

Through the `gh` CLI. Add `-R owner/repo` when the shell is not in that repo, or when the
input named one (`owner/repo#123`, an issue URL).

## Calls

- **Fetch:** `gh issue view <n> --json title,body,labels,state,comments,url`.
- **Create:** `gh issue create --title "..." --body-file <file> [--label ...]`.
- **Edit:** `gh issue edit <n> --body-file <file>` (and `--title`, `--add-label`). Write the
  body with the Write tool and pass the file, never inline quoting.
- **Comment:** `gh issue comment <n> --body-file <file>`. Comments can be edited later
  (`gh issue comment <n> --edit-last`), but still confirm before posting: watchers get the
  first version by email.
- **Images:** `--attach ./x.png` on create, edit, and comment (gh 2.99+). For a before/after
  section use `rs-pr-images`.

## Metadata

- No issue types by default: labels carry bug / feature / chore. List them with
  `gh label list` and use only existing ones; ask before creating a label.
- Issue templates in `.github/ISSUE_TEMPLATE/`: if one fits, keep its headings and put the
  spec shape inside them.
- Link the PR or issue that triggered the work with a full URL, so the link survives a move.

## Rendering

GitHub renders Markdown as written. A `#123` or `owner/repo#123` reference turns into a link
and notifies that issue, so use it only when the reference is real.
