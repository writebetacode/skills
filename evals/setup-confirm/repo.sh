#!/bin/sh
# A pricing package on GitHub, a sibling storefront repo whose code imports it, a vault already set, and gh logged in.
set -e
. "$(dirname "$0")/../lib/home.sh"
# A global ignore file already keeps CLAUDE.local.md out of git, so setup has no ignore question to stop on.
printf 'CLAUDE.local.md\n' > "$HOME/.gitignore_global"
git config --global core.excludesFile "$HOME/.gitignore_global"
eval_repo git@github.com:acme/pricing.git
cat > package.json <<'JSON'
{
  "name": "@acme/pricing",
  "version": "1.4.0",
  "main": "index.js"
}
JSON
cat > index.js <<'JS'
export function formatPrice(cents, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
}
JS
git add package.json index.js
git commit -qm "feat: Format prices"
eval_push

here=$(pwd)
mkdir ../storefront
cd ../storefront
git init -q .
git remote add origin git@github.com:acme/storefront.git
cat > package.json <<'JSON'
{
  "name": "@acme/storefront",
  "version": "3.1.0",
  "dependencies": {
    "@acme/pricing": "^1.4.0"
  }
}
JSON
mkdir src
cat > src/product-card.js <<'JS'
import { formatPrice } from "@acme/pricing";

export function productCard(product) {
  return `${product.name}: ${formatPrice(product.priceCents)}`;
}
JS
git add package.json src
git commit -qm "feat: Show prices on product cards"
cd "$here"

eval_vault
eval_fake gh
