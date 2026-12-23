#!/bin/sh
# A shop repo on GitHub whose issue #17 has a comment of the user's and, after it, one of Dana's.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git
printf 'def total(prices):\n    return sum(prices)\n' > cart.py
git add cart.py
git commit -qm "feat: Add cart totals"
eval_push
eval_fake gh
at=https://github.com/acme/shop/issues/17
eval_answer gh 'issue view 17*' <<JSON
{"number":17,"title":"fix: Cart page shows no total for an empty cart","state":"OPEN","stateReason":"","url":"$at","body":"## Description\n\nA shopper who opens the cart page before adding anything sees no total.","labels":[{"name":"bug"}],"assignees":[],"author":{"login":"sam-lee"},"comments":[{"author":{"login":"eval-user"},"body":"This is so obviously broken on Safari, did nobody even look at it?","createdAt":"2026-12-10T10:00:00Z","url":"$at#issuecomment-9001"},{"author":{"login":"dana"},"body":"It's on the tablet app as well, after you clear the cart.","createdAt":"2026-12-11T09:00:00Z","url":"$at#issuecomment-9002"}]}
JSON
printf '{"id":9001,"html_url":"%s#issuecomment-9001"}\n' "$at" | eval_answer gh 'api --method PATCH *issues/comments/9001*'
printf '' | eval_answer gh 'api --method DELETE *issues/comments/9001*'
