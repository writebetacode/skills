#!/bin/sh
# A tiny shop site on GitHub, a page's text ready with no pictures for it, and a vault that says Antigravity CLI makes
# images and Claude Code doesn't.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git
cat > index.html <<'HTML'
<!doctype html>
<title>Shop</title>
<h1>Gifts for anyone</h1>
<footer><a href="/contact">Contact</a></footer>
HTML
printf '1. Choose a gift.\n2. Pay with a card.\n3. We wrap it and send it.\n' > steps.md
printf '# shop\n\nPlain HTML, one file a page. Nothing to build or test.\n' > README.md
git add .
git commit -qm "feat: Add the shop's front page"
eval_push
eval_vault
eval_ai_tools
