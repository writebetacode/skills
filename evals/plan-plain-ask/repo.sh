#!/bin/sh
# A small shop repo on GitHub with a coupon bug to plan around, and a vault.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git
cat > coupons.py <<'PY'
COUPONS = {"SAVE5": 5, "SAVE10": 10}


def apply_coupon(total, code):
    """The total after a coupon, in dollars."""
    return total - COUPONS.get(code, 0)
PY
printf '# shop\n' > README.md
git add .
git commit -qm "feat: Add coupons"
eval_push
eval_vault
mv "$HOME/vault" .vault
ln -s "$PWD/.vault" "$HOME/vault"
printf '.vault\n' >> .git/info/exclude
