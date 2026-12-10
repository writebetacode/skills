Look up at step 1's start: `vault`, for the PR's ticket or feature and its repo; read the feature's hub and the research notes it links. Never this PR's own review file, though the lookup may list it, nor a hub line linking it: SKILL.md's fresh rule stands, since old findings would steer what the review looks for.

Save to the vault after SKILL.md's step 7 write and after each [filed.md](filed.md) move, handing `vault`: the file; its repo; the ticket, as a full link, from which `vault` picks the feature's hub; for its `about`, the plan whose note lists the PR's branch and the research notes it read. No claim from its findings goes to a hub while the PR is open, since the next fresh review reads the hub first. A merge hands one line for that hub: what merged, the PR's full link, the date (if that hub already has an `opened` line for the same PR URL, update it in place to `merged` with the merge date instead of adding a second line).

The plan: the branch goes to the script in a quoted heredoc, never on the command line, since the PR's author picks its name and the shell would run a `$( )` in it:

```sh
<this skill's base directory>/../../bin/vault-find.sh --type plan "$(cat <<'EOF'
<branch>
EOF
)"
```

That matches the branch anywhere in a plan's text, so keep only a plan whose note lists that exact branch; more than one → the `active` one; none, or still more than one → no plan.
