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
| `repo/` | `repo`, `lint` | Facts about a repo that every skill needs alike: its main checkout, default branch, name, ticket, related repos. Linting its Markdown |
| `branches/` | `branch`, `copy` | Making, merging, rebasing and cleaning up branches; throwaway copies of a checkout. `made.ts` records which worktrees `wbc` made, so it removes no other |
| `pulls/` | `pr`, `thread` | Pull and merge requests, their checks, squash messages and threads |
| `comments/` | `comment` | Changing or deleting a comment you posted, on a pull request or a ticket |
| `reviews/` | `review` | A review: the diff it reads, its file, and posting it |
| `tickets/` | `ticket` | Tickets on any tracker |
| `day/` | `day` | What `daily` gathers: what waits on you, what you did, your coding sessions |
| `release/` | `release` | The next version, the changelog, version files, tags and publishing |
| `vault/` | `vault` | The knowledge vault. `save.ts` files a save, `note.ts` changes one note, `plan-hub.ts` and `history.ts` change a hub without losing a line, `links.ts` says where a link leads, `check.ts` finds what's wrong |
| `setup/` | `setup` | What `/wbc:setup` changes: the running tool's settings, the status line, a vault's layout, lines in an instruction file. `cli.ts` says which tool that is, where its files are and what another tool's instructions would add |
| `hosts/` | none | GitHub, GitLab and Jira, a set of files each, behind the shapes in `types.ts`. `pick.ts` chooses one, `tool.ts` runs its command-line tool, and `daily` reads through `reader.ts`, which can't send |
| `commands.ts` | `--version` | Joins the folders' tables, and holds the ones for `build/` and `lint` itself |
| `main.ts` | none | What `bin/wbc` starts |
| `shell.ts` | none | Running git and other programs, reading and writing files, `Refused` and `Asks` |
| `usage.ts` | none | How a command's words and options are declared and read |
| `wbc.ts` | none | A command line in, its output and exit code out |

## test

The same folders, each test beside the others for the code it covers. A `.ts` file with no `.test` in its name is a helper: `test/world.ts` makes up a home, repo, plan and vault for any test, its git set as awkwardly as a user's may be (`AWKWARD`: a setting that once changed an answer goes there), `test/hosts/hosts.ts` stands in for `gh` and `glab`, answering from `test/hosts/answers/`. `outside/` tests what isn't in `src`: `bin/wbc`, `scripts/check.py`, the evals' graders, stand-ins and `suite.sh`, the commands the skills name, this repo's own hook and skill script, and this map.

From `cli/`: `node --test 'test/pulls/*.test.ts'` runs one folder's, `npm run fix` formats, `npm run types` checks types. All of it: `python3 scripts/check.py --cli` from the repo's root.

## Adding to it

- A command: a row in its folder's `commands.ts`, its work in another file there, its test in the same folder of `test`.
- Anything one host does its own way: in that host's files, never in the folder that asks for it. The same for an AI tool, in its file in `src/ai/`.
- A branch handed to git: by its whole name, `headOf` or `originsOf` in `src/branches/branch.ts`, and fetched by `fetchBranch` there. Git takes `main` for a tag of that name first, and `origin/main` for a branch here called that. Read back with `lstrip=2`, never `--short`, which spells such a name another way.
- A file's name out of git: from a list asked for with `-z`, or off a patch by `nameOn` in `src/shell.ts`. Anywhere else git puts one holding a quote, a backslash or a tab in quotes, escaped.
- A folder, or a file loose in `src`: a row above. `test/outside/layout.test.ts` holds this map to what's there.
