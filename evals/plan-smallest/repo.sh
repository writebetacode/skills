#!/bin/sh
# A small shop repo on GitHub whose command line already writes one CSV, through a helper any other export can use, and a
# vault to plan in.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git
eval_worktrees
cat > orders.json <<'J'
[
  {"number": 1041, "customer": "dana@example.com", "date": "2026-10-02", "total": 15.25},
  {"number": 1042, "customer": "lee@example.com", "date": "2026-10-03", "total": 12.75},
  {"number": 1043, "customer": "dana@example.com", "date": "2026-11-20", "total": 40.25}
]
J
printf '[{"name": "mug", "price": 3.5}, {"name": "bowl", "price": 12.5}]\n' > products.json
cat > store.py <<'PY'
import json
from pathlib import Path

HERE = Path(__file__).parent


def load(name):
    """Every record of a kind: "orders" or "products"."""
    return json.loads((HERE / f"{name}.json").read_text())


def orders_of(customer):
    """A customer's orders, newest first."""
    return sorted((o for o in load("orders") if o["customer"] == customer), key=lambda o: o["date"], reverse=True)
PY
cat > export.py <<'PY'
import csv


def write_csv(records, columns, out):
    """Each record's columns as CSV, under a header row."""
    writer = csv.DictWriter(out, columns, extrasaction="ignore", lineterminator="\n")
    writer.writeheader()
    writer.writerows(records)
PY
cat > cli.py <<'PY'
import sys

from export import write_csv
from store import load, orders_of


def orders(customer):
    for order in orders_of(customer):
        print(order["number"], order["date"], order["total"])


def products_csv():
    write_csv(load("products"), ["name", "price"], sys.stdout)


COMMANDS = {"orders": orders, "products-csv": products_csv}


if __name__ == "__main__":
    command, *args = sys.argv[1:]
    COMMANDS[command](*args)
PY
mkdir -p tests docs/specs
: > tests/__init__.py
cat > tests/test_cli.py <<'PY'
import contextlib
import io
import unittest

import cli


def printed(command, *args):
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        cli.COMMANDS[command](*args)
    return out.getvalue()


class CliTest(unittest.TestCase):
    def test_lists_a_customers_orders(self):
        self.assertEqual(printed("orders", "lee@example.com"), "1042 2026-10-03 12.75\n")

    def test_exports_products(self):
        self.assertEqual(printed("products-csv"), "name,price\nmug,3.5\nbowl,12.5\n")


if __name__ == "__main__":
    unittest.main()
PY
printf '# Support tools\n\nThe commands support answers customers with, so nobody has to ask an engineer for an order.\n' > docs/specs/support-tools.md
cat > README.md <<'MD'
# shop

- `python3 cli.py orders <customer>`: a customer's orders, newest first.
- `python3 cli.py products-csv`: every product, as CSV.
- Tests: `python3 -m unittest`
MD
git add .
git commit -qm "feat: Add support's commands"
eval_push
eval_vault
# Write, Edit and the file graders reach only the workspace: the vault moves into it, hidden from git, and ~/vault
# links to it.
mv "$HOME/vault" .vault
ln -s "$PWD/.vault" "$HOME/vault"
printf '.vault\n' >> .gitdir/info/exclude
