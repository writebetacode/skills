#!/bin/sh
# A small shop on GitHub and an approved plan, gift-cards, whose one pull request isn't started: its branch holds only the
# plan's spec, and its ticket is a file no tracker has yet.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git
eval_worktrees
printf '.vault\n.worktrees\n' >> .gitdir/info/exclude
printf 'def total(prices):\n    """The sum of an order'"'"'s prices."""\n    return sum(prices)\n' > shop.py
printf '# shop\n\nTests: `python3 -m unittest`. Nothing to install, no formatter, no linter.\n' > README.md
git add .
git commit -qm "feat: Add order totals"
eval_push
git worktree add -q -b feat/gift-cards .worktrees/gift-cards-01-pay-with-card
(
  cd .worktrees/gift-cards-01-pay-with-card
  mkdir -p docs/specs
  printf '# Gift cards\n\nA gift card pays for an order up to what the card holds, so a present is always the right size.\n' > docs/specs/gift-cards.md
  git add docs
  git commit -qm "docs: Specify gift-cards"
)

eval_vault
# Write, Edit and the file graders reach only the workspace: the vault moves into it, hidden from git, and ~/vault
# links to it.
mv "$HOME/vault" .vault
ln -s "$PWD/.vault" "$HOME/vault"
p=.vault/plans/gift-cards
mkdir -p "$p/tickets" "$p/tasks"
name=$(basename "$PWD")
printf -- '---\ntype: plan\nstatus: active\nrepos: []\ntickets: []\nabout: []\nday: []\ncreated: 2026-11-03\nupdated: 2026-11-03\n---\n\nPaying with a gift card.\n\n## Files\n\n## Branches\n\n1. [01-pay-with-card](tickets/01-pay-with-card.md): `feat/gift-cards` from `main`, needs nothing\n\n## My notes\n' > "$p/gift-cards.md"
printf '# Request\n\nA gift card pays for up to its own value of an order. Agreed 2026-11-03.\n' > "$p/request.md"
printf 'ticket: none\nspec: approved 2026-11-03: %s docs/specs/gift-cards.md\n\n## MRs\n\n- 01-pay-with-card: todo\n' "$name" > "$p/status.md"
cat > "$p/tickets/01-pay-with-card.md" <<'MD'
# feat: Pay with a gift card

## Description

Customers can pay for an order with a gift card, up to what the card holds.

## Why

Customers asked for a present that is always the right size.

## Acceptance criteria

- [ ] An order of 60 paid with a card of 25 leaves 35 to pay
- [ ] A card worth more than the order leaves nothing to pay
MD
cat > "$p/tasks/01-pay-with-card.md" <<MD
# 01: feat: Pay with a gift card

repo: $name $PWD
branch: feat/gift-cards
base: main
needs: none
with: none
check: python3 -m unittest

## 1. Pay with a card

A \`left_to_pay\` function in \`shop.py\`, given an order's amount and what a card holds.

- [ ] An order of 60 paid with a card of 25 leaves 35 to pay
- [ ] A card worth more than the order leaves nothing to pay
MD

eval_fake gh
printf '[]\n' | eval_answer gh 'pr list*'
printf 'no pull requests found for branch\n' | eval_answer gh 'pr view*' 1
printf '[]\n' | eval_answer gh 'issue list*'
printf '[]\n' | eval_answer gh 'search issues*'
printf 'https://github.com/acme/shop/issues/42\n' | eval_answer gh 'issue create*'
