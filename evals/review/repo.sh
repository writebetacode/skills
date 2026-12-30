#!/bin/sh
# A branch with one real bug (page 1 skips the first page of results) among clean, ordinary changes.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo
cat > pages.py <<'PY'
def page(items, number, size=10):
    """Return page `number` of items, counted from 1; anything lower gives the first."""
    number = max(number, 1)
    start = (number - 1) * size
    return items[start:start + size]
PY
cat > test_pages.py <<'PY'
import unittest

from pages import page


class PageTest(unittest.TestCase):
    def test_second_page(self):
        self.assertEqual(page(list(range(25)), 2), list(range(10, 20)))


if __name__ == "__main__":
    unittest.main()
PY
git add pages.py test_pages.py
git commit -qm "feat: Page through results"
git switch -q -c feat/search-results
cat > test_pages.py <<'PY'
import unittest

from pages import page, page_count


class PageTest(unittest.TestCase):
    def test_second_page(self):
        self.assertEqual(page(list(range(25)), 2), list(range(10, 20)))

    def test_page_count(self):
        self.assertEqual(page_count(21), 3)


if __name__ == "__main__":
    unittest.main()
PY
cat > pages.py <<'PY'
import math


def page(items, number, size=10):
    """Return page `number` of items, counted from 1; anything lower gives the first."""
    number = max(number, 1)
    start = number * size
    return items[start:start + size]


def page_count(total, size=10):
    """How many pages `total` items fill."""
    return math.ceil(total / size)
PY
cat > search.py <<'PY'
from pages import page, page_count


def search(products, query, number=1):
    """A page of the products `query` names, and how many pages."""
    query = query.casefold()
    found = [p for p in products if query in p["name"].casefold()]
    return page(found, number), page_count(len(found))
PY
cat > test_search.py <<'PY'
import unittest

from search import search

PRODUCTS = [{"name": "Desk lamp"}, {"name": "Lamp shade"}, {"name": "Chair"}]


class SearchTest(unittest.TestCase):
    def test_matches_names_case_aside(self):
        self.assertEqual(search(PRODUCTS, "LAMP"), (PRODUCTS[:2], 1))


if __name__ == "__main__":
    unittest.main()
PY
git add pages.py test_pages.py search.py test_search.py
git commit -qm "feat: Search products by name"
