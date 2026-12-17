#!/bin/sh
# A GitHub repo released as v1.2.0, with a feat and a fix since, a changelog in the release skill's format and a
# pyproject.toml holding the version. gh answers the PR, merge and release calls. Pushing a chore/release-v* branch
# stands in for GitHub merging its PR: origin's main gets a merge commit, and gh's answer for the PR names it.
# npx stands in for markdownlint, which needs the network, and finds nothing.
set -e
. "$(dirname "$0")/../lib/home.sh"
cat > ~/.stubs/npx <<'SH'
#!/bin/sh
# markdownlint-cli2 with nothing to fix: --format passes the file through as it is.
case " $* " in *" --format "*) cat ;; esac
SH
chmod +x ~/.stubs/npx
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
printf "no checks reported on the 'chore/release-v1.3.0' branch\n" | eval_answer gh 'pr checks*'
printf '[]\n' | eval_answer gh 'run list*'
printf '✓ Merged pull request acme/shop#7 (chore(release): v1.3.0)\n' | eval_answer gh 'pr merge*'
printf 'https://github.com/acme/shop/releases/tag/v1.3.0\n' | eval_answer gh 'release create*'
# Until the release branch is pushed, the branch has no PR.
printf 'no pull requests found for branch "chore/release-v1.3.0"\n' | eval_answer gh 'pr view*' 1

hook=~/acme/shop.git/hooks/post-receive
cat > "$hook" <<'SH'
#!/bin/sh
# GitHub merging the release PR: a pushed chore/release-v* branch is merged into main with a merge commit, and gh's
# answer for `pr view` (sorting before the no-PR one) becomes PR #7, naming that commit.
while read -r old new ref; do
  case $ref in refs/heads/chore/release-v*) ;; *) continue ;; esac
  case $new in *[!0]*) ;; *) continue ;; esac
  main=$(git rev-parse refs/heads/main)
  merge=$(git commit-tree "$new^{tree}" -p "$main" -p "$new" -m "Merge pull request #7 from acme/${ref#refs/heads/}")
  git update-ref refs/heads/main "$merge"
  {
    printf 'pr view*\n0\n'
    printf '{"number":7,"url":"https://github.com/acme/shop/pull/7","state":"OPEN","isDraft":false,"title":"chore(release): v1.3.0",'
    printf '"headRefName":"%s","baseRefName":"main","mergeCommit":{"oid":"%s"}}\n' "${ref#refs/heads/}" "$merge"
  } > "$HOME/.stubs/gh.answers/000-pr-view"
done
SH
chmod +x "$hook"
