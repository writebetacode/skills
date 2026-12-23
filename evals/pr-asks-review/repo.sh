#!/bin/sh
# A shop repo on GitHub, on a branch whose PR 7 is open with nobody asked to review it. Who's asked shows on it (fake-pull).
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git
printf 'def total(prices):\n    return sum(prices)\n' > cart.py
git add cart.py
git commit -qm "feat: Add cart totals"
eval_push
git switch -q -c feat/142-saved-carts
printf 'SAVED = {}\n\n\ndef save(user, items):\n    SAVED[user] = list(items)\n' > saved.py
git add saved.py
git commit -qm "feat(#142): Save a cart for later" -m "- Shoppers lose their cart when they leave mid-checkout"
eval_push
git branch -q -u origin/feat/142-saved-carts

eval_fake gh
printf 'https://github.com/acme/shop/pull/7\n' | eval_answer gh 'pr edit*'
eval_pull <<'JSON'
{"number":7,"url":"https://github.com/acme/shop/pull/7","state":"OPEN","isDraft":false,"author":{"login":"eval-user"},"title":"feat(#142): Save a cart for later","body":"## Summary\n\nSaves a cart for later.","headRefName":"feat/142-saved-carts","headRefOid":"","baseRefName":"main","mergeable":"MERGEABLE","reviewDecision":"","latestReviews":[],"reviewRequests":[],"labels":[],"assignees":[{"login":"eval-user"}],"statusCheckRollup":[],"closingIssuesReferences":[]}
JSON
