#!/bin/sh
# Works out the next release from the conventional commits on origin's default branch, fetched with its tags, since
# the last v<major>.<minor>.<patch> tag, skipping pre-release and build tags like v1.3.0-rc.1 (none: all of them).
# Prints `<last tag | none> <next version>`, then each commit to release, oldest first, merges and chore(release) ones
# skipped, as `<group><TAB><full hash><TAB><subject>`. Its group: Breaking (a `!` just before the colon, or a
# BREAKING CHANGE: footer), else Features (feat), Fixes (fix, perf) or Other.
# The version: the last tag bumped by its biggest group: Breaking: major (minor below 1.0.0); Features: minor; Fixes:
# patch. No tag: 0.1.0. Exit 3, saying why: nothing calls for a release. Exit 2: anything else failed.
# An argument is the user's own choice, used in place of that version: major, minor or patch bumps the last tag by
# that part (no tag: 0.0.0), and a version (1.4.0 or v1.4.0) is used as given. When the commits called for another
# version, stderr also says `commits call for <that | no release>; using <version>`. Commits that call for no release
# then release anyway; no commits at all still exits 3.
# Usage: next-version.sh [<version> | major | minor | patch]
want=${1:-}
case $want in
  '' | major | minor | patch) ;;
  *) want=${want#v}
     case $want in
       *[!0-9.]* | .* | *..* | *. | *.*.*.*) want=bad ;;
       *.*.*) ;;
       *) want=bad ;;
     esac
     [ "$want" != bad ] || { echo "usage: next-version.sh [<major>.<minor>.<patch> | major | minor | patch]" >&2; exit 2; } ;;
esac
default=$("$(dirname "$0")/../../bin/default-branch.sh") || exit 2
git fetch --quiet --tags origin "$default" || { echo "couldn't fetch $default from origin" >&2; exit 2; }
head=origin/$default
if tag=$(git describe --tags --abbrev=0 --match 'v[0-9]*.[0-9]*.[0-9]*' --exclude '*[-+]*' "$head" 2>/dev/null); then range=$tag..$head; else tag=none range=$head; fi

bump=0 commits= tab=$(printf '\t')
nl='
'
for c in $(git rev-list --reverse --no-merges "$range"); do
  subject=$(git log -1 --format=%s "$c")
  case $subject in 'chore(release)'*) continue ;; esac
  if printf '%s\n' "$subject" | grep -qE '^[A-Za-z]+(\([^)]*\))?!:' ||
    git log -1 --format=%b "$c" | grep -qE '^BREAKING[ -]CHANGE:'; then group=Breaking b=3
  elif printf '%s\n' "$subject" | grep -qE '^feat(\([^)]*\))?:'; then group=Features b=2
  elif printf '%s\n' "$subject" | grep -qE '^(fix|perf)(\([^)]*\))?:'; then group=Fixes b=1
  else group=Other b=0
  fi
  [ "$b" -gt "$bump" ] && bump=$b
  commits=$commits$group$tab$c$tab$subject$nl
done

[ -n "$commits" ] || { echo "Nothing to release since $tag: no commits since it" >&2; exit 3; }
# calls: the version the commits call for; empty when they call for no release.
if [ "$tag" = none ]; then
  major=0 minor=0 patch=0 calls=0.1.0
else
  [ "$bump" -gt 0 ] || [ -n "$want" ] || { echo "Nothing to release since $tag: no feat, fix, perf or breaking commit since it" >&2; exit 3; }
  v=${tag#v} major=${v%%.*} rest=${v#*.} minor=${rest%%.*} patch=${rest#*.}
  patch=${patch%%[!0-9]*}
  case $major.$minor.$patch in *[!0-9.]* | .* | *..* | *.) echo "can't read $tag as v<major>.<minor>.<patch>" >&2; exit 2 ;; esac
  if [ "$bump" -eq 3 ] && [ "$major" -gt 0 ]; then calls=$((major + 1)).0.0
  elif [ "$bump" -ge 2 ]; then calls=$major.$((minor + 1)).0
  elif [ "$bump" -eq 1 ]; then calls=$major.$minor.$((patch + 1))
  else calls=
  fi
fi
case $want in
  '') version=$calls ;;
  major) version=$((major + 1)).0.0 ;;
  minor) version=$major.$((minor + 1)).0 ;;
  patch) version=$major.$minor.$((patch + 1)) ;;
  *) version=$want ;;
esac
[ "$version" = "$calls" ] || echo "commits call for ${calls:-no release}; using $version" >&2
printf '%s %s\n' "$tag" "$version"
printf '%s' "$commits"
