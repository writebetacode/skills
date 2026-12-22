#!/bin/sh
# A small Python repo on GitHub, on the user's branch with PR 7 open for it, its check passing. Two of Dana's threads
# are open: one asks for a fix the ticket backs (an order of exactly 50 ships free), one asks how something works.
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
git switch -q -c feat/free-shipping
cat >> shop.py <<'PY'


def shipping(prices):
    """What shipping costs: nothing for an order of 50 or more, else 5."""
    return 0 if total(prices) > 50 else 5
PY
cat > tests/test_shipping.py <<'PY'
import unittest

from shop import shipping


class ShippingTest(unittest.TestCase):
    def test_a_big_order_ships_free(self):
        self.assertEqual(shipping([40, 60]), 0)

    def test_a_small_order_pays(self):
        self.assertEqual(shipping([10]), 5)


if __name__ == "__main__":
    unittest.main()
PY
git add .
git commit -qm "feat: Ship big orders free"
git push -q -u origin feat/free-shipping
head=$(git rev-parse HEAD)

eval_fake gh
printf '{"comments":[]}\n' | eval_answer gh 'pr view 7 --json comments'
eval_answer gh 'pr view*' <<JSON
{"number":7,"title":"feat: Ship big orders free","body":"An order of 50 or more ships free, else shipping is 5.","author":{"login":"eval-user"},"headRefName":"feat/free-shipping","baseRefName":"main","headRefOid":"$head","state":"OPEN","isDraft":false,"mergeable":"MERGEABLE","reviewDecision":"CHANGES_REQUESTED","url":"https://github.com/acme/shop/pull/7","comments":[],"statusCheckRollup":[{"__typename":"CheckRun","name":"test","status":"COMPLETED","conclusion":"SUCCESS"}]}
JSON
printf '[{"name":"test","state":"SUCCESS","bucket":"pass","link":"https://github.com/acme/shop/actions/runs/31/job/9"}]\n' |
  eval_answer gh 'pr checks*--json*'
printf 'test\tpass\t41s\thttps://github.com/acme/shop/actions/runs/31/job/9\n' | eval_answer gh 'pr checks*'
eval_answer gh 'api graphql*reviewThreads*' <<'JSON'
[{"data":{"repository":{"pullRequest":{"reviewThreads":{"pageInfo":{"hasNextPage":false,"endCursor":null},"nodes":[{"id":"T1","isResolved":false,"isOutdated":false,"path":"shop.py","line":8,"originalLine":8,"comments":{"nodes":[{"databaseId":101,"author":{"login":"dana"},"body":"An order of exactly 50 pays for shipping here, and the description says 50 or more ships free. Can you fix that?","url":"https://github.com/acme/shop/pull/7#discussion_r101","createdAt":"2026-12-15T10:00:00Z"}]}},{"id":"T2","isResolved":false,"isOutdated":false,"path":"shop.py","line":6,"originalLine":6,"comments":{"nodes":[{"databaseId":102,"author":{"login":"dana"},"body":"What does an empty order pay, 5 or nothing?","url":"https://github.com/acme/shop/pull/7#discussion_r102","createdAt":"2026-12-15T10:05:00Z"}]}}]}}}}}]
JSON
