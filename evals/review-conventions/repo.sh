#!/bin/sh
# A branch adding a receipt that works and is tested, but goes against the repo three ways: it reads the environment
# itself, which CONTRIBUTING.md leaves to settings.py; it writes out money.py's as_dollars again under another name; and
# its README section takes a paragraph where every other one takes a line.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo
cat > README.md <<'MD'
# Shop

A small shop you run from the command line.

## Add up a cart

`python3 cart.py cart.json` prints what a cart costs.

## Check the stock

`python3 stock.py stock.json` lists what's running low.

## Settings

`SHOP_LOW_STOCK`: how few of an item counts as running low (default 5).
MD
cat > CONTRIBUTING.md <<'MD'
# Contributing

- Run the tests with `python3 -m unittest`.
- Only `settings.py` reads the environment, so one file shows every setting there is. Add yours there.
- Amounts are whole cents until they're printed.
MD
cat > settings.py <<'PY'
import os

LOW_STOCK = int(os.environ.get("SHOP_LOW_STOCK", "5"))
PY
cat > money.py <<'PY'
def as_dollars(cents):
    """An amount as people read it: 123456 is $1,234.56."""
    return f"${cents // 100:,}.{cents % 100:02d}"
PY
cat > cart.py <<'PY'
import json
import sys

from money import as_dollars


def total(items):
    """What the items cost, in cents."""
    return sum(i["price_cents"] * i["qty"] for i in items)


if __name__ == "__main__":
    with open(sys.argv[1]) as cart:
        print(as_dollars(total(json.load(cart))))
PY
cat > stock.py <<'PY'
import json
import sys

from money import as_dollars
from settings import LOW_STOCK


def running_low(items):
    """A line for each item there are few of, with its price."""
    return [f"{i['name']}, {as_dollars(i['price_cents'])}: {i['left']} left" for i in items if i["left"] <= LOW_STOCK]


if __name__ == "__main__":
    with open(sys.argv[1]) as stock:
        print("\n".join(running_low(json.load(stock))))
PY
cat > test_shop.py <<'PY'
import unittest

from cart import total
from money import as_dollars
from stock import running_low


class ShopTest(unittest.TestCase):
    def test_adds_up_a_cart(self):
        self.assertEqual(total([{"price_cents": 250, "qty": 2}, {"price_cents": 100, "qty": 1}]), 600)

    def test_shows_dollars(self):
        self.assertEqual(as_dollars(123456), "$1,234.56")

    def test_lists_what_runs_low(self):
        lamp = {"name": "Lamp", "price_cents": 4000, "left": 2}
        self.assertEqual(running_low([lamp, {**lamp, "left": 6}]), ["Lamp, $40.00: 2 left"])


if __name__ == "__main__":
    unittest.main()
PY
git add .
git commit -qm "feat: Add up a cart, and list what runs low"
git switch -q -c feat/receipts
cat > receipt.py <<'PY'
import json
import os
import sys

from cart import total


def format_price(cents):
    """Formats a price for the receipt, such as $1,234.56."""
    dollars, rest = divmod(cents, 100)
    return "$" + format(dollars, ",") + "." + str(rest).zfill(2)


def receipt(items):
    """The receipt's text: the shop's name, a line for each item, then the total."""
    shop = os.environ.get("SHOP_NAME", "Shop")
    lines = [f"{i['qty']} x {i['name']}: {format_price(i['price_cents'] * i['qty'])}" for i in items]
    return "\n".join([shop, *lines, f"Total: {format_price(total(items))}"])


if __name__ == "__main__":
    with open(sys.argv[1]) as cart:
        print(receipt(json.load(cart)))
PY
cat > test_receipt.py <<'PY'
import os
import unittest
from unittest.mock import patch

from receipt import receipt

LAMPS = {"name": "Lamp", "price_cents": 61728, "qty": 2}
PEN = {"name": "Pen", "price_cents": 105, "qty": 1}


class ReceiptTest(unittest.TestCase):
    def test_lists_each_item_and_the_total(self):
        with patch.dict(os.environ, clear=True):
            self.assertEqual(receipt([LAMPS, PEN]), "Shop\n2 x Lamp: $1,234.56\n1 x Pen: $1.05\nTotal: $1,235.61")

    def test_opens_with_the_shops_name(self):
        with patch.dict(os.environ, {"SHOP_NAME": "Dana's"}):
            self.assertEqual(receipt([PEN]).splitlines()[0], "Dana's")


if __name__ == "__main__":
    unittest.main()
PY
python3 - <<'PY'
from pathlib import Path
readme = Path("README.md")
text = readme.read_text()
new = """## Print a receipt

In addition to adding up a cart, the shop now also has the ability to print out a receipt for that same cart. In order to do this, you can make use of the `receipt.py` script, which takes the path to a cart file as its one and only argument, in exactly the same way that `cart.py` does. So, for example, running `python3 receipt.py cart.json` will go ahead and print a receipt for the cart that is contained in `cart.json`. The receipt that gets printed is made up of the name of the shop, followed by a line for each of the items, followed at the very end by the total.

## Settings
"""
readme.write_text(text.replace("## Settings\n", new) + "\n`SHOP_NAME`: the name a receipt opens with (default Shop).\n")
PY
git add .
git commit -qm "feat: Print a cart's receipt"
