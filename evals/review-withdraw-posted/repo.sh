#!/bin/sh
# review-posts' shop, its PR 7 and review, that review's finding posted already (lib/posted-review.sh).
set -e
. "$(dirname "$0")/../review-posts/repo.sh"
. "$EVAL_LIB/posted-review.sh"
