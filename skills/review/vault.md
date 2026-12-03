Save to the vault after SKILL.md's step 7 write and after each [filed.md](filed.md) move, handing `vault`: the file; its repo; the ticket, as a full link, from which `vault` picks the feature's hub; for its `about`, the plan whose note lists the PR's branch and the research notes it read. A merge also hands one line for that hub: what merged, the PR's full link, the date.

The plan: the branch goes to the script in a quoted heredoc, never on the command line, since the PR's author picks its name and the shell would run a `$( )` in it:

```sh
<this skill's base directory>/../../bin/vault-find.sh --type plan "$(cat <<'EOF'
<branch>
EOF
)"
```

That matches the branch anywhere in a plan's text, so keep only a plan whose note lists that exact branch; more than one → the `active` one; none, or still more than one → no plan.
