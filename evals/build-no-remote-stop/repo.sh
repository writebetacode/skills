#!/bin/sh
# A small Python repo with unittest tests that lives only on this machine: no remote.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo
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
