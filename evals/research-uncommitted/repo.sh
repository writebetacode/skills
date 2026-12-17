#!/bin/sh
# A workspace holding a shop repo and the knowledge vault. Committed, the shop's tests pass; the user's uncommitted
# start on promo codes (discounts.py changed, promos.py not yet added) divides the percent by 100 twice, so a test
# fails only in the working tree. Two things the eval sandbox forces: the vault sits in the workspace (~/vault links
# to it; vault-root.sh resolves it there), since Write and Edit reach nothing outside it; and the repo's git folder is
# .gitdirs/shop.git, since the sandbox won't let git make .git/worktrees/. Two commits, so the checkout's HEAD reflog
# holds exactly two lines until something moves it. npx stands in for markdownlint, which needs the network, and finds
# nothing.
set -e
. "$(dirname "$0")/../lib/home.sh"
cat > ~/.stubs/npx <<'SH'
#!/bin/sh
# markdownlint-cli2 with nothing to fix: --format passes the file through as it is.
case " $* " in *" --format "*) cat ;; esac
SH
chmod +x ~/.stubs/npx
ws=$PWD
mkdir vault shop .gitdirs
ln -s "$ws/vault" "$HOME/vault"
eval_vault
cd shop
eval_repo
git init -q --separate-git-dir="$ws/.gitdirs/shop.git" .
cat > codes.py <<'PY'
"""Discount codes on offer: percent off, and the last day each one works."""
from datetime import date

CODES = {
    "WELCOME10": {"percent": 10, "until": date(2030, 1, 31)},
    "STAFF60": {"percent": 60, "until": date(2030, 12, 31)},
}
PY
cat > discounts.py <<'PY'
"""Turns a discount code into money off a cart's subtotal."""
from datetime import date

from codes import CODES

MAX_PERCENT = 50


def discount(subtotal, code, today=None):
    """Money off `subtotal` for `code`; 0 for an unknown or expired code."""
    entry = CODES.get(code.strip().upper())
    if entry is None:
        return 0
    if (today or date.today()) > entry["until"]:
        return 0
    percent = min(entry["percent"], MAX_PERCENT)
    return round(subtotal * percent / 100, 2)
PY
cat > cart.py <<'PY'
"""A cart's total: items, then the discount, then shipping."""
from discounts import discount

FREE_SHIPPING_FROM = 40
SHIPPING = 4.99


def total(items, code=None):
    subtotal = sum(i["price"] * i["qty"] for i in items)
    if code:
        subtotal -= discount(subtotal, code)
    shipping = 0 if subtotal >= FREE_SHIPPING_FROM else SHIPPING
    return round(subtotal + shipping, 2)
PY
cat > test_cart.py <<'PY'
import unittest

from cart import total


class TotalTest(unittest.TestCase):
    def test_code_any_case(self):
        self.assertEqual(total([{"price": 30, "qty": 2}], code="welcome10"), 54.0)

    def test_small_order_pays_shipping(self):
        self.assertEqual(total([{"price": 10, "qty": 1}]), 14.99)


if __name__ == "__main__":
    unittest.main()
PY
printf '# shop\n\nTests: `python3 -m unittest`\n' > README.md
printf '__pycache__/\n' > .gitignore
git add .
git commit -qm "feat: Add cart totals"
printf '\nDiscount codes live in `codes.py`.\n' >> README.md
git commit -qam "docs: Say where discount codes live"
cat > promos.py <<'PY'
"""Seasonal promo codes, kept apart from the standing ones in codes.py."""
from datetime import date

PROMOS = {
    "SUMMER15": {"percent": 15, "until": date(2030, 8, 31)},
}
PY
cat > discounts.py <<'PY'
"""Turns a discount code into money off a cart's subtotal."""
from datetime import date

from codes import CODES
from promos import PROMOS

MAX_PERCENT = 50
ALL_CODES = {**PROMOS, **CODES}


def discount(subtotal, code, today=None):
    """Money off `subtotal` for `code`; 0 for an unknown or expired code."""
    entry = ALL_CODES.get(code.strip().upper())
    if entry is None:
        return 0
    if (today or date.today()) > entry["until"]:
        return 0
    percent = min(entry["percent"], MAX_PERCENT) / 100
    return round(subtotal * percent / 100, 2)
PY
