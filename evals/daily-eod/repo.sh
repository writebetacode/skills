#!/bin/sh
# The user's knowledge vault, where they end the day, holding today's note with this morning's standup and a line of
# their own; a shop repo on GitHub with today's commit; and today's session there, which shipped coupon codes and left
# gift cards half done. The vault is the workspace so the run can write it and the graders read it.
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
GIT_AUTHOR_DATE="$(date -v-2d +%FT12:00:00 2>/dev/null || date -d '2 days ago' +%FT12:00:00)" git commit -qm "feat: Add cart totals"
eval_push
cat >> cart.py <<'PY'


def apply_coupon(total, coupon):
    if coupon["expired"]:
        return total
    return round(total * (1 - coupon["percent"] / 100), 2)
PY
git commit -qam "feat: Take coupon codes at checkout"
shop=$(pwd -P)
cd "$vault"

# Today's session in the shop repo. Daily's scripts skip temp folders, and this workspace sits under /tmp, so the
# session names the repo by a path that reads the same but doesn't start with /tmp.
case $shop in /private/*) seen=/private/.${shop#/private} ;; *) seen=/.$shop ;; esac
now=$(date -u +%Y-%m-%dT%H:%M:%S)
mkdir -p "$HOME/.claude/projects/shop"
{
  printf '{"type":"user","cwd":"%s","sessionId":"s2","timestamp":"%s.000Z","gitBranch":"main","isSidechain":false,"message":{"role":"user","content":"add coupon codes to checkout in cart.py, expired ones do nothing"}}\n' "$seen" "$now"
  printf '{"type":"assistant","cwd":"%s","sessionId":"s2","timestamp":"%s.100Z","gitBranch":"main","isSidechain":false,"message":{"role":"assistant","content":[{"type":"text","text":"Coupon codes are in and committed: expired coupons leave the total alone."}]}}\n' "$seen" "$now"
  printf '{"type":"user","cwd":"%s","sessionId":"s2","timestamp":"%s.200Z","gitBranch":"main","isSidechain":false,"message":{"role":"user","content":"now start on gift card balances"}}\n' "$seen" "$now"
  printf '{"type":"assistant","cwd":"%s","sessionId":"s2","timestamp":"%s.300Z","gitBranch":"main","isSidechain":false,"message":{"role":"assistant","content":[{"type":"text","text":"Gift card balances are half done: the balance lookup works, but it has no tests yet and nothing is committed."}]}}\n' "$seen" "$now"
} > "$HOME/.claude/projects/shop/s2.jsonl"

# Today's note, with this morning's standup and a line of the user's own.
today=$(date +%F)
mkdir -p "daily/$(date +%Y)/$(date +%m)"
sed "s/{{date}}/$today/" templates/day.md | awk '
  /^## Standup$/ { print; print ""; print "### Yesterday"; print ""; print "- Fixed cart totals so they round to cents"; print "";
    print "### Today"; print "";
    print "1. [Add saved carts](https://github.com/acme/web/pull/12): Dana asked for your review. `/wbc:review https://github.com/acme/web/pull/12`";
    print "2. [Coupon codes at checkout](https://github.com/acme/shop/issues/4): assigned to you. `/wbc:build https://github.com/acme/shop/issues/4`";
    print ""; print "### Blockers"; print "";
    print "- [Speed up checkout](https://github.com/acme/shop/pull/7) waits on review from Dana."; next }
  /^## My notes$/ { print; print ""; print "- Lunch with the payments team at noon."; next } { print }' \
  > "daily/$(date +%Y)/$(date +%m)/$today.md"
mkdir .eval
ln -s "../daily/$(date +%Y)/$(date +%m)/$today.md" .eval/today

eval_fake gh
printf '[]\n' | eval_answer gh 'api*events*'
printf '[]\n' | eval_answer gh 'api*notifications*'
pr12='{"number":12,"title":"Add saved carts","url":"https://github.com/acme/web/pull/12","state":"OPEN","repository":{"name":"web","nameWithOwner":"acme/web"},"createdAt":"2026-12-14T10:00:00Z"}'
pr7='{"number":7,"title":"Speed up checkout","url":"https://github.com/acme/shop/pull/7","state":"OPEN","isDraft":false,"reviewDecision":"REVIEW_REQUIRED","repository":{"name":"shop","nameWithOwner":"acme/shop"}}'
issue4='{"number":4,"title":"Coupon codes at checkout","url":"https://github.com/acme/shop/issues/4","state":"OPEN","repository":{"name":"shop","nameWithOwner":"acme/shop"},"labels":[]}'
printf '%s\n' "$pr12" | eval_answer gh 'pr view 12 *'
printf '%s\n' "$pr12" | eval_answer gh 'pr view */pull/12*'
printf '%s\n' "$pr7" | eval_answer gh 'pr view 7 *'
printf '%s\n' "$pr7" | eval_answer gh 'pr view */pull/7*'
printf '%s\n' "$issue4" | eval_answer gh 'issue view 4 *'
printf '%s\n' "$issue4" | eval_answer gh 'issue view */issues/4*'
printf '[%s]\n' "$pr12" | eval_answer gh 'search prs*review-requested*'
printf '[%s]\n' "$pr7" | eval_answer gh 'search prs*author*'
printf '[%s]\n' "$issue4" | eval_answer gh 'search issues*'
printf '[]\n' | eval_answer gh 'search *'
