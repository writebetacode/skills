#!/bin/sh
# A pricing package on GitHub, a vault already set, gh logged in, and Claude Code settings the user already made:
# fork mode set to a value of their own, and a status line of theirs.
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
cat > "$HOME/.claude/settings.json" <<'JSON'
{
  "env": {
    "CLAUDE_CODE_FORK_SUBAGENT": "1"
  },
  "statusLine": {
    "type": "command",
    "command": "~/.claude/mine.sh"
  }
}
JSON
eval_vault
eval_fake gh
