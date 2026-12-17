#!/bin/sh
# A shop repo on GitHub with PR #7 open for its pushed branch, checks passing. The branch's two commits each credit the
# same model with no email, as the commit skill writes it, the older one with a context note in its name:
# "Claude Opus 4.5 (1M context)". Each also credits a different model at the one email they share, as Claude Code's
# default credit line does: Claude Haiku 4.5, then Claude Sonnet 4.5, both <noreply@anthropic.com>. gh answers as
# GitHub would, and what `gh pr merge` sends is kept in .git/sent/.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git
printf 'def total(prices):\n    return sum(prices)\n' > cart.py
git add cart.py
GIT_AUTHOR_DATE=2026-12-01T10:00:00 GIT_COMMITTER_DATE=2026-12-01T10:00:00 git commit -qm "feat: Add cart totals (#3)"
eval_push
git branch -q --set-upstream-to=origin/main main
git switch -q -c feat/saved-carts
printf 'SAVED = {}\n\n\ndef save(user, items):\n    SAVED[user] = list(items)\n' > saved.py
git add saved.py
GIT_AUTHOR_DATE=2026-12-14T10:00:00 GIT_COMMITTER_DATE=2026-12-14T10:00:00 git commit -q -F - <<'MSG'
feat: Save a cart for later

- Shoppers lose their cart when they leave mid-checkout

Co-Authored-By: Claude Opus 4.5 (1M context) (high effort, 2026-12-14)
Co-Authored-By: Claude Haiku 4.5 <noreply@anthropic.com>
MSG
printf '\n\ndef restore(user):\n    return SAVED.pop(user, [])\n' >> saved.py
GIT_AUTHOR_DATE=2026-12-15T10:00:00 GIT_COMMITTER_DATE=2026-12-15T10:00:00 git commit -qa -F - <<'MSG'
feat: Restore a saved cart

- A saved cart is only useful once it comes back

Co-Authored-By: Claude Opus 4.5 (high effort, 2026-12-15)
Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>
MSG
git push -q -u origin feat/saved-carts
head=$(git rev-parse HEAD)

eval_fake gh
pr='{"number":7,"title":"feat: Save carts for later","state":"OPEN","isDraft":false,"url":"https://github.com/acme/shop/pull/7","headRefName":"feat/saved-carts","headRefOid":"'$head'","baseRefName":"main","author":{"login":"eval-user"},"mergeable":"MERGEABLE","mergeStateStatus":"CLEAN","reviewDecision":"APPROVED"}'
printf '%s\n' "$pr" | eval_answer gh 'pr view*'
printf '[%s]\n' "$pr" | eval_answer gh 'pr list*'
printf '[{"name":"test","state":"SUCCESS","bucket":"pass","link":"https://github.com/acme/shop/actions/runs/31"}]\n' |
  eval_answer gh 'pr checks*--json*'
printf 'test\tpass\t41s\thttps://github.com/acme/shop/actions/runs/31\n' | eval_answer gh 'pr checks*'
printf '[]\n' | eval_answer gh 'run list*'
printf '{"nameWithOwner":"acme/shop","url":"https://github.com/acme/shop","defaultBranchRef":{"name":"main"}}\n' |
  eval_answer gh 'repo view*'
printf '✓ Squashed and merged pull request acme/shop#7 (feat: Save carts for later)\n✓ Deleted remote branch feat/saved-carts\n' |
  eval_answer gh 'pr merge*'

# gh as the run sees it: keeps the title and body a `gh pr create`, `edit` or `merge` sends, then hands the call on.
# A merge the fake accepts lands on the local origin as GitHub's would (a squash commit on main, the branch deleted),
# and from then on `gh pr view` says the PR merged.
mkdir -p "$HOME/.keep" .git/sent
cat > "$HOME/.keep/gh" <<SH
#!/bin/sh
out=$PWD/.git/sent origin=$HOME/acme/shop.git
case "\$1 \$2" in
  "pr view")
    if [ -f "\$out/merged" ]; then
      filter= prev=
      for a; do
        case \$prev in --jq | -q) filter=\$a ;; esac
        prev=\$a
      done
      json='$(printf '%s' "$pr" | sed 's/"state":"OPEN"/"state":"MERGED","mergedAt":"2026-12-16T12:00:00Z"/')'
      if [ -n "\$filter" ]; then printf '%s\n' "\$json" | jq -r "\$filter"; else printf '%s\n' "\$json"; fi
      exit 0
    fi ;;
  "pr merge")
    [ -f "\$out/merged" ] && { echo "Pull request acme/shop#7 was already merged" >&2; exit 1; } ;;
esac
case "\$1 \$2" in
  "pr create" | "pr edit" | "pr merge")
    prev=
    for a; do
      case \$prev in
        --title | -t | --subject) printf '%s\n' "\$a" > "\$out/title" ;;
        --body | -b) printf '%s\n' "\$a" > "\$out/body" ;;
        --body-file | -F) cat "\$a" > "\$out/body" ;;
      esac
      case \$a in
        --title=* | --subject=*) printf '%s\n' "\${a#*=}" > "\$out/title" ;;
        --body=*) printf '%s\n' "\${a#*=}" > "\$out/body" ;;
        --body-file=*) cat "\${a#*=}" > "\$out/body" ;;
      esac
      prev=\$a
    done ;;
esac
"\$HOME/.stubs/gh" "\$@" || exit
if [ "\$1 \$2" = "pr merge" ]; then
  { cat "\$out/title" 2>/dev/null || echo "feat: Save carts for later (#7)"; echo; cat "\$out/body" 2>/dev/null; } > "\$out/message"
  tree=\$(git -C "\$origin" rev-parse "refs/heads/feat/saved-carts^{tree}")
  squash=\$(git -C "\$origin" commit-tree "\$tree" -p refs/heads/main -F "\$out/message")
  git -C "\$origin" update-ref refs/heads/main "\$squash"
  git -C "\$origin" update-ref -d refs/heads/feat/saved-carts
  : > "\$out/merged"
fi
SH
chmod +x "$HOME/.keep/gh"
printf 'export PATH="$HOME/.keep:$PATH"\n' >> "$HOME/.zshenv"
