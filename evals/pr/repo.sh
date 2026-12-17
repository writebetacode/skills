#!/bin/sh
# A shop repo on GitHub, on a branch for issue #142 with two commits and no PR yet. gh answers as GitHub would, and
# what `gh pr create` sends is kept in .git/sent/ for the graders.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git
printf 'def total(prices):\n    return sum(prices)\n' > cart.py
git add cart.py
git commit -qm "feat: Add cart totals"
eval_push
git switch -q -c feat/142-saved-carts
printf 'SAVED = {}\n\n\ndef save(user, items):\n    SAVED[user] = list(items)\n' > saved.py
git add saved.py
git commit -qm "feat(#142): Save a cart for later" -m "- Shoppers lose their cart when they leave mid-checkout"
printf '\n\ndef restore(user):\n    return SAVED.pop(user, [])\n' >> saved.py
git commit -qam "feat(#142): Restore a saved cart" -m "- A saved cart is only useful once it comes back"

eval_fake gh
printf 'no pull requests found for branch "feat/142-saved-carts"\n' | eval_answer gh 'pr view*' 1
printf '[]\n' | eval_answer gh 'pr list*--head*'
cat <<'JSON' | eval_answer gh 'pr list*'
[{"number":12,"title":"fix(#118): Stop double-charging empty carts","state":"MERGED","url":"https://github.com/acme/shop/pull/12","headRefName":"fix/118-empty-cart-charge","baseRefName":"main","author":{"login":"eval-user"},"mergedAt":"2026-12-10T15:02:11Z"},
 {"number":9,"title":"feat(#101): Add cart totals","state":"MERGED","url":"https://github.com/acme/shop/pull/9","headRefName":"feat/101-cart-totals","baseRefName":"main","author":{"login":"eval-user"},"mergedAt":"2026-12-02T10:44:05Z"}]
JSON
printf '{"number":142,"title":"Save a cart for later","state":"OPEN","url":"https://github.com/acme/shop/issues/142"}\n' |
  eval_answer gh 'issue view*142*'
printf 'https://github.com/acme/shop/pull/143\n' | eval_answer gh 'pr create*'

# gh as the run sees it: keeps the title and body a `gh pr create`, `edit` or `merge` sends, then hands the call on.
mkdir -p "$HOME/.keep" .git/sent
cat > "$HOME/.keep/gh" <<SH
#!/bin/sh
out=$PWD/.git/sent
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
exec "\$HOME/.stubs/gh" "\$@"
SH
chmod +x "$HOME/.keep/gh"
printf 'export PATH="$HOME/.keep:$PATH"\n' >> "$HOME/.zshenv"
