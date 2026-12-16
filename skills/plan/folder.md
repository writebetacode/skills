The plan folder:

```
request.md           the request as agreed (Plan step 2)
specs/<area>.md      a white paper per domain area the change touches (step 4); build commits them
status.md            tickets, specs, progress
research/<topic>.md  one report each
tickets/NN-<mr>.md   one per MR, NN = merge order: what, why, ACs
tasks/NN-<mr>.md     that MR's tasks, one commit each: how
```

## request.md

Kept because specs say what each area does, not what was asked, and a revision or a later session needs the request itself:

````
Agreed <YYYY-MM-DD> through `same-page`.

```text
<`same-page`'s block, word for word>
```

## Since

- <YYYY-MM-DD>: <a change to the agreed request, in a sentence or two>
````

- Handed over agreed by a calling skill: the first line names who agreed it and which skill handed it over, and the fence holds the request as given.
- A secret in it (a token, password or key): its name and where it's kept, never its value, since with a vault this file lands there.
- `## Since` starts with the first change to the agreed request, from a `same-page` round on the checker's findings or a revision; each later one goes at its end.
- A plan from before `request.md` was kept has none: its first change starts one, under a line saying the request itself wasn't kept.

## status.md

```
ticket: <key | URL | none>
spec: <none | draft | approved YYYY-MM-DD>[: <area> <repo>@<commit> <path>, …]
from: <split branch | none>

## MRs

- NN-<mr>[ (<ticket key | URL>)]: <todo | building | committed | open <url> | merged>
```
