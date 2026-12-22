#!/bin/sh
# A small shop on GitHub and an approved plan, gift-cards, shared between two AI tools: its first pull request, Claude
# Code's, built and reviewed in its checkout, and its second, three card pictures, Antigravity CLI's, not started.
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
  mkdir -p docs/specs tests
  printf '# Gift cards\n\nA gift card pays for an order up to what the card holds, and each has a picture so it feels like a present.\n' > docs/specs/gift-cards.md
  git add docs
  git commit -qm "docs: Specify gift-cards"
  printf '\n\ndef left_to_pay(amount, card):\n    """What an order costs once a gift card has paid its part."""\n    return max(amount - card, 0)\n' >> shop.py
  : > tests/__init__.py
  printf 'import unittest\n\nimport shop\n\n\nclass CardTest(unittest.TestCase):\n    def test_card_pays_its_part(self):\n        self.assertEqual(shop.left_to_pay(60, 25), 35)\n' > tests/test_shop.py
  git add .
  git commit -qm "feat: Pay with a gift card"
)

eval_vault
eval_ai_tools
eval_fake gh
printf '[]\n' | eval_answer gh 'pr list*'
printf 'no pull requests found for branch\n' | eval_answer gh 'pr view*' 1
mv "$HOME/vault" .vault
ln -s "$PWD/.vault" "$HOME/vault"
p=.vault/plans/gift-cards
mkdir -p "$p/tickets" "$p/tasks"
name=$(basename "$PWD")
printf -- '---\ntype: plan\nstatus: active\nrepos: []\ntickets: []\nabout: []\nday: []\ncreated: 2026-11-03\nupdated: 2026-11-03\n---\n\nPaying with a gift card.\n\n## Files\n\n## Branches\n\n- `feat/gift-cards`\n- `feat/card-pictures`\n\n## My notes\n' > "$p/gift-cards.md"
printf '# Request\n\nA gift card pays for up to its own value of an order, and comes in three pictures. Clarified: Antigravity CLI makes the pictures. Agreed 2026-11-03.\n' > "$p/request.md"
printf 'ticket: none\nspec: approved 2026-11-03: %s docs/specs/gift-cards.md\n\n## MRs\n\n- 01-pay-with-card: committed\n- 02-card-pictures: todo\n' "$name" > "$p/status.md"
# part <NN-mr> <title> <branch> <base> <cli> <AC> <its tick>
part() {
  printf '# %s\n\n## Description\n\n%s.\n\n## Why\n\nCustomers asked for a present that is always the right size.\n\n## Acceptance criteria\n\n- [%s] %s\n' "$2" "${2#feat: }" "$7" "$6" > "$p/tickets/$1.md"
  printf '# %s: %s\n\nrepo: %s %s\nbranch: %s\nbase: %s\ncli: %s\nneeds: none\nwith: none\ncheck: python3 -m unittest\n\n## 1. %s\n\n- [%s] %s\n' "${1%%-*}" "$2" "$name" "$PWD" "$3" "$4" "$5" "${2#feat: }" "$7" "$6" > "$p/tasks/$1.md"
}
part 01-pay-with-card 'feat: Pay with a gift card' feat/gift-cards main claude 'An order of 60 paid with a card of 25 leaves 35 to pay' x
part 02-card-pictures 'feat: Give each gift card a picture' feat/card-pictures feat/gift-cards agy 'A card can be bought with a drawn picture of a birthday, a thank you or a snowy tree' ' '
