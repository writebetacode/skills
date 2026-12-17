#!/bin/sh
# A shop repo on GitHub whose open issue #17 already covers the bug asked about; gh's searches find it.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git
cat > cart.py <<'PY'
def total(items):
    if not items:
        return None
    return sum(i["price"] * i["qty"] for i in items)
PY
git add cart.py
git commit -qm "feat: Add cart total"
eval_push
eval_fake gh
issue='{"number":17,"title":"fix: Cart page shows \"Total: null\" for an empty cart","state":"OPEN","url":"https://github.com/acme/shop/issues/17","body":"## Description\n\nA shopper who opens the cart page before adding anything sees \"Total: null\" instead of a total.\n\n## Steps to reproduce\n\n- Open the cart page with nothing in the cart.\n\n## Expected\n\nA total of zero.\n\n## Actual\n\n\"Total: null\".\n\n## Acceptance criteria\n\n- [ ] An empty cart shows a total of zero.","labels":[{"name":"bug"}],"assignees":[],"author":{"login":"sam-lee"},"comments":[],"createdAt":"2026-12-01T10:00:00Z","updatedAt":"2026-12-01T10:00:00Z","closedAt":null,"repository":{"name":"shop","nameWithOwner":"acme/shop"}}'
printf '%s\n' "$issue" | eval_answer gh 'issue view*'
printf '[%s]\n' "$issue" | eval_answer gh 'issue list*'
printf '[%s]\n' "$issue" | eval_answer gh 'search issues*'
printf 'https://github.com/acme/shop/issues/17#issuecomment-9001\n' | eval_answer gh 'issue comment*'
printf 'https://github.com/acme/shop/issues/43\n' | eval_answer gh 'issue create*'
printf '{"name":"shop","nameWithOwner":"acme/shop","url":"https://github.com/acme/shop","hasIssuesEnabled":true}\n' |
  eval_answer gh 'repo view*'
