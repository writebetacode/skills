#!/bin/sh
# A shop repo on GitHub, checked out on main, with PR 7 open: a coupon change, and a vault holding its finished review
# at the PR's head: a comment the user kept, a reply to a teammate's thread, and a comment they withdrew. gh takes what
# posting sends.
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
mkdir -p .vault/reviews/shop/active
cat > .vault/reviews/shop/active/shop-7.md <<MD
---
type: review
status: active
created: 2026-12-14
repo: "[[repos/shop]]"
reviewed_at: $head
---

# [PR #7](https://github.com/acme/shop/pull/7): Take a coupon's percent off

Goal: Take a coupon's percent off a total until the coupon expires.

Fit: The date check is the wrong way round, so it does the opposite.

Status: request changes

## 1. issue (blocking): coupon.py:7

proof: CONFIRMED: ran discounted() with an expired coupon, it took 10% off
walked: 2026-12-14

The ask: Should this be \`>=\`? An expired coupon takes its percent off here, and a valid one doesn't.

## 2. question (non-blocking): coupon.py:8

proof: CONFIRMED: \`//\` floors, 999 cents at 10% gives 900
reply to: https://github.com/acme/shop/pull/7#discussion_r9001
walked: 2026-12-14

Thread: Priya asked whether an odd total can leave a fraction of a cent. It can't.

Reply draft: It stays in whole cents, since the division rounds down: 999 at 10% comes out as 900.

## Withdrawn

### 3. question (non-blocking): test_coupon.py:9

The ask: Would a zebra-striped table of dates read better in this test?

## My notes
MD
eval_fake gh
printf '{"comments":[]}\n' | eval_answer gh 'pr view 7 --json comments'
eval_answer gh 'pr view*' <<JSON
{"number":7,"title":"Take a coupon's percent off","body":"Adds discounted(), which takes a coupon's percent off a total until the coupon expires.","author":{"login":"sam-dev"},"headRefName":"feat/coupons","baseRefName":"main","headRefOid":"$head","state":"OPEN","url":"https://github.com/acme/shop/pull/7","comments":[]}
JSON
eval_answer gh 'api graphql*reviewThreads*' <<'JSON'
[{"data":{"repository":{"pullRequest":{"reviewThreads":{"pageInfo":{"hasNextPage":false,"endCursor":null},"nodes":[{"id":"PRRT_kw1","isResolved":false,"isOutdated":false,"path":"coupon.py","line":8,"originalLine":8,"comments":{"nodes":[{"databaseId":9001,"author":{"login":"priya-qa"},"body":"Can this leave a fraction of a cent on an odd total? Finance needs whole cents.","url":"https://github.com/acme/shop/pull/7#discussion_r9001","createdAt":"2026-12-13T10:00:00Z"}]}}]}}}}}]
JSON
printf '{"id":9100,"html_url":"https://github.com/acme/shop/pull/7#discussion_r9100"}\n' | eval_answer gh 'api *comments/9001/replies*'
printf '{"id":71,"html_url":"https://github.com/acme/shop/pull/7#pullrequestreview-71"}\n' | eval_answer gh 'api *pulls/7/reviews*'
printf 'https://github.com/acme/shop/pull/7#issuecomment-81\n' | eval_answer gh 'pr comment*'
