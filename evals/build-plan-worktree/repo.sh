#!/bin/sh
# A small shop on GitHub, on the user's own branch with uncommitted work, and an approved one-task plan, gift-cards, not
# started. Its spec still has a line the task makes untrue.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git
eval_worktrees
printf '.vault\n' >> .gitdir/info/exclude
cat > shop.py <<'PY'
"""Sums for a small shop's orders."""


def total(prices):
    """The sum of an order's prices."""
    return sum(prices)
PY
mkdir tests
: > tests/__init__.py
cat > tests/test_shop.py <<'PY'
import unittest

import shop


class TotalTest(unittest.TestCase):
    def test_sums_prices(self):
        self.assertEqual(shop.total([40, 60]), 100)
PY
printf '# shop\n\nTests: `python3 -m unittest`. Nothing to install, no formatter, no linter.\n' > README.md
printf '__pycache__/\n' > .gitignore
git add .
git commit -qm "feat: Add order totals"
eval_push
git switch -qc feat/gift-cards
mkdir -p docs/specs
printf '# Gift cards\n\nA gift card pays for an order up to what the card holds, so nobody loses what they were given. What the order costs past that is paid as usual.\n\nFor now a card is only something to give: the shop has no way to pay with one yet.\n' > docs/specs/gift-cards.md
git add docs
git commit -qm "docs: Specify gift-cards"
git switch -q main
git switch -qc fix/rounding
sed -i.bak 's/return sum(prices)/return round(sum(prices), 2)/' shop.py
rm shop.py.bak

eval_vault
mv "$HOME/vault" .vault
ln -s "$PWD/.vault" "$HOME/vault"
p=.vault/plans/gift-cards
mkdir -p "$p/tickets" "$p/tasks"
name=$(basename "$PWD")
printf -- '---\ntype: plan\nstatus: active\nrepos: []\ntickets: []\nabout: []\nday: []\ncreated: 2026-11-03\nupdated: 2026-11-03\n---\n\nPaying with a gift card.\n\n## Files\n\n## Branches\n\n- `feat/gift-cards`\n\n## My notes\n' > "$p/gift-cards.md"
printf '# Request\n\nA gift card pays for up to its own value of an order. Agreed 2026-11-03.\n' > "$p/request.md"
printf 'ticket: none\nspec: approved 2026-11-03: %s docs/specs/gift-cards.md\n\n## MRs\n\n- 01-gift-cards: todo\n' "$name" > "$p/status.md"
printf '# feat: Pay with a gift card\n\n## Description\n\nA gift card takes its value off an order.\n\n## Why\n\nCustomers asked for a present that is always the right size.\n\n## Acceptance criteria\n\n- [ ] An order of 60 paid with a card of 25 leaves 35 to pay\n- [ ] An order of 20 paid with a card of 25 leaves 0 to pay\n' > "$p/tickets/01-gift-cards.md"
printf '# 01: feat: Pay with a gift card\n\nrepo: %s %s\nbranch: feat/gift-cards\nbase: main\nwith: none\n\n## 1. Pay with a card\n\nA `left_to_pay(amount, card)` function in `shop.py`.\n\n- [ ] An order of 60 paid with a card of 25 leaves 35 to pay\n- [ ] An order of 20 paid with a card of 25 leaves 0 to pay\n' "$name" "$PWD" > "$p/tasks/01-gift-cards.md"

eval_fake gh
printf '[]\n' | eval_answer gh 'pr list*'
printf 'no pull requests found for branch\n' | eval_answer gh 'pr view*' 1
