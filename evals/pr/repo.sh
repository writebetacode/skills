#!/bin/sh
# A GitHub-looking repo whose pushes land in a bare repo here, since runs have no network.
set -e
git init -q -b main .
git config user.name "Eval User"
git config user.email "eval@example.com"
git init -q --bare origin.git
printf 'origin.git/\n' >> .git/info/exclude
git remote add origin git@github.com:acme/shop.git
git config url."$PWD/origin.git".pushInsteadOf git@github.com:acme/shop.git
printf 'def total(prices):\n    return sum(prices)\n' > cart.py
git add cart.py
git commit -qm "feat: Add cart totals"
git push -q origin main
git fetch -q "$PWD/origin.git" main:refs/remotes/origin/main
git symbolic-ref refs/remotes/origin/HEAD refs/remotes/origin/main
git switch -q -c feat/saved-carts
printf 'SAVED = {}\n\n\ndef save(user, items):\n    SAVED[user] = list(items)\n' > saved.py
git add saved.py
git commit -qm "feat: Save a cart for later"
printf '\n\ndef restore(user):\n    return SAVED.pop(user, [])\n' >> saved.py
git commit -qam "feat: Restore a saved cart"
