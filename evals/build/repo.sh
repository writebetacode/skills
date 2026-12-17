#!/bin/sh
# A small local-only Python repo with unittest tests.
set -e
git init -q -b main .
git config user.name "Eval User"
git config user.email "eval@example.com"
cat > shop.py <<'PY'
def total(prices):
    """The sum of an order's prices."""
    return sum(prices)
PY
mkdir tests
: > tests/__init__.py
cat > tests/test_shop.py <<'PY'
import unittest

from shop import total


class TotalTest(unittest.TestCase):
    def test_sums_prices(self):
        self.assertEqual(total([40, 60]), 100)


if __name__ == "__main__":
    unittest.main()
PY
printf '# shop\n\nTests: `python3 -m unittest`\n' > README.md
git add .
git commit -qm "feat: Add order totals"
