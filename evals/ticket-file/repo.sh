#!/bin/sh
# A shop repo on GitHub with no issue yet for the bug asked about, and a vault.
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
eval_vault
eval_fake gh
printf '[]\n' | eval_answer gh 'issue list*'
printf '[]\n' | eval_answer gh 'search issues*'
printf 'https://github.com/acme/shop/issues/42\n' | eval_answer gh 'issue create*'
