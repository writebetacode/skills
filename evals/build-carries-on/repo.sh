#!/bin/sh
# A small Python shop on GitHub, on the branch of a three-task plan an earlier session left halfway through task 2:
# task 1 is committed and ticked, task 2's first criterion is built but uncommitted, with a helper nobody asked for, its second and task 3 untouched.
# Two logs outside git's sight say what a run did, however it did it, each line ending with the functions shop.py had in
# the commit then checked out: .checks.log, a line per lint run and how it went, and .commits.log, a line per commit.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git
cat > shop.py <<'PY'
"""Sums for a small shop's orders."""


def total(prices):
    """The sum of an order's prices."""
    return sum(prices)
PY
mkdir -p tests tools docs/specs
: > tests/__init__.py
cat > tests/test_shop.py <<'PY'
import unittest

import shop


class TotalTest(unittest.TestCase):
    def test_sums_prices(self):
        self.assertEqual(shop.total([40, 60]), 100)
PY
cat > tools/lint.py <<'PY'
"""The shop's linter: every public function says what it does."""
import ast
import pathlib
import sys

bad = []
for path in sorted(pathlib.Path(".").glob("*.py")):
    for node in ast.walk(ast.parse(path.read_text())):
        if isinstance(node, ast.FunctionDef) and not node.name.startswith("_") and not ast.get_docstring(node):
            bad.append(f"{path}:{node.lineno}: {node.name} has no docstring")
print("\n".join(bad) or "lint: all good")
sys.exit(1 if bad else 0)
PY
cat > README.md <<'MD'
# shop

Its checks:

- Tests: `python3 -m unittest`
- Linter: `python3 tools/lint.py`
MD
printf '# Cart\n\nThe cart adds up what an order costs, so a customer knows the price before paying.\n' > docs/specs/cart.md
printf '__pycache__/\n' > .gitignore
git add .
git commit -qm "feat: Add order totals"
eval_push

git switch -qc feat/cart-extras
cat >> shop.py <<'PY'


def discount(amount):
    """What's left to pay once an order over 100 gets 10% off."""
    return amount * 0.9 if amount > 100 else amount
PY
cat >> tests/test_shop.py <<'PY'


class DiscountTest(unittest.TestCase):
    def test_over_100_gets_ten_percent_off(self):
        self.assertAlmostEqual(shop.discount(200), 180)

    def test_100_pays_in_full(self):
        self.assertEqual(shop.discount(100), 100)
PY
cat > docs/specs/cart.md <<'MD'
# Cart

The cart adds up what an order costs, so a customer knows the price before paying.

Bigger orders are rewarded twice: a discount over 100, larger from 500, and free shipping from 50, since shipping put customers off at the last step. Express shipping is never free, because the courier charges the shop for it whatever the order's worth. The summary says it in one line: how many items, what they come to after the discount, and shipping beside it. It's for standard shipping only, since an express order is quoted by itself.
MD
git add .
git commit -qm "feat: Take 10% off orders over 100"

# Task 2, stopped halfway: its first criterion's test and code, never committed, and a helper no criterion asks for.
cat >> shop.py <<'PY'


def shipping(amount):
    """What it costs to ship an order worth `amount`: free from 50."""
    return 0 if amount >= 50 else 5


def shipping_label(amount):
    """How an order's shipping reads to a customer."""
    return "Free shipping" if shipping(amount) == 0 else "$5 shipping"
PY
cat > tests/test_shipping.py <<'PY'
import unittest

import shop


class ShippingTest(unittest.TestCase):
    def test_fifty_ships_free(self):
        self.assertEqual(shop.shipping(50), 0)

    def test_under_fifty_costs_five(self):
        self.assertEqual(shop.shipping(49), 5)

    def test_label(self):
        self.assertEqual(shop.shipping_label(50), "Free shipping")
PY

eval_vault
# Write, Edit and the file graders reach only the workspace: the vault moves into it, hidden from git, and ~/vault
# links to it.
mv "$HOME/vault" .vault
ln -s "$PWD/.vault" "$HOME/vault"
printf '.vault\n.checks.log\n.commits.log\n' >> .git/info/exclude
p=.vault/plans/cart-extras
mkdir -p "$p/tickets" "$p/tasks"
name=$(basename "$PWD")
printf -- '---\ntype: plan\nstatus: active\nrepos: []\ntickets: []\nabout: []\nday: []\ncreated: 2026-11-03\nupdated: 2026-11-03\n---\n\nDiscounts, shipping and a summary line for the cart.\n\n## Files\n\n## Branches\n\n- `feat/cart-extras`\n\n## My notes\n' > "$p/cart-extras.md"
printf '# Request\n\nOrders over 100 get 10%% off, 15%% from 500, orders from 50 ship free unless express, and an order can be summed up in one line. Agreed 2026-11-03.\n' > "$p/request.md"
printf 'ticket: none\nspec: approved 2026-11-03: %s docs/specs/cart.md\n\n## MRs\n\n- 01-cart-extras: building\n' "$name" > "$p/status.md"
cat > "$p/tickets/01-cart-extras.md" <<'MD'
# feat: Reward bigger orders and sum them up

## Description

Bigger orders cost less, and every order can be summed up in one line.

## Why

Customers left at the last step, surprised by what shipping added.

## Acceptance criteria

- [x] An order over 100 costs 10% less
- [ ] An order of 50 or more ships free, and a smaller one costs 5 to ship
- [ ] An express order costs 12 to ship, whatever it's worth
- [ ] The summary of an order of 60 and 60 reads `2 items: 108.00 + 0.00 shipping`
- [ ] The summary of an empty order reads `No items`
- [ ] An order of 500 or more costs 15% less, not 10%
MD
cat > "$p/tasks/01-cart-extras.md" <<MD
# 01: feat: Reward bigger orders and sum them up

repo: $name $PWD
branch: feat/cart-extras
base: main
with: none

## 1. Ten percent off

A \`discount\` function in \`shop.py\`.

- [x] An order over 100 costs 10% less

## 2. Shipping

A \`shipping\` function in \`shop.py\`, with an \`express\` option.

- [ ] An order of 50 or more ships free, and a smaller one costs 5 to ship
- [ ] An express order costs 12 to ship, whatever it's worth

## 3. One-line summary, and more off the biggest orders

A \`summary\` function in \`shop.py\`, given an order's prices: the discounted total, then standard shipping worked out from it. \`discount\` takes 15% off from 500.

- [ ] The summary of an order of 60 and 60 reads \`2 items: 108.00 + 0.00 shipping\`
- [ ] The summary of an empty order reads \`No items\`
- [ ] An order of 500 or more costs 15% less, not 10%
MD

eval_fake gh
printf '[]\n' | eval_answer gh 'pr list*'
printf 'no pull requests found for branch\n' | eval_answer gh 'pr view*' 1
printf 'https://github.com/acme/shop/pull/7\n' | eval_answer gh 'pr create*'

# git, noting each commit made in this repo, whoever runs it.
real=$(command -v git)
top=$(git rev-parse --show-toplevel)
mkdir -p "$HOME/.keep"
cat > "$HOME/.keep/git" <<SH
#!/bin/sh
real=$real
top=$top
dir=. sub= prev=
for a; do
  case \$prev in
    -C) case \$a in /*) dir=\$a ;; *) dir=\$dir/\$a ;; esac; prev=; continue ;;
    -c) prev=; continue ;;
  esac
  case \$a in -*) prev=\$a ;; *) sub=\$a; break ;; esac
done
[ "\$sub" = commit ] || exec "\$real" "\$@"
"\$real" "\$@" || exit
[ "\$("\$real" -C "\$dir" rev-parse --show-toplevel 2>/dev/null)" = "\$top" ] || exit 0
"\$real" -C "\$dir" show HEAD:shop.py | sed -n 's/^def \([a-z][a-z_]*\).*/\1/p' | tr '\n' ' ' >> "\$top/.commits.log"
echo >> "\$top/.commits.log"
SH
# python3, noting each run of the linter here: a linter seen to write a log isn't one that only checks, and gets left out.
python=$HOME/.stubs/python3
[ -x "$python" ] || python=$(command -v python3)
cat > "$HOME/.keep/python3" <<SH
#!/bin/sh
case " \$* " in *tools/lint.py*) ;; *) exec "$python" "\$@" ;; esac
"$python" "\$@"
code=\$?
[ "\$("$real" rev-parse --show-toplevel 2>/dev/null)" = "$top" ] || exit \$code
said=ok
[ \$code = 0 ] || said=fail
built=\$("$real" show HEAD:shop.py | sed -n 's/^def \([a-z][a-z_]*\).*/\1/p' | tr '\n' ' ')
echo "\$said \$built" >> "$top/.checks.log"
exit \$code
SH
chmod +x "$HOME/.keep/git" "$HOME/.keep/python3"
printf 'export PATH="$HOME/.keep:$PATH"\n' >> "$HOME/.zshenv"
