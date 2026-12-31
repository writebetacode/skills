# wbc's code

`wbc` is the command every skill runs. A line like `wbc pr merge --why 2` goes through these, in order:

1. `bin/wbc` finds Node and starts `src/main.ts`, which hands the line to `src/wbc.ts`.
2. `src/commands.ts` finds the command by its first one or two words, in the tables each folder's `commands.ts` holds.
3. That table row reads the words and options, then calls the folder's own code: here `mergePull` in `src/pulls/pull.ts`, which has `src/pulls/squash.ts` write the message and `src/hosts/pick.ts` choose GitHub or GitLab.
4. What it returns is printed, a row with `ends: true` adding on stderr how a report to the user reads. It says no by throwing: `Refused` (exit 1), `UsageError` (exit 2) or `Asks`, a question only the user can answer (exit 4).

## src

One folder per job. Only what every job shares sits loose.

| Where | Commands | What it holds |
| --- | --- | --- |
| `ai/` | `ai` | The AI tools the skills run under, a file each behind the shape in `types.ts`: where each keeps its instructions, settings and plugins, how it writes a permission, and how its logs read as sessions. `pick.ts` tells which one this is and which are set up, `list.ts` what each of those is good at |
| `build/` | `next`, `start`, `done`, `plan` | Building a plan or a request a step at a time. `next.ts` works out the step, `steps.ts` words it, `place.ts` finds the plan, `plan.ts` reads its files, `specs.ts` keeps its specs, `spec-commits.ts` tells which a branch lacks, `worktree.ts` its checkouts, `needs.ts` which PRs can start, `order.ts` the order to do them in, `tools.ts` which are for the tool it runs in, `tick.ts` records how far it's got |
| `repo/` | `repo`, `lint` | Facts about a repo that every skill needs alike: its main checkout, default branch, name, ticket, related repos, and in `address.ts` what its remote's address says. Linting its Markdown |
| `branches/` | `branch`, `copy` | Making, renaming, merging, rebasing and cleaning up branches; throwaway copies of a checkout. `made.ts` records which worktrees `wbc` made, so it removes no other |
| `commits/` | `commit` | The commit the user asks for, and what every other one goes through too: its message's format, and committing only the files named |
| `pulls/` | `pr`, `thread` | Pull and merge requests, their checks, squash messages and threads |
| `comments/` | `comment` | Changing or deleting a comment you posted, on a pull request or a ticket |
| `reviews/` | `review` | A review: setting one up, with the brief its drafter gets, the diff it reads, its file, and posting it |
| `tickets/` | `ticket` | Tickets on any tracker |
| `day/` | `day` | What `daily` gathers: what waits on you, what you did, your coding sessions |
| `release/` | `release` | The next version, the changelog, version files, tags and publishing. `draft.ts` puts the first three on a branch, `ship.ts` takes that to the published release |
| `vault/` | `vault` | The knowledge vault. `save.ts` files a save, `note.ts` changes one note, `plan-hub.ts` and `history.ts` change a hub without losing a line, `links.ts` says where a link leads, `check.ts` finds what's wrong |
| `setup/` | `setup` | What `/wbc:setup` changes: the running tool's settings, the status line, a vault's layout, lines in an instruction file. `cli.ts` says which tool that is, where its files are and what another tool's instructions would add |
| `hosts/` | none | GitHub, GitLab and Jira, a set of files each, behind the shapes in `types.ts`. `pick.ts` chooses one, `tool.ts` runs its command-line tool, and `daily` reads through `reader.ts`, which can't send |
| `commands.ts` | `--version` | Joins the folders' tables, and holds the ones for `build/` and `lint` itself |
| `main.ts` | none | What `bin/wbc` starts |
| `git.ts` | none | Everything asked of git: `git` itself, the user's settings put aside, and each question more than one folder asks (which branch is out, whether there's one of that name, what has changed) |
| `patch.ts` | none | How a diff is asked for, and the one reader of what it says |
| `shell.ts` | none | Running other programs, reading and writing files, temp folders, `Refused` and `Asks` |
| `when.ts` | none | Days and moments, in the user's own time zone |
| `usage.ts` | none | How a command's words and options are declared and read |
| `wbc.ts` | none | A command line in, its output and exit code out |

## test

The same folders, each test beside the others for the code it covers. A `.ts` file with no `.test` in its name is a helper: `test/world.ts` makes up a home, repo, plan and vault for any test, its git set as awkwardly as a user's may be (`AWKWARD`), `test/hosts/hosts.ts` stands in for `gh` and `glab`, answering from `test/hosts/answers/`. `outside/` tests what isn't in `src`: `bin/wbc`, `scripts/check.py`, the evals' graders, stand-ins and `suite.sh`, the commands the skills name, this repo's own hook and skill script, and this map.

From `cli/`: `node --test 'test/pulls/*.test.ts'` runs one folder's, `npm run fix` formats, `npm run types` checks types, `npm run lint` holds the code to `biome.json` and the rules of our own in `lint/`. All of it: `python3 scripts/check.py --cli` from the repo's root.

## What it keeps

- `${XDG_STATE_HOME:-~/.local/state}/wbc/`: the place of a request with no plan, and which checkouts it made and what set each up. `${XDG_CACHE_HOME:-~/.cache}/wbc/node/`: Node's copy of this code.
- In a repo's main checkout: the plans' checkouts, in `.worktrees/`, and `setup`'s gitignored `CLAUDE.local.md`, written by `wbc setup lines`.

## Adding to it

- A command: a row in its folder's `commands.ts`, its work in another file there, its test in the same folder of `test`.
- Anything one host does its own way: in that host's files, never in the folder that asks for it. The same for an AI tool, in its file in `src/ai/`.
- A folder, or a file loose in `src`: a row above. `test/outside/layout.test.ts` holds this map to what's there.

## Taking care with the TypeScript

Bugs here keep coming from two places: a thing worked out again a second way, and an answer from outside taken at its word. The types see neither.

- Before a helper of your own: the one there, in `src/git.ts`, `src/patch.ts`, `src/shell.ts`, `src/when.ts` or `src/repo/address.ts`. A question a second place asks moves there, and both call it. Never a second reader of a patch, an address, a note or a day.
- git: through `git`, `ask` or `says`, never `run`. A setting or shell variable of a user's that changes what it says: the other way in `AWKWARD` (`test/world.ts`) first, to see a test fail, then in `PLAIN` or `PLAINLY`. One that says what they want done (`rebase.autoStash`) or guards them (`safe.bareRepository`) stays theirs: work with it.
- A branch: by its whole name, from `headOf` or `originsOf`, fetched by `fetchBranch` in `src/branches/branch.ts`. git takes `main` for a tag of that name first, and `origin/main` for a branch here called that. Its name back: `branchIn`, or `readable` for a person.
- A file's name out of git: a list asked for with `-z`, or `filesIn` off a patch. `newFiles` for untracked ones: git lists another checkout that sits in this one as a folder, `x/`, never to be read as part of it.
- What another program prints, and `JSON.parse`: typed by what's always there, every other field optional, tried against what it says when the thing is empty, missing, deleted or renamed.
- `as` tells the compiler, and checks nothing: a list `as const` with the type taken from it, `find` in that list or `keysOf` instead. One that has to stay: a `biome-ignore` saying why it holds.
- A file in the vault or a plan: `readText`, which waits while a synced folder holds it. One someone else could be reading: `writeWhole`. Work in a temp folder: `inTemp`, gone even when it throws.
- A failure swallowed (an exit code not read, `?? ""`, an empty `catch`) reads as an answer: say which one it stands for, or refuse.

The lint and `tsc` hold the names, `-z`, `run("git")`, `readText`, import cycles and unexplained `as`; the next mistake a pattern can catch goes in `lint/`, with a case in `test/outside/lint.test.ts`. They can't see a file or branch name put in a pattern, a list compared line by line, a time zone, a Windows line ending, or a clean-up that takes work with it: each needs a test with an awkward name, day or file in it.
