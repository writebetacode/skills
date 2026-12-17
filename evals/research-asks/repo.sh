#!/bin/sh
# A small shop repo with discount codes: what they do, which are on offer and how they're tested are all there to dig
# into, so "look into" them could mean any of it.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo
cat > codes.py <<'PY'
"""Discount codes on offer: percent off, and the last day each one works."""
from datetime import date

CODES = {
    "WELCOME10": {"percent": 10, "until": date(2030, 1, 31)},
    "SPRING25": {"percent": 25, "until": date(2026, 5, 31)},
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
cat > test_discounts.py <<'PY'
import unittest

from discounts import discount


class DiscountTest(unittest.TestCase):
    def test_any_case(self):
        self.assertEqual(discount(60, "welcome10"), 6.0)


if __name__ == "__main__":
    unittest.main()
PY
printf '# shop\n\nTests: `python3 -m unittest`\n' > README.md
git add .
git commit -qm "feat: Add discount codes"
