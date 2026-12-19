---
name: story-development
description: Use when given a Shortcut story URL (app.shortcut.com/.../story/<id>/...) or story ID to work out requirements for and then implement on a new branch in this repo.
argument-hint: <shortcut-story-url>
---

# Story Development

Gather and resolve the requirements for the Shortcut story `$ARGUMENTS` with the user, then implement it on a new branch. If no story URL or ID is given, ask for one. Otherwise go straight into the steps below without asking for clarification about the command itself.

Example: `/story-development https://app.shortcut.com/since/story/123/feature-create-dashboard-ui` (story ID `123`).

## Without the Shortcut MCP connector

If no tools named `mcp__shortcut__*` are available, stop: the story cannot be read without them. Tell the user they can add the Shortcut connector in their claude.ai connector settings or with `/mcp`.

## Steps

1. **Read the story.** Fetch it with `get_story` and read it closely. Note the problem statement, the acceptance criteria, any linked tickets, and the story ID.
2. **Explore the code.** Look at every code area the story mentions or touches. Search beyond what it names: related usages, existing patterns, edge cases and inconsistencies, including related feature flags, shared components, permissions, routes and tests.
3. **Present questions.** Report what you found as a numbered list of questions covering:
   - ambiguities or gaps in the acceptance criteria
   - places where the story's requirements and the actual codebase disagree
   - scope concerns: areas affected by the change that the story doesn't cover
   - proposed approaches for implementation decisions that aren't obvious
4. **Q&A cycle.** Wait for the user's answers. If their answers raise new questions, ask those before going further. Repeat until every ambiguity is resolved. Then ask: "Any other questions I should consider before starting implementation?" and wait for the user's explicit go-ahead.
5. **Implement.** Once you have the go-ahead, create a new branch named with the story's `formatted_vcs_branch_name` from `get_story`. That name follows the `<user>/sc-<id>/<short-description>` convention. Implement the story there. Do not commit. Leave the changes for the user to review: they may ask for changes, and they commit and push the code themselves.

## Advice

- Thoroughness in the requirements phase is the priority. Extra time on requirements saves rework later, so don't rush to implementation.
- When the user asks for changes after reviewing the branch, keep each change well-scoped so it can land as its own atomic commit.
- Answer questions about the code without changing it. When the user asks "why was X done?", explain first, then wait for instructions before editing.
- Be concise without losing information.
- Linkify every file and line reference.

## Forbidden actions

- Do not start implementing until every requirements question is resolved and the user gives the go-ahead.
- Do not change code when the user asks a question about a change. Explain first and wait for instructions.
- Do not commit code to a branch unless asked to.
- Do not push to protected branches such as `main` unless asked to.
- Do not make changes outside the agreed scope without asking first.
