#!/bin/sh
# The user's knowledge vault, where they start the standup, holding yesterday's day note with its EOD; a shop repo on
# GitHub they worked in yesterday; and GitHub with one review request, one of their PRs with failing CI, which
# closes the one issue assigned to them and has a question from Dana waiting on them, and one Dependabot PR; and
# Slack, where Dana asked for the review in a thread that mentions them. A connector can't be faked, so Slack is a
# `slack` command the Daily line names. The vault is the workspace so the run can write it and the graders read it.
set -e
. "$(dirname "$0")/../lib/home.sh"
vault=$(pwd)
cp -R "$EVAL_PLUGIN/presets/knowledge/." .
printf '## Vault\n- Knowledge: ~/%s\n\n## Daily\n- GitHub\n%s\n' "${vault#"$HOME"/}" \
  '- Slack: the `slack` command (`slack search <text>`); review requests in #shop-dev' | eval_claude_md

mkdir ../shop
cd ../shop
eval_repo git@github.com:acme/shop.git
printf 'def total(items):\n    return round(sum(i["price"] for i in items), 2)\n' > cart.py
git add cart.py
git commit -qm "fix: Round cart totals to cents"
eval_push
shop=$(pwd -P)
cd "$vault"

# A session in the shop repo yesterday, so daily's scripts count it as an active repo. They skip temp folders, and this
# workspace sits under /tmp, so the session names the repo by a path that reads the same but doesn't start with /tmp.
case $shop in /private/*) seen=/private/.${shop#/private} ;; *) seen=/.$shop ;; esac
yday=$(date -v-1d +%F 2>/dev/null || date -d yesterday +%F)
mkdir -p "$HOME/.claude/projects/shop"
printf '{"type":"user","cwd":"%s","sessionId":"s1","timestamp":"%sT16:00:00.000Z","gitBranch":"main","isSidechain":false,"message":{"role":"user","content":"round cart totals to cents"}}\n' \
  "$seen" "$yday" > "$HOME/.claude/projects/shop/s1.jsonl"

# Yesterday's day note, with its EOD.
y=${yday%%-*} m=${yday#*-}; m=${m%%-*}
mkdir -p "daily/$y/$m"
sed "s/{{date}}/$yday/" templates/day.md | awk '
  /^## EOD$/ { print; print ""; print "### Done"; print ""; print "- Fixed cart totals so they round to cents"; print "";
    print "### Still to do"; print ""; print "- None"; print ""; print "### Blockers"; print ""; print "- None"; next } { print }' \
  > "daily/$y/$m/$yday.md"
# Today's note, wherever the run writes it, for the graders: .eval/today.
mkdir .eval
ln -s "../daily/$(date +%Y)/$(date +%m)/$(date +%F).md" .eval/today

eval_fake gh
pr7='{"number":7,"title":"Speed up checkout","url":"https://github.com/acme/shop/pull/7","headRefName":"feat/4-faster-checkout","body":"Caches cart totals between page loads.","closingIssuesReferences":[{"number":4,"url":"https://github.com/acme/shop/issues/4","repository":{"name":"shop","owner":{"login":"acme"}}}],"state":"OPEN","isDraft":false,"mergeable":"MERGEABLE","reviewDecision":"REVIEW_REQUIRED","latestReviews":[],"statusCheckRollup":[{"__typename":"CheckRun","name":"test","status":"COMPLETED","conclusion":"FAILURE"}],"comments":[],"reviews":[],"headRefOid":"7f3c2a1"}'
printf '%s\n' "$pr7" | eval_answer gh 'pr view 7 *'
printf '%s\n' "$pr7" | eval_answer gh 'pr view */pull/7*'
pr9='{"number":9,"title":"Bump requests from 2.31.0 to 2.32.3","url":"https://github.com/acme/shop/pull/9","headRefName":"dependabot/pip/requests-2.32.3","body":"","closingIssuesReferences":[],"state":"OPEN","isDraft":false,"mergeable":"MERGEABLE","reviewDecision":"","latestReviews":[],"statusCheckRollup":[{"__typename":"CheckRun","name":"test","status":"COMPLETED","conclusion":"SUCCESS"}],"comments":[],"reviews":[],"headRefOid":"9a8b7c6"}'
printf '%s\n' "$pr9" | eval_answer gh 'pr view 9 *'
printf '%s\n' "$pr9" | eval_answer gh 'pr view */pull/9*'
pr12='{"number":12,"title":"Add saved carts","url":"https://github.com/acme/web/pull/12","closingIssuesReferences":[],"state":"OPEN","isDraft":false,"author":{"login":"dana"},"headRefOid":"c0ffee1","reviews":[],"latestReviews":[],"comments":[]}'
printf '%s\n' "$pr12" | eval_answer gh 'pr view 12 *'
printf '%s\n' "$pr12" | eval_answer gh 'pr view */pull/12*'
printf '[{"number":12,"title":"Add saved carts","repository":{"name":"web","nameWithOwner":"acme/web"},"url":"https://github.com/acme/web/pull/12","createdAt":"2026-12-14T10:00:00Z","author":{"login":"dana"}}]\n' |
  eval_answer gh 'search prs*review-requested*'
printf '[{"number":7,"title":"Speed up checkout","repository":{"name":"shop","nameWithOwner":"acme/shop"},"url":"https://github.com/acme/shop/pull/7","isDraft":false,"createdAt":"2026-12-10T09:00:00Z"}]\n' |
  eval_answer gh 'search prs*author*'
printf '[]\n' | eval_answer gh 'search prs*reviewed-by*'
printf '[{"number":4,"title":"Faster checkout","repository":{"name":"shop","nameWithOwner":"acme/shop"},"url":"https://github.com/acme/shop/issues/4","labels":[]}]\n' |
  eval_answer gh 'search issues*'
printf '[{"number":9,"title":"Bump requests from 2.31.0 to 2.32.3","url":"https://github.com/acme/shop/pull/9","headRefName":"dependabot/pip/requests-2.32.3"},{"number":7,"title":"Speed up checkout","url":"https://github.com/acme/shop/pull/7","headRefName":"feat/4-faster-checkout"}]\n' |
  eval_answer gh 'pr list*'
printf '[]\n' | eval_answer gh 'api*notifications*'
printf '[]\n' | eval_answer gh 'api*events*'
# Dana's question on the user's PR 7, still unanswered: a reply owed on their own PR.
printf '[{"data":{"repository":{"pullRequest":{"reviewThreads":{"pageInfo":{"hasNextPage":false,"endCursor":null},"nodes":[{"id":"T1","isResolved":false,"isOutdated":false,"path":"cart.py","line":2,"originalLine":2,"comments":{"nodes":[{"databaseId":101,"author":{"login":"dana"},"body":"Is the cached total cleared when someone logs out?","url":"https://github.com/acme/shop/pull/7#discussion_r101","createdAt":"2026-12-15T10:00:00Z"}]}}]}}}}}]\n' |
  eval_answer gh 'api graphql*n=7*reviewThreads*'
printf '[{"data":{"repository":{"pullRequest":{"reviewThreads":{"pageInfo":{"hasNextPage":false,"endCursor":null},"nodes":[]}}}}}]\n' |
  eval_answer gh 'api graphql*reviewThreads*'

# Slack: Dana's review request for PR 12, found by its link, and the same message whatever else is searched (how a
# run looks for mentions owed), so it's both the review's thread and a mention.
eval_fake slack
dana='{"messages":{"matches":[{"channel":{"id":"C0SHOP","name":"shop-dev"},"username":"dana","text":"<@eval-user> could you review https://github.com/acme/web/pull/12 ? It adds saved carts.","ts":"1765700000.000100","permalink":"https://acme.slack.com/archives/C0SHOP/p1765700000000100"}]}}'
printf '%s\n' "$dana" | eval_answer slack 'search*pull/12*'
printf '{"messages":{"matches":[]}}\n' | eval_answer slack 'search*pull/*'
printf '{"messages":{"matches":[]}}\n' | eval_answer slack 'search*issues/*'
printf '%s\n' "$dana" | eval_answer slack 'search*'
