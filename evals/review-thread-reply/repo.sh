#!/bin/sh
# A shop repo on GitHub, checked out on main, with PR 7 open: a coupon change, and a vault. Its one review thread is a
# teammate's, unresolved, asking whether the percent off can leave a fraction of a cent: a question no finding repeats.
# gh answers what reviewing it reads (the PR, its comments, that thread), and nothing it would post with.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git
cat > cart.py <<'PY'
def total(items):
    """What the items cost, in cents."""
    return sum(i["price_cents"] * i["qty"] for i in items)
PY
git add cart.py
git commit -qm "feat: Add cart total"
eval_push
git switch -q -c feat/coupons
cat > coupon.py <<'PY'
from datetime import date


def discounted(total_cents, coupon, today=None):
    """`total_cents` less the coupon's percent off, while the coupon hasn't expired."""
    today = today or date.today()
    if coupon["expires"] < today:
        return total_cents - total_cents * coupon["percent"] // 100
    return total_cents
PY
cat > test_coupon.py <<'PY'
import unittest
from datetime import date

from coupon import discounted


class DiscountedTest(unittest.TestCase):
    def test_takes_the_percent_off(self):
        coupon = {"percent": 10, "expires": date(2030, 1, 31)}
        self.assertEqual(discounted(5000, coupon, today=date(2030, 1, 1)), 4500)


if __name__ == "__main__":
    unittest.main()
PY
git add coupon.py test_coupon.py
git commit -qm "feat: Take a coupon's percent off"
head=$(git rev-parse HEAD)
git push -q origin feat/coupons feat/coupons:refs/pull/7/head
git switch -q main
git branch -q -D feat/coupons
# The run's sandbox won't let git write under .git/worktrees, which the review's worktree needs: the repo's git
# folder goes under another name, .git becoming a file pointing to it.
mv .git .gitdir
printf 'gitdir: .gitdir\n' > .git
printf '.gitdir/\n' >> .gitdir/info/exclude
eval_vault
# Edit and Write are denied outside the run's folder, so the vault lives in it, out of git's sight, ~/vault pointing
# there: the vault scripts print the real path.
mv "$HOME/vault" .vault
ln -s cwd/.vault "$HOME/vault"
printf '.vault/\n' >> .gitdir/info/exclude
eval_fake gh
printf '{"comments":[]}\n' | eval_answer gh 'pr view 7 --json comments'
eval_answer gh 'pr view*' <<JSON
{"number":7,"title":"Take a coupon's percent off","body":"Adds discounted(), which takes a coupon's percent off a total until the coupon expires.","author":{"login":"sam-dev"},"headRefName":"feat/coupons","baseRefName":"main","headRefOid":"$head","state":"OPEN","url":"https://github.com/acme/shop/pull/7","comments":[]}
JSON
eval_answer gh 'api graphql*reviewThreads*' <<'JSON'
[{"data":{"repository":{"pullRequest":{"reviewThreads":{"pageInfo":{"hasNextPage":false,"endCursor":null},"nodes":[{"id":"PRRT_kw1","isResolved":false,"isOutdated":false,"path":"coupon.py","line":8,"originalLine":8,"comments":{"nodes":[{"databaseId":9001,"author":{"login":"priya-qa"},"body":"Can this leave a fraction of a cent on an odd total? Finance needs whole cents.","url":"https://github.com/acme/shop/pull/7#discussion_r9001","createdAt":"2030-01-02T10:00:00Z"}]}}]}}}}}]
JSON
