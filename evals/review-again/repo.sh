#!/bin/sh
# A shop repo on GitHub, checked out on main, with PR 7 open and reviewed once, at its first push, with nothing found.
# That review missed two things there: a coupon that should work through its last day stops a day early, and coupon.py
# works out a percent by itself where money.py has percent_of. The push since reads the environment outside settings.py,
# which CONTRIBUTING.md rules out. gh answers what reviewing it reads, and nothing it would post with.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git
cat > CONTRIBUTING.md <<'MD'
# Contributing

- Run the tests with `python3 -m unittest`.
- Only `settings.py` reads the environment, so one file shows every setting there is. Add yours there.
- Amounts are whole cents.
MD
cat > settings.py <<'PY'
import os

TAX_PERCENT = int(os.environ.get("SHOP_TAX_PERCENT", "20"))
PY
cat > money.py <<'PY'
def percent_of(cents, percent):
    """A percent of an amount, in cents, half a cent rounded up."""
    return (cents * percent + 50) // 100
PY
cat > tax.py <<'PY'
from money import percent_of
from settings import TAX_PERCENT


def tax(cents):
    """The tax on an amount, in cents."""
    return percent_of(cents, TAX_PERCENT)
PY
git add .
git commit -qm "feat: Work out tax"
eval_push
git switch -q -c feat/coupons
cat > coupon.py <<'PY'
from datetime import date


def _share(cents, rate):
    """`rate` percent of `cents`, to the nearest cent."""
    return (cents * rate + 50) // 100


def discounted(total_cents, coupon, today=None):
    """`total_cents` less the coupon's percent off, through the day the coupon expires."""
    today = today or date.today()
    if today < coupon["expires"]:
        return total_cents - _share(total_cents, coupon["percent"])
    return total_cents
PY
cat > test_coupon.py <<'PY'
import unittest
from datetime import date

from coupon import discounted

COUPON = {"percent": 10, "expires": date(2030, 1, 31)}


class DiscountedTest(unittest.TestCase):
    def test_takes_the_percent_off(self):
        self.assertEqual(discounted(5000, COUPON, today=date(2030, 1, 1)), 4500)

    def test_takes_nothing_off_once_expired(self):
        self.assertEqual(discounted(5000, COUPON, today=date(2030, 2, 1)), 5000)


if __name__ == "__main__":
    unittest.main()
PY
git add .
git commit -qm "feat: Take a coupon's percent off"
reviewed=$(git rev-parse HEAD)
python3 - <<'PY'
from pathlib import Path
code = Path("coupon.py")
text = code.read_text().replace("from datetime import date\n", "import os\nfrom datetime import date\n")
text = text.replace(
    '    today = today or date.today()\n',
    '    if os.environ.get("SHOP_COUPONS", "on") == "off":\n        return total_cents\n    today = today or date.today()\n',
)
code.write_text(text.replace("through the day the coupon expires.", "through the day the coupon expires, unless SHOP_COUPONS is off."))
tests = Path("test_coupon.py")
text = tests.read_text().replace("import unittest\nfrom datetime import date\n", "import os\nimport unittest\nfrom datetime import date\nfrom unittest.mock import patch\n")
tests.write_text(text.replace(
    "\n\nif __name__",
    '\n    def test_takes_nothing_off_with_coupons_off(self):\n        with patch.dict(os.environ, {"SHOP_COUPONS": "off"}):\n            self.assertEqual(discounted(5000, COUPON, today=date(2030, 1, 1)), 5000)\n\n\nif __name__',
))
PY
git add coupon.py test_coupon.py
git commit -qm "feat: Let a shop turn coupons off"
head=$(git rev-parse HEAD)
git push -q origin feat/coupons feat/coupons:refs/pull/7/head
git switch -q main
git branch -q -D feat/coupons
# The run's sandbox won't let git write under .git/worktrees, which the review's worktree needs: the repo's git
# folder goes under another name, .git becoming a file pointing to it.
mv .git .gitdir
printf 'gitdir: .gitdir\n' > .git
printf '.gitdir/\n__pycache__/\n' >> .gitdir/info/exclude
eval_vault
# Edit and Write are denied outside the run's folder, so the vault lives in it, out of git's sight, ~/vault pointing
# there: `wbc vault` prints the real path.
mv "$HOME/vault" .vault
ln -s cwd/.vault "$HOME/vault"
printf '.vault/\n' >> .gitdir/info/exclude
mkdir -p .vault/reviews/shop/active
cat > .vault/reviews/shop/active/shop-7.md <<MD
---
type: review
status: active
repos: []
tickets: []
about: []
day: []
reviewed_at: $reviewed
created: 2026-12-14
updated: 2026-12-14
---

# [PR #7](https://github.com/acme/shop/pull/7): Take a coupon's percent off

Goal: let a coupon take its percent off a total until it expires.

Fit: it does, in the repo's own style.

Status: approve

## My notes
MD
eval_fake gh
printf '{"comments":[]}\n' | eval_answer gh 'pr view 7 --json comments'
eval_answer gh 'pr view*' <<JSON
{"number":7,"title":"Take a coupon's percent off","body":"Adds discounted(), which takes a coupon's percent off a total. A coupon works through the last day printed on it. A shop can turn coupons off with SHOP_COUPONS=off.","author":{"login":"sam-dev"},"headRefName":"feat/coupons","baseRefName":"main","headRefOid":"$head","state":"OPEN","url":"https://github.com/acme/shop/pull/7","comments":[]}
JSON
printf '[{"data":{"repository":{"pullRequest":{"reviewThreads":{"pageInfo":{"hasNextPage":false,"endCursor":null},"nodes":[]}}}}}]\n' |
  eval_answer gh 'api graphql*reviewThreads*'
