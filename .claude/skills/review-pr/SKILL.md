---
name: review-pr
description: Use when asked to code review a branch or pull request in this repo against main, especially a Shortcut-named branch like `<user>/sc-<id>/<short-description>`.
argument-hint: <branch-name>
---

# Review PR

Code review the branch `$ARGUMENTS` against `main` according to the **Reviews** policy in [CONTRIBUTING.md](../../../CONTRIBUTING.md). If no branch is given, review the current branch. Go straight into the review without asking for clarification.

Branches follow the Shortcut-generated `<user>/sc-<id>/<short-description>` convention, e.g. `samuelgraham2060/sc-31/feature-create-reusable-table-component`.

## Identify the Shortcut story

The story ID is usually in the branch name: `sc-31` → story `31`. Take it from there when it is present.

## With the Shortcut MCP connector

When tools named `mcp__shortcut__*` are available:

1. Fetch the story with `get_story` and read its description and acceptance criteria **before** reading the diff. That way the review is framed by the intended behavior instead of worked backwards from the code.
2. Do the code-quality review.
3. Say explicitly whether the branch fulfills the story:
   - which acceptance criteria are covered
   - which are missing or only partly addressed
   - any work in the diff that falls outside the story's scope

## Without the Shortcut MCP connector

Review from the code alone. In the review output, say that the review would be better informed with access to the story, because it could not check whether the acceptance criteria are met. Tell the user they can add the Shortcut connector in their claude.ai connector settings or with `/mcp`.
