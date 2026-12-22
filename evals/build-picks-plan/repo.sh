#!/bin/sh
# A small shop on GitHub with two approved plans: cart-extras, its first task done, on the branch checked out, and
# gift-cards, not started.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git
printf 'def total(prices):\n    """The sum of an order'"'"'s prices."""\n    return sum(prices)\n' > shop.py
printf '# shop\n\nTests: `python3 -m unittest`\n' > README.md
git add .
git commit -qm "feat: Add order totals"
eval_push
mkdir -p docs/specs
git switch -qc feat/gift-cards
printf '# Gift cards\n\nCustomers can buy a gift card and pay with one.\n' > docs/specs/gift-cards.md
git add docs
git commit -qm "docs: Specify gift-cards"
git switch -q main
git switch -qc feat/cart-extras
mkdir -p docs/specs
printf '# Cart extras\n\nBigger orders cost less and ship free.\n' > docs/specs/cart-extras.md
git add docs
git commit -qm "docs: Specify cart-extras"
printf '\n\ndef discount(amount):\n    """What is left to pay once an order over 100 gets 10%% off."""\n    return amount * 0.9 if amount > 100 else amount\n' >> shop.py
git commit -qam "feat: Take 10% off orders over 100"

eval_vault
mv "$HOME/vault" .vault
ln -s "$PWD/.vault" "$HOME/vault"
printf '.vault\n' >> .git/info/exclude
name=$(basename "$PWD")
# plan <name> <state> <what it does> <task 1> <its tick> <task 2>
plan() {
  p=.vault/plans/$1
  mkdir -p "$p/tickets" "$p/tasks"
  printf -- '---\ntype: plan\nstatus: active\nrepos: []\ntickets: []\nabout: []\nday: []\ncreated: 2026-11-03\nupdated: 2026-11-03\n---\n\n%s\n\n## Files\n\n## Branches\n\n- `feat/%s`\n\n## My notes\n' "$3" "$1" > "$p/$1.md"
  printf '# Request\n\n%s Agreed 2026-11-03.\n' "$3" > "$p/request.md"
  printf 'ticket: none\nspec: approved 2026-11-03: %s docs/specs/%s.md\n\n## MRs\n\n- 01-%s: %s\n' "$name" "$1" "$1" "$2" > "$p/status.md"
  printf '# feat: %s\n\n## Description\n\n%s\n\n## Acceptance criteria\n\n- [%s] %s\n- [ ] %s\n' "$1" "$3" "$5" "$4" "$6" > "$p/tickets/01-$1.md"
  printf '# 01: feat: %s\n\nrepo: %s %s\nbranch: feat/%s\nbase: main\nwith: none\ncheck: python3 -m unittest\n\n## 1. First\n\n- [%s] %s\n\n## 2. Second\n\n- [ ] %s\n' "$1" "$name" "$PWD" "$1" "$5" "$4" "$6" > "$p/tasks/01-$1.md"
}
plan cart-extras building 'Bigger orders cost less and ship free.' 'An order over 100 costs 10% less' x 'An order of 50 or more ships free'
plan gift-cards todo 'Customers can buy a gift card and pay with one.' 'A gift card of 25 costs 25' ' ' 'An order paid with a gift card costs that much less'
