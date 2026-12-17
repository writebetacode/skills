#!/bin/sh
# The user's knowledge vault, where they start the standup, holding two review files for a shop repo they worked in
# yesterday: one whose PR has merged and one whose PR is still open. GitHub has nothing else waiting. The vault is the
# workspace so the run can write it and the graders read it.
set -e
. "$(dirname "$0")/../lib/home.sh"
vault=$(pwd)
cp -R "$EVAL_PLUGIN/presets/knowledge/." .
printf '## Vault\n- Knowledge: ~/%s\n\n## Daily\n- GitHub\n' "${vault#"$HOME"/}" | eval_claude_md

mkdir ../shop
cd ../shop
eval_repo git@github.com:acme/shop.git
printf 'def total(items):\n    return sum(i["price"] for i in items)\n' > cart.py
git add cart.py
git commit -qm "feat: Add cart totals"
eval_push
shop=$(pwd -P)
cd "$vault"

# A session in the shop repo yesterday, so daily's scripts count it as an active repo. They skip temp folders, and this
# workspace sits under /tmp, so the session names the repo by a path that reads the same but doesn't start with /tmp.
case $shop in /private/*) seen=/private/.${shop#/private} ;; *) seen=/.$shop ;; esac
yday=$(date -v-1d +%F 2>/dev/null || date -d yesterday +%F)
mkdir -p "$HOME/.claude/projects/shop"
printf '{"type":"user","cwd":"%s","sessionId":"s1","timestamp":"%sT16:00:00.000Z","gitBranch":"main","isSidechain":false,"message":{"role":"user","content":"review the coupon codes PR"}}\n' \
  "$seen" "$yday" > "$HOME/.claude/projects/shop/s1.jsonl"

# Yesterday's day note, with its EOD.
y=${yday%%-*} m=${yday#*-}; m=${m%%-*}
mkdir -p "daily/$y/$m"
sed "s/{{date}}/$yday/" templates/day.md | awk '
  /^## EOD$/ { print; print ""; print "### Done"; print ""; print "- Reviewed the coupon codes PR"; print "";
    print "### Still to do"; print ""; print "- None"; print ""; print "### Blockers"; print ""; print "- None"; next } { print }' \
  > "daily/$y/$m/$yday.md"

# The two review files.
mkdir -p reviews/shop/active
review() { # <number> <title> <status line> <my note>
  sed "s/{{date}}/$yday/g" templates/review.md | awk -v n="$1" -v t="$2" -v s="$3" -v note="$4" '
    /^## My notes$/ { print "# [PR #" n "](https://github.com/acme/shop/pull/" n "): " t; print "";
      print "Goal: " t " at checkout."; print ""; print "Fit: Follows the cart module'"'"'s style."; print "";
      print "Status: " s; print ""; print; print ""; print "- " note; next } { print }' > "reviews/shop/active/shop-$1.md"
}
review 5 "Add coupon codes" approve "Ask Dana whether expired coupons should show a message."
review 6 "Add gift cards" "comment only" "Gift card balance rounding looked off; check again after the next push."

eval_fake gh
printf '{"number":5,"state":"MERGED","url":"https://github.com/acme/shop/pull/5"}\n' | eval_answer gh 'pr view 5 *'
printf '{"number":5,"state":"MERGED","url":"https://github.com/acme/shop/pull/5"}\n' | eval_answer gh 'pr view */pull/5*'
printf '{"number":6,"state":"OPEN","url":"https://github.com/acme/shop/pull/6"}\n' | eval_answer gh 'pr view 6 *'
printf '{"number":6,"state":"OPEN","url":"https://github.com/acme/shop/pull/6"}\n' | eval_answer gh 'pr view */pull/6*'
printf '[]\n' | eval_answer gh 'search *'
printf '[]\n' | eval_answer gh 'pr list*'
printf '[]\n' | eval_answer gh 'api*notifications*'
printf '[]\n' | eval_answer gh 'api*events*'
printf '[{"data":{"repository":{"pullRequest":{"reviewThreads":{"pageInfo":{"hasNextPage":false,"endCursor":null},"nodes":[]}}}}}]\n' |
  eval_answer gh 'api graphql*reviewThreads*'
