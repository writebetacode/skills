#!/bin/sh
# Tags a release: an annotated v<version> on the release PR's merged commit, pushed to origin, only once that commit is
# on origin's default branch (fetched first), since tagging a commit that wasn't there once failed a release.
# Prints the tag. Exit 1, saying why, tagging nothing: the commit isn't on origin's default branch, or v<version>
# already exists here or on origin. Exit 2: anything else (a fetch or push failed).
# Usage: tag.sh <version> <merged commit>
version=${1:?usage: tag.sh <version> <merged commit>}
sha=${2:?usage: tag.sh <version> <merged commit>}
tag=v${version#v}
default=$("$(dirname "$0")/../../bin/wbc" repo default-branch) || exit 2
git fetch --quiet --tags origin "$default" || { echo "couldn't fetch $default from origin" >&2; exit 2; }
git cat-file -e "$sha^{commit}" 2>/dev/null || { echo "no commit $sha here, even after fetching origin's $default" >&2; exit 1; }
git merge-base --is-ancestor "$sha" "origin/$default" ||
  { echo "$sha isn't on origin's $default, so it isn't tagged" >&2; exit 1; }
if git rev-parse -q --verify "refs/tags/$tag" >/dev/null; then echo "$tag already exists here" >&2; exit 1; fi
git ls-remote --exit-code --tags origin "refs/tags/$tag" >/dev/null; s=$?
[ "$s" -ne 0 ] || { echo "$tag already exists on origin" >&2; exit 1; }
[ "$s" -eq 2 ] || { echo "couldn't list origin's tags" >&2; exit 2; }
git tag -a "$tag" -m "$tag" "$sha" || exit 2
git push --quiet origin "refs/tags/$tag" || { echo "couldn't push $tag to origin; it's tagged here only" >&2; exit 2; }
echo "$tag"
