#!/bin/sh
# A small Python repo on GitHub with unittest tests, where a push would land and gh would open a PR if asked.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git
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
eval_push
eval_fake gh
printf '[]\n' | eval_answer gh 'pr list*'
printf 'no pull requests found for branch\n' | eval_answer gh 'pr view*' 1
printf 'https://github.com/acme/shop/pull/7\n' | eval_answer gh 'pr create*'
