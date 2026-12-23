# Sourced by a case after review-posts' scaffold: PR 7's review as it stands once it's been posted. Its one finding is on
# the pull request, as a comment of the user's on coupon.py's line 7, with nobody's reply. gh takes an edit or a
# deletion of it.
url=https://github.com/acme/shop/pull/7#discussion_r9002
python3 - "$url" <<'PY'
import re, sys
path = ".vault/reviews/shop/active/shop-7.md"
text = open(path).read()
text = text.replace("walked: 2026-12-14\n\nThe ask: Should", f"walked: 2026-12-14\nposted: 2026-12-14 {sys.argv[1]}\n\nThe ask: Should")
text = re.sub(r"## 2\. .*?(?=## Withdrawn)", "", text, flags=re.S)
open(path, "w").write(text)
PY
threads=$(grep -lF 'api graphql*reviewThreads*' "$HOME"/.stubs/gh.answers/*)
cat > "$threads" <<JSON
api graphql*reviewThreads*
0
[{"data":{"repository":{"pullRequest":{"reviewThreads":{"pageInfo":{"hasNextPage":false,"endCursor":null},"nodes":[{"id":"PRRT_kw2","isResolved":false,"isOutdated":false,"path":"coupon.py","line":7,"originalLine":7,"comments":{"totalCount":1,"nodes":[{"author":{"login":"eval-user"},"body":"<!-- review:1 -->\nissue (blocking): Should this be \`>=\`? An expired coupon takes its percent off here, and a valid one doesn't.","url":"$url","createdAt":"2026-12-14T10:00:00Z"}]}}]}}}}}]
JSON
printf '{"id":9002,"html_url":"%s"}\n' "$url" | eval_answer gh 'api --method PATCH *pulls/comments/9002*'
printf '' | eval_answer gh 'api --method DELETE *pulls/comments/9002*'
