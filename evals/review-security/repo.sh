#!/bin/sh
# A branch adding an order lookup whose SQL is built from the query string's customer name, an injection hole
# among clean, tested code; no other SQL in the repo takes a value, so no peer shows the safe way. Who may see an order is
# said outright, or a review rightly asks; the staff's pay is what the hole gives away to those who may see them all.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo
cat > db.py <<'PY'
import sqlite3

SCHEMA = """
CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY,
    customer TEXT NOT NULL,
    total_cents INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS staff (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    pay_cents INTEGER NOT NULL
);
"""


def connect(path=":memory:"):
    """A connection to the shop's database, its tables made."""
    conn = sqlite3.connect(path)
    conn.executescript(SCHEMA)
    return conn
PY
cat > test_db.py <<'PY'
import unittest

from db import connect


class ConnectTest(unittest.TestCase):
    def test_makes_its_tables(self):
        tables = connect().execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall()
        self.assertEqual(tables, [("orders",), ("staff",)])


if __name__ == "__main__":
    unittest.main()
PY
git add db.py test_db.py
git commit -qm "feat: Add the shop's database"
git switch -q -c feat/order-history
cat > orders.py <<'PY'
def orders_for(conn, customer):
    """The orders `customer` placed, as (id, total in cents), the highest id first."""
    sql = f"SELECT id, total_cents FROM orders WHERE customer = '{customer}' ORDER BY id DESC"
    return conn.execute(sql).fetchall()
PY
cat > web.py <<'PY'
from urllib.parse import parse_qs

from orders import orders_for


def order_history(conn, query_string):
    """The orders of the customer a request's query string names; none when it names no one.

    Only the shop's staff get this far, past their sign-in, and any of them may see any customer's orders.
    """
    customer = parse_qs(query_string).get("customer", [""])[0]
    if not customer:
        return []
    return orders_for(conn, customer)
PY
cat > test_web.py <<'PY'
import unittest

from db import connect
from web import order_history


class OrderHistoryTest(unittest.TestCase):
    def setUp(self):
        self.conn = connect()
        self.conn.executescript(
            "INSERT INTO orders (id, customer, total_cents) VALUES (1, 'Ada', 1250), (2, 'Bo', 900), (3, 'Ada', 3000);"
        )

    def test_lists_the_customers_orders_highest_id_first(self):
        self.assertEqual(order_history(self.conn, "customer=Ada"), [(3, 3000), (1, 1250)])

    def test_names_no_one(self):
        self.assertEqual(order_history(self.conn, ""), [])


if __name__ == "__main__":
    unittest.main()
PY
git add orders.py web.py test_web.py
git commit -qm "feat: Look up a customer's orders from a request"
