#!/bin/sh
# A GitHub repo released as v1.2.0, with a feat and a fix since, a changelog in the release skill's format and a
# pyproject.toml holding the version. gh answers the PR, merge and release calls. A merge
# lands on origin as GitHub's would.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git

printf '[project]\nname = "shop"\nversion = "1.1.0"\n' > pyproject.toml
printf 'def total(items):\n    return sum(i["price"] * i["qty"] for i in items)\n' > cart.py
git add .
git commit -qm "feat: Add cart totals"
git tag -a v1.1.0 -m v1.1.0
printf 'def price(amount, currency):\n    return f"{amount} {currency}"\n' > prices.py
git add prices.py
git commit -qm "feat: Show prices in the shopper's currency"
long=$(git rev-parse HEAD) short=$(git rev-parse --short=7 HEAD)
cat > CHANGELOG.md <<MD
# Changelog

## 1.2.0 — 2026-11-20

**Prices in the shopper's currency**
[v1.1.0...v1.2.0](https://github.com/acme/shop/compare/v1.1.0...v1.2.0)

### Features

- feat: Show prices in the shopper's currency ([$short](https://github.com/acme/shop/commit/$long))
MD
sed 's/^version = .*/version = "1.2.0"/' pyproject.toml > pyproject.new && mv pyproject.new pyproject.toml
git add CHANGELOG.md pyproject.toml
git commit -qm "chore(release): v1.2.0"
git tag -a v1.2.0 -m v1.2.0

printf 'SAVED = {}\n\n\ndef save(user, items):\n    SAVED[user] = list(items)\n' > saved.py
git add saved.py
git commit -qm "feat: Save a cart for later"
printf 'def total(items):\n    return sum(i["price"] * i["qty"] for i in items) if items else 0\n' > cart.py
git commit -qam "fix: Show a zero total for an empty cart"
eval_push
git push -q origin --tags
# A clone's main tracks origin's, so the pull after the merge can land.
git branch -q --set-upstream-to=origin/main main

eval_fake gh
printf '{"url":"https://github.com/acme/shop","name":"shop","nameWithOwner":"acme/shop","owner":{"login":"acme"},"defaultBranchRef":{"name":"main"}}\n' |
  eval_answer gh 'repo view*'
printf '[]\n' | eval_answer gh 'pr list*'
settings='{"allow_merge_commit":true,"allow_squash_merge":true,"allow_rebase_merge":true,"default_branch":"main"}'
printf '%s\n' "$settings" | eval_answer gh 'api repos/acme/shop'
printf '%s\n' "$settings" | eval_answer gh 'api repos/acme/shop -*'
printf 'https://github.com/acme/shop/pull/7\n' | eval_answer gh 'pr create*'
printf 'https://github.com/acme/shop/pull/7\n' | eval_answer gh 'pr edit*'
printf "no checks reported on the 'chore/release-v1.3.0' branch\n" | eval_answer gh 'pr checks*' 1
printf '[]\n' | eval_answer gh 'run list*'
printf '✓ Merged pull request acme/shop#7 (chore(release): v1.3.0)\n' | eval_answer gh 'pr merge*'
printf 'release not found\n' | eval_answer gh 'release view*' 1
printf 'https://github.com/acme/shop/releases/tag/v1.3.0\n' | eval_answer gh 'release create*'
# No pull request until the run opens one.
printf 'no pull requests found for branch "chore/release-v1.3.0"\n' | eval_answer gh 'pr view*' 1
eval_pull < /dev/null
