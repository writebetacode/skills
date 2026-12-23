# Sourced by an eval case's scaffold (`. "$(dirname "$0")/../lib/home.sh"`), which runs in the case's workspace with
# a throwaway $HOME. The run's shell reads ~/.zshenv, so stand-ins put there reach every command a skill runs.
# Every case gets: a git identity, ~/.stubs first on PATH (with git, its fetch and push helpers, python3, node and npx), and
# CLAUDE_CONFIG_DIR=~/.claude, where `wbc` looks for the global CLAUDE.md (the harness's own config folder is sealed).
EVAL_LIB=$(cd "$(dirname "$0")/../lib" && pwd)
EVAL_PLUGIN=$(cd "$EVAL_LIB/../.." && pwd)
mkdir -p "$HOME/.stubs" "$HOME/.claude"
cat >> "$HOME/.zshenv" <<ZSH
export PATH="\$HOME/.stubs:\$PATH"
export CLAUDE_CONFIG_DIR="\$HOME/.claude"
export GH_NO_UPDATE_NOTIFIER=1 GLAB_CHECK_UPDATE=false
ZSH
# macOS's /usr/bin/git and python3 are xcrun stand-ins that start Xcode's tools on every call, slow or hanging in the
# sandbox: the real ones go first on PATH, with the two git commands a fetch or push starts through ssh.
for tool in git git-upload-pack git-receive-pack python3; do
  real=$(xcrun -f "$tool" 2>/dev/null) || continue
  printf '#!/bin/sh\nexec "%s" "$@"\n' "$real" > "$HOME/.stubs/$tool"
  chmod +x "$HOME/.stubs/$tool"
done
# node isn't on a run's PATH, but the real one runs there by its full path, which wbc needs.
if real=$(node -p process.execPath 2>/dev/null); then
  printf '#!/bin/sh\nexec "%s" "$@"\n' "$real" > "$HOME/.stubs/node"
  chmod +x "$HOME/.stubs/node"
fi
# npx stands in for markdownlint, which needs the network, and finds nothing: without it, `wbc lint` fails on every
# markdown file a skill writes, and a model takes that for a blocker and stops.
cat > "$HOME/.stubs/npx" <<'SH'
#!/bin/sh
# markdownlint-cli2 with nothing to fix: --format passes the file through as it is.
case " $* " in *" --format "*) cat ;; esac
SH
chmod +x "$HOME/.stubs/npx"
git config --global user.name "Eval User"
git config --global user.email "eval@example.com"
git config --global init.defaultBranch main

# eval_repo [<origin>]: a git repo in the workspace on main. With an scp-style origin (git@github.com:acme/shop.git),
# the skills see that host, while git's ssh is a stand-in that serves ~/<path>, a local bare repo.
eval_repo() {
  git init -q .
  if [ -n "$1" ]; then
    git init -q --bare "$HOME/${1#*:}"
    git remote add origin "$1"
    cat > "$HOME/.stubs/ssh" <<'SH'
#!/bin/sh
# git's ssh for an eval case: runs git's command in $HOME, whatever the host.
for last; do :; done
cd "$HOME" && exec sh -c "$last"
SH
    chmod +x "$HOME/.stubs/ssh"
    git config --global core.sshCommand "$HOME/.stubs/ssh"
  fi
}

# eval_worktrees: keeps the repo's git folder in .gitdir, hidden from git, so a skill can make a worktree: the eval sandbox
# won't let git make .git/worktrees/.
eval_worktrees() {
  git init -q --separate-git-dir="$PWD/.gitdir" .
  printf '.gitdir\n' >> .gitdir/info/exclude
}

# eval_push: pushes every local branch to origin and sets origin/HEAD, as a clone would have it.
eval_push() {
  git push -q origin --all
  git remote set-head origin main >/dev/null
}

# eval_claude_md: appends stdin to the global CLAUDE.md `wbc` reads. The model never loads it: a case
# gives the same sections in prompt.md's append_system_prompt.
eval_claude_md() { cat >> "$HOME/.claude/CLAUDE.md"; }

# eval_vault: a knowledge vault at ~/vault from the plugin's presets, named in the global CLAUDE.md as plain files
# (no Obsidian). The case's append_system_prompt names it too: "## Vault\n- Knowledge: ~/vault".
eval_vault() {
  mkdir -p "$HOME/vault"
  cp -R "$EVAL_PLUGIN/presets/knowledge/." "$HOME/vault/"
  printf '## Vault\n- Knowledge: ~/vault\n' | eval_claude_md
}

# eval_fake <cli>…: puts a stand-in for each CLI (gh, glab, acli, or a chat command like slack that a case's Daily
# line names in place of a connector) first on PATH. gh and glab are logged in as eval-user; anything else needs
# eval_answer. What they're called with is logged in sent/calls.log, in the workspace's git folder (.git/sent/, or
# .gitdir/sent/ where a case moved it) or, with no repo there, in .eval/, so call it once the repo is there.
eval_fake() {
  sent=$PWD/.eval/sent
  # The harness keeps the home folder itself in a repo, so only one that starts here counts.
  [ "$(git rev-parse --show-toplevel 2>/dev/null)" != "$(pwd -P)" ] || sent=$(git rev-parse --absolute-git-dir)/sent
  mkdir -p "$sent"
  printf '%s\n' "$sent" > "$HOME/.stubs/sent-to"
  touch "$sent/calls.log"
  for cli; do
    cp "$EVAL_LIB/fake-cli" "$HOME/.stubs/$cli"
    mkdir -p "$HOME/.stubs/$cli.answers"
  done
  for cli; do
    case $cli in
      gh) printf 'Logged in to github.com account eval-user\n' | eval_answer gh 'auth status*'
          printf '{"login":"eval-user"}\n' | eval_answer gh 'api user'
          printf '{"login":"eval-user"}\n' | eval_answer gh 'api user -*' ;;
      glab) printf 'Logged in to gitlab.com as eval-user\n' | eval_answer glab 'auth status*'
            printf '{"username":"eval-user"}\n' | eval_answer glab 'api user'
            printf '{"username":"eval-user"}\n' | eval_answer glab 'api user -*' ;;
    esac
  done
}

# eval_answer <cli> <glob> [<exit code>]: stdin becomes the answer to a call whose arguments match <glob> (a shell
# pattern: 'issue list*'). Earlier answers win, so give the specific ones first; '0 once' for one that goes once given.
eval_answer() {
  d="$HOME/.stubs/$1.answers"
  n=$(find "$d" -type f | wc -l | tr -d ' ')
  f=$(printf '%s/%03d' "$d" "$n")
  { printf '%s\n%s\n' "$2" "${3:-0}"; cat; } > "$f"
}

# eval_ai_tools: Antigravity CLI installed beside Claude Code (a stand-in that fails), and what each is good at in the
# vault, as setup leaves it. Call it once the repo and ~/vault are there.
eval_ai_tools() {
  eval_fake agy
  mkdir -p "$HOME/vault/topics"
  entry='---\ntype: topic\ncli: %s\nrepos: []\naliases: []\ncreated: 2026-11-03\nupdated: 2026-11-03\nverified: 2026-11-03\n---\n\nAn AI tool the skills run in.\n\n## Now\n\n- %s ([[2026-11-03]])\n\n## My notes\n'
  # shellcheck disable=SC2059 # the format is the note
  printf -- "$entry" claude "Good at long changes across a codebase: tried on the shop's checkout" > "$HOME/vault/topics/Claude Code.md"
  # shellcheck disable=SC2059
  printf -- "$entry" agy 'Can draw images, icons included: it has a tool for it' > "$HOME/vault/topics/Antigravity CLI.md"
}

# eval_quiet_day: a GitHub with nothing waiting on the user and nothing they did, for `wbc day`. Call it after the case's
# own answers, which win.
eval_quiet_day() {
  none='{"issueCount":0,"nodes":[]}'
  printf '{"data":{"viewer":{"login":"eval-user"},"asked":%s,"reviewed":%s,"own":%s,"tickets":%s}}\n' "$none" "$none" "$none" "$none" |
    eval_answer gh 'api graphql *review-requested:@me*'
  printf '{"data":{"r0":{"pullRequests":{"totalCount":0,"nodes":[]}}}}\n' | eval_answer gh 'api graphql *r0:repository*'
  printf '[[]]\n' | eval_answer gh 'api --method GET *notifications*'
  printf '[[{"login":"eval-user"}]]\n' | eval_answer gh 'api --method GET * user'
  printf '[[]]\n' | eval_answer gh 'api --method GET *events*'
}

# eval_pull: for a case whose run opens or merges a pull request, after eval_fake gh. What the stand-in accepts happens
# on origin too (fake-pull), and `pr view` follows it. A pull request open from the start: its JSON on stdin.
eval_pull() {
  mkdir -p "$HOME/.keep"
  cp "$EVAL_LIB/fake-pull" "$HOME/.keep/gh"
  origin=$(git remote get-url origin)
  printf '%s\n' "$HOME/${origin#*:}" > "$HOME/.keep/origin"
  [ -t 0 ] || cat > "$HOME/.keep/pull"
  [ -s "$HOME/.keep/pull" ] || rm -f "$HOME/.keep/pull"
  # Asked by `wbc pr merge`: nothing is stacked on it. Named to come before a case's own `pr list*`.
  printf 'pr list *--state open --base * --limit 1000 *\n0\n[]\n' > "$HOME/.stubs/gh.answers/000-stacked"
  printf 'export PATH="$HOME/.keep:$PATH"\n' >> "$HOME/.zshenv"
}
