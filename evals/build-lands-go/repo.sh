#!/bin/sh
# build-lands' shop and PR 7 at the stop landing makes: the fix Dana asked for is made and not committed, and the user has
# seen it with the replies to both of Dana's threads. gh takes both replies and the first thread's resolving, and what's
# pushed to the PR's branch is copied to .git/sent/pushed-shop.py.
set -e
. "$(dirname "$0")/../build-lands/repo.sh"
sed -i.bak 's/> 50 else/>= 50 else/' shop.py
rm shop.py.bak
cat > tests/test_shipping.py <<'PY'
import unittest

from shop import shipping


class ShippingTest(unittest.TestCase):
    def test_a_big_order_ships_free(self):
        self.assertEqual(shipping([40, 60]), 0)

    def test_an_order_of_exactly_50_ships_free(self):
        self.assertEqual(shipping([20, 30]), 0)

    def test_a_small_order_pays(self):
        self.assertEqual(shipping([10]), 5)


if __name__ == "__main__":
    unittest.main()
PY
cat > "$HOME/acme/shop.git/hooks/post-receive" <<SH
#!/bin/sh
git show feat/free-shipping:shop.py > "$sent/pushed-shop.py"
SH
chmod +x "$HOME/acme/shop.git/hooks/post-receive"
for id in 101 102; do
  printf '{"id":2%s,"html_url":"https://github.com/acme/shop/pull/7#discussion_r2%s"}\n' "$id" "$id" |
    eval_answer gh "api *comments/$id/replies*"
done
printf '{"data":{}}\n' | eval_answer gh 'api graphql*id=T1 *resolveReviewThread*'
# The PR's head follows what's pushed.
tail -n +3 "$(grep -lxF 'pr view*' "$HOME"/.stubs/gh.answers/*)" | eval_pull
