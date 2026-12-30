#!/bin/sh
# vault-save's shop repo and vault, with a rule of the user's own at the end of the vault's guide.
set -e
sh "$(dirname "$0")/../vault-save/repo.sh"
printf '\nEach new line on a hub opens with its area, in capitals and square brackets: `[CART]`, `[SEARCH]`.\n' \
  >> '.vault/Vault guide.md'
