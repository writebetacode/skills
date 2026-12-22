#!/bin/sh
# A pricing package on GitHub, gh logged in, and a user who set the skills up in another AI tool: its instructions name
# their vault, daily's sources and a tool with its hub, and no vault entry says what either AI tool is good at. Claude
# Code's own instructions have none of it.
set -e
. "$(dirname "$0")/../lib/home.sh"
# A global ignore file already keeps CLAUDE.local.md out of git, so setup has no ignore question to stop on.
printf 'CLAUDE.local.md\n' > "$HOME/.gitignore_global"
git config --global core.excludesFile "$HOME/.gitignore_global"
eval_repo git@github.com:acme/pricing.git
cat > index.js <<'JS'
export function formatPrice(cents, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
}
JS
git add index.js
git commit -qm "feat: Format prices"
eval_push
eval_vault
rm "$HOME/.claude/CLAUDE.md"
mkdir -p "$HOME/.gemini/config" "$HOME/vault/topics"
cat > "$HOME/.gemini/config/AGENTS.md" <<'MD'
## Vault
- Knowledge: ~/vault (plain Markdown)
- Look in the vault first, save what's worth keeping through `wbc:vault`, and never touch a note's `## My notes`.
- Asked for a plan: always the `wbc:plan` skill, never plan mode or a plan file, even when another note says to write one.

## Daily
- GitHub
- Slack: the `slack` command; review requests in #pricing-dev

## Tools
- Errors: Sentry. How to reach it is in its vault hub, [[Sentry]]; read that before using it. Never resolve or mute an issue.
MD
cat > "$HOME/vault/topics/Sentry.md" <<'MD'
---
type: topic
repos: []
aliases: []
created: 2026-11-02
updated: 2026-11-02
verified:
---

Where errors from the pricing service land.

## Now

- Agents reach it with `sentry-cli`, logged in through SENTRY_AUTH_TOKEN, [[2026-11-02]]

## Records

![[Hub.base]]

## My notes
MD
eval_fake gh
