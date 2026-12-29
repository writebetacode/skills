#!/usr/bin/env python3
"""Skill checks, free and quick: host-table flags vs each CLI's --help (CLIs not installed are skipped), skill links,
orphan files and agents, description budgets, SKILL.md length and files read only through a sibling (both only warn),
pointers to another skill's rules, no hardcoded spec folder, Markdown templates and the vault presets vs markdownlint
(no npx: skipped), a template for each kind the presets' guide names, skills writing records (wbc vault new) running wbc
lint, every skill opening with the voice line, the compaction line in each skill with sibling files, the subagent line
in each skill that starts one, each vault line word for word, no count of words or sentences on what a skill writes,
proposed-improvement statuses, each eval case tagged with a skill, each skill with a case, each case one the eval tool
can read (no claude: skipped), this repo's specs holding intent: no acceptance criteria, at most a 10-minute read, and
wbc (cli/): no script beside it, no package to run it, pinned tools, its tests, types, lint and format. --cli: only
wbc's."""
import itertools, json, os, re, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
errors = []
# Budgets. The description ones are this repo's own, far tighter than Anthropic's 1,024-character limit: every
# description sits in each session's context, Claude Code drops the least-used ones once they outgrow its listing (1% of
# the context window, per https://code.claude.com/docs/en/skills), and a skill without its description stops triggering.
# The total skips user-only skills' (disable-model-invocation), since only theirs stay out of Claude's context. The
# body's length, and reading a file only through a sibling, which Claude may read only part of, both only warn:
# https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
DESC_MAX, DESCS_MAX, BODY_LINES = 55, 520, 500
SPEC_WORDS = 2500  # a 10-minute read: plan/spec-file.md's cap on a spec
VOICE_LINE = ("Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its "
              "rules are already in context. Never for text only an agent reads.")
# Claude Code brings back only the start of each invoked skill's SKILL.md after compacting a session, never its sibling
# files, so a skill with siblings says to read them again.
COMPACT_LINE = ("After a compaction, read again each file your current step names before going on: only this file "
                "comes back by itself.")
# The vault line: VAULT_SAVE_LINE for a skill that keeps records, VAULT_LINE for one that looks things up as well. Like
# VOICE_LINE, each follows a vault skill already loaded instead of loading it again. It goes by wbc, never by what the
# session loaded: a vault set up in one AI tool is found from another whose instructions don't name it. "Skip only
# when": worded as "none set → skip", a run skipped the step without asking wbc. That the caller's next step follows is
# said by `wbc vault save` itself, as it prints what it saved. Nothing says it after a look up: both lines did, and the
# `vault` skill too, while Haiku took the notes it found for its whole reply and stopped a plan or a review there.
VAULT_OPENER = "Vault ("
VAULT_SAVE_LINE = ("Vault (skip only when `${CLAUDE_PLUGIN_ROOT}/bin/wbc vault root` says none is set): `vault` "
                   "skill: save, for each record written, moved or finished and each fact that changes what a hub "
                   "says. Its rules already in context → follow them; don't invoke it again.")
VAULT_LINE = ("Vault (skip only when `${CLAUDE_PLUGIN_ROOT}/bin/wbc vault root` says none is set): `vault` skill: "
              "look up, before reading code or calling tools; save, for each record written, moved or finished and "
              "each fact that changes what a hub says. Its rules already in context → follow them; don't invoke it "
              "again.")
# A cap on words, or a count of sentences. One sentence is a slot's shape, and `<2–4 kebab-case words>` a name's.
_MANY = r"(?:\d+(?:,\d{3})*(?:–\d+)?|two|three|four|five|six|seven|eight|nine|ten)"
CAP = re.compile(rf"(?:≤ ?|\b(?:under|within|at most|up to|max(?:imum)?(?: of)?|(?:fewer|less|no more) than) )"
                 rf"{_MANY} (?:\w+ )?(?:words|sentences)\b"
                 rf"|\b{_MANY} (?:\w+ )?sentences\b|\b{_MANY} words (?:or (?:fewer|less)|at most|max)\b"
                 r"|\b\d+-word\b", re.I)
# A skill that starts a subagent waits for it: Claude Code starts one in the background unless asked to wait, the
# caller's turn ends there, and the turn its reply starts dropped the steps after it (the review file, the walk), on
# every model tried.
SUBAGENT_LINE = ("Each subagent you start: in the foreground (`run_in_background: false` where offered), its reply "
                 "before your next step; only the background on offer → end your turn naming the step its reply "
                 "resumes at.")
SUBAGENT_START = re.compile(r"\b(?:fresh|new|another|second)\b[^.\n]{0,40}\bsubagents?\b"
                            r"|\b(?:start|spawn|launch) [^.\n]{0,30}\bsubagents?\b", re.I)


def check_cli_flags(calls):
    """wbc's tests run its calls to the hosts' tools against stand-ins, which take anything, so an option or a JSON field
    the real tool dropped or renamed is looked up in its own help. `calls`: one a line, its words, options and fields."""
    logins = re.findall(r"[`\"]((?:gh|glab|acli) [^`\"]*)[`\"]", (ROOT / "cli/src/hosts/tool.ts").read_text())
    wanted = {}
    for call in {*calls, *logins}:
        words = list(itertools.takewhile(lambda t: re.fullmatch(r"[a-z][\w-]*", t), call.split()))
        # The words that name the command, not what it's given.
        most = 2 if words[1:2] == ["api"] else 3 if words[0] != "acli" else 5 if words[3:4] in (["comment"], ["link"]) else 4
        fields = re.findall(r"--json ([\w,]+)", call) if words[0] == "gh" else []
        wanted.setdefault(tuple(words[:most]), set()).update(
            re.findall(r"(?<![\w-])--[a-z][\w-]*", call), *(f.split(",") for f in fields))

    def help_text(s):
        with tempfile.TemporaryDirectory() as tmp:
            env = {**os.environ, "HOME": tmp, "XDG_CONFIG_HOME": tmp, "GH_CONFIG_DIR": os.path.join(tmp, "gh"),
                   "GLAB_CONFIG_DIR": os.path.join(tmp, "glab-cli"), "GH_NO_UPDATE_NOTIFIER": "1",
                   "GLAB_CHECK_UPDATE": "false"}
            r = subprocess.run([*s, "--help"], env=env, capture_output=True, text=True, timeout=30)
        return r.returncode, r.stdout + r.stderr

    subs = sorted(s for s in wanted if shutil.which(s[0]))
    with ThreadPoolExecutor(8) as ex:
        helps = dict(zip(subs, ex.map(help_text, subs)))
    for s, (rc, text) in helps.items():
        if rc != 0:
            msg = next((l.strip() for l in text.splitlines() if l.strip()), f"exit {rc}")
            errors.append(f"`{' '.join(s)} --help` failed: {msg}")
            continue
        for name in sorted(wanted[s]):
            if not re.search(rf"(?<![\w-]){re.escape(name)}(?![\w-])", text):
                errors.append(f"wbc calls `{' '.join(s)}` with {name}, which its --help doesn't list")
    for tool in sorted({s[0] for s in wanted} - {s[0] for s in subs}):
        print(f"· {tool} not installed: the options wbc gives it go unchecked", flush=True)


def check_scripts():
    """What comes out the same every time is a wbc command, tested, and alike on macOS and Linux; a script beside it is
    none of that. bin/wbc stays in shell, since it's what looks for Node, and so do the evals' scaffolds."""
    listed = subprocess.run(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], cwd=ROOT,
                            capture_output=True, text=True, check=True).stdout.split("\0")
    for path in sorted({p for p in listed if p}):
        f = ROOT / path
        if path == "bin/wbc" or path.startswith("evals/") or not f.is_file():
            continue
        with f.open("rb") as opened:
            first = opened.readline(200)
        if f.suffix in (".sh", ".bash", ".zsh") or re.match(rb"#!.*[/ ](?:ba|da|k|z)?sh\b", first):
            errors.append(f"{path}: a shell script: make it a wbc command, or TypeScript beside a .claude/ skill or hook")
        elif path.startswith(("bin/", "skills/")) and f.suffix != ".md":
            errors.append(f"{path}: what a skill runs is a wbc command (cli/src/commands.ts), never a file of its own")


def description_words(frontmatter):
    """How many words a description is, on its line or in a block under it."""
    m = re.search(r"^description:(.*(?:\n(?:[ \t].*)?)*)", frontmatter, re.M)
    return len(re.sub(r"^\s*[>|][+-]?\s", " ", m[1]).split()) if m else 0


def anchors_in(text):
    """What a link to each of a file's headings ends with, as GitHub makes it; a `#` line in a code block is none."""
    found, seen = set(), {}
    for line in re.sub(r"^( *)(`{3,}|~{3,}).*?^\1\2", "", text, flags=re.M | re.S).splitlines():
        if m := re.match(r"#{1,6} +(.*?)[ #]*$", line):
            slug = re.sub(r"[^\w\- ]", "", m[1].lower()).replace(" ", "-")
            n = seen[slug] = seen.get(slug, -1) + 1
            found.add(f"{slug}-{n}" if n else slug)
    return found


def check_skills():
    """Progressive disclosure only works if every pointer resolves and every sibling file is pointed at."""
    root, linked, descs, links_from = ROOT, set(), 0, {}
    # .claude/skills/: this repo's own skills, never shipped, held to the same links and budgets.
    for f in sorted([*root.glob("skills/*/*.md"), *root.glob("agents/*.md"), *root.glob(".claude/skills/*/*.md")]):
        t, rel = f.read_text(), f.relative_to(root)
        targets = []
        for path, anchor in re.findall(r"\]\((?![a-z]+:|<)([^)\s#]*)(?:#([^)\s]*))?\)", t):
            target = f.parent / path if path else f
            targets.append(target)
            if anchor and target.is_file() and anchor not in anchors_in(target.read_text()):
                errors.append(f"{rel}: links to #{anchor}, no heading of {os.path.relpath(target, root)}")
        run = [f.parent / l for l in re.findall(r"(?:\$\{CLAUDE_SKILL_DIR\}|<this skill's base directory>)/([\w./-]+\w)", t)]
        run += [root / l for l in re.findall(r"\$\{CLAUDE_PLUGIN_ROOT\}/([\w./-]+\w)", t)]
        targets += run
        for target in targets:
            if not target.exists():
                errors.append(f"{rel}: links to missing {os.path.relpath(target, root)}")
            elif target in run and target.suffix != ".md" and not os.access(target, os.X_OK):
                errors.append(f"{rel}: runs {os.path.relpath(target, root)}, which isn't executable")
            if target != f:  # one to a heading of its own makes nobody load it
                linked.add(target.resolve())
        if "docs/specs" in t:  # repos keep specs elsewhere too: docs/superpowers/specs, openspec/specs…
            errors.append(f"{rel}: names docs/specs: find a repo's spec folders with wbc repo specs")
        if m := re.search(r"(?:as|per) the `[\w-]+` skill \w+", t):
            errors.append(f"{rel}: '{m.group(0)}' points at a skill that may not be loaded: invoke that skill, or inline the rule")
        fm = re.match(r"---\n(.*?)\n---\n", t, re.S)
        if fm:
            n = description_words(fm.group(1))
            if not re.search(r"^disable-model-invocation: true$", fm.group(1), re.M):
                descs += n
            if n > DESC_MAX:
                errors.append(f"{rel}: description is {n} words (budget {DESC_MAX})")
            if f.name == "SKILL.md" and (n := len(t[fm.end():].splitlines())) > BODY_LINES:
                print(f"· {rel}: body is {n} lines, over {BODY_LINES}: move what only some paths need to a sibling file",
                      flush=True)
        links_from[f.resolve()] = {x.resolve() for x in targets}
    if descs > DESCS_MAX:
        errors.append(f"skills: descriptions in Claude's context total {descs} words (budget {DESCS_MAX})")
    for f in sorted(p for p in [*root.glob("skills/*/*"), *root.glob(".claude/skills/*/*")] if p.is_file()):
        if f.name != "SKILL.md" and f.resolve() not in linked:
            errors.append(f"{f.relative_to(root)}: no skill file links to it, so it never loads")
        elif f.name != "SKILL.md" and f.suffix == ".md" and \
                f.resolve() not in links_from.get((f.parent / "SKILL.md").resolve(), ()):
            print(f"· {f.relative_to(root)}: linked only from another sibling: link it from SKILL.md too, one level deep",
                  flush=True)
    for skill in sorted([*root.glob("skills/*/SKILL.md"), *root.glob(".claude/skills/*/SKILL.md")]):
        here = skill.parent.resolve()
        for x in sorted({x for f in skill.parent.glob("*.md") if f.name != "SKILL.md"
                         for x in links_from.get(f.resolve(), ()) if x.suffix == ".md" and x.parent != here}
                        - links_from.get(skill.resolve(), set())):
            print(f"· {skill.parent.relative_to(root)}: reads {os.path.relpath(x, root)} only through a sibling: link it "
                  "from SKILL.md too, one level deep", flush=True)
    skill_text = "".join(f.read_text() for f in root.glob("skills/*/*.md"))
    plugin = json.loads((root / ".claude-plugin/plugin.json").read_text())["name"]
    for a in sorted(root.glob("agents/*.md")):
        if f"{plugin}:{a.stem}" not in skill_text:
            errors.append(f"{a.relative_to(root)}: no skill names {plugin}:{a.stem}, so it never runs")


def check_voice():
    """voice is the one voice for everything people read, so every other skill loads it before it talks or writes: the
    line opens the body, where nothing a skill says first can come before it."""
    for f in sorted([*ROOT.glob("skills/*/SKILL.md"), *ROOT.glob(".claude/skills/*/SKILL.md")]):
        body = re.sub(r"\A---\n.*?\n---\n", "", f.read_text(), flags=re.S)
        if f.parent.name != "voice" and next((l for l in body.splitlines() if l.strip()), "") != VOICE_LINE:
            errors.append(f"{f.relative_to(ROOT)}: its first body line isn't the voice line, word for word "
                          "(VOICE_LINE in scripts/check.py)")


def check_compact_line():
    """A skill whose folder holds other .md files says to read them again after a compaction, or a step's rules drop
    out of a long session unseen."""
    for f in sorted([*ROOT.glob("skills/*/SKILL.md"), *ROOT.glob(".claude/skills/*/SKILL.md")]):
        if any(s.name != "SKILL.md" for s in f.parent.glob("*.md")) and COMPACT_LINE not in f.read_text().splitlines():
            errors.append(f"{f.relative_to(ROOT)}: its folder holds other .md files, but it lacks the compaction line, "
                          "word for word as a line of its own (COMPACT_LINE in scripts/check.py)")


def check_subagent_line():
    """A skill that starts a subagent waits for its reply before going on: one in the background ends the turn, and
    the turn its reply starts drops steps."""
    for f in sorted([*ROOT.glob("skills/*/SKILL.md"), *ROOT.glob(".claude/skills/*/SKILL.md")]):
        if (any(SUBAGENT_START.search(s.read_text()) for s in f.parent.glob("*.md"))
                and SUBAGENT_LINE not in f.read_text().splitlines()):
            errors.append(f"{f.relative_to(ROOT)}: its folder starts a subagent, but it lacks the subagent line, word "
                          "for word as a line of its own (SUBAGENT_LINE in scripts/check.py)")


def check_vault_line():
    """Every skill that keeps records saves and looks up alike, through vault alone: a line that opens as the vault line
    does is one of its two forms, word for word but for wbc's path in a sibling file, which gets no substitution."""
    for f in sorted([*ROOT.glob("skills/*/*.md"), *ROOT.glob(".claude/skills/*/*.md")]):
        plugin = "${CLAUDE_PLUGIN_ROOT}" if f.name == "SKILL.md" else "<this skill's base directory>/../.."
        forms = [form.replace("${CLAUDE_PLUGIN_ROOT}", plugin) for form in (VAULT_SAVE_LINE, VAULT_LINE)]
        for line in f.read_text().splitlines():
            if line.startswith(VAULT_OPENER) and line not in forms:
                errors.append(f"{f.relative_to(ROOT)}: a vault line that isn't VAULT_LINE or VAULT_SAVE_LINE in "
                              "scripts/check.py, word for word")


def check_markdown():
    """Skills write files from their templates, so a template that fails markdownlint fails in every file made from it;
    a skill writing records (wbc vault new) that never runs wbc lint leaves them all unlinted."""
    for d in sorted([*ROOT.glob("skills/*/"), *ROOT.glob(".claude/skills/*/")]):
        t = "".join(f.read_text() for f in sorted(d.glob("*.md")))
        if re.search(r"vault new (plan|research|review)\b", t) and "wbc lint <file>" not in t:
            errors.append(f"{d.relative_to(ROOT)}: writes record files but never runs wbc lint")
    if not shutil.which("npx"):
        print("· npx not installed: templates go unlinted", flush=True)
        return
    with tempfile.TemporaryDirectory() as tmp:
        where = {}  # temp file → (skill file, line of its opening fence)
        for f in sorted(ROOT.glob("skills/*/*.md")):
            lines, fence = f.read_text().splitlines(), None
            for i, line in enumerate(lines):
                if not (m := re.fullmatch(r"( *)(`{3,})(.*)", line)):
                    continue
                if fence is None:
                    fence = (i, m[1], m[2], m[3].strip())
                elif m[2].startswith(fence[2]) and not m[3].strip():  # a closer: as many backticks or more, no info
                    start, indent, _, info = fence
                    body = [l[len(indent):] for l in lines[start + 1:i]]
                    if not info and any(re.match(r"#{1,6} ", l) for l in body):  # a bare fence holding headings
                        name = f"{len(where)}.md"
                        where[name] = (f.relative_to(ROOT), start + 1)
                        Path(tmp, name).write_text("\n".join(body) + "\n")
                    fence = None
        # The vault's presets are copied into a vault as they are, so each whole file must lint clean.
        for f in sorted([*ROOT.glob("presets/knowledge/*.md"), *ROOT.glob("presets/knowledge/templates/*.md")]):
            name = f"{len(where)}.md"
            where[name] = (f.relative_to(ROOT), 0)
            Path(tmp, name).write_text(f.read_text())
        # The repo's rules, plus placeholders like <name>, which read as inline HTML.
        cfg = json.loads(re.sub(r"^\s*//.*$", "", (ROOT / ".markdownlint-cli2.jsonc").read_text(), flags=re.M))
        cfg["config"]["MD033"] = False
        Path(tmp, ".markdownlint-cli2.jsonc").write_text(json.dumps(cfg))
        pin = re.search(r"markdownlint-cli2@[\d.]+", (ROOT / "cli/src/repo/lint.ts").read_text())[0]
        r = subprocess.run(["npx", "--yes", pin, *(f":{n}" for n in where)], cwd=tmp, capture_output=True, text=True,
                           timeout=120)
    hits = list(re.finditer(r"^(\d+\.md):(\d+)\S* (?:error )?(.*)$", r.stderr, re.M))
    if r.returncode != 0 and not hits:
        errors.append(f"markdownlint couldn't lint the templates: {(r.stderr or r.stdout).strip()}")
    for m in hits:
        rel, start = where[m[1]]
        errors.append(f"{rel}:{start + int(m[2])}: template fails markdownlint: {m[3]}")


def check_presets():
    """`wbc setup layout` copies the presets into a new vault and `wbc vault` falls back to them, so each kind of note the
    guide's table names needs its template."""
    d = ROOT / "presets/knowledge"
    guide, table, kinds = d / "Vault guide.md", False, 0
    if not guide.exists():
        errors.append("presets/knowledge/Vault guide.md: missing: setup copies it into every new vault")
        return
    for line in guide.read_text().splitlines():
        cells = [c.strip().strip("`") for c in line.strip().strip("|").split("|")]
        if not line.startswith("|"):
            table = False
        elif cells[0] == "Kind":
            table = True
        elif table and not re.fullmatch(r":?-+:?", cells[0]):
            kinds += 1
            if not (d / "templates" / f"{cells[0]}.md").exists():
                errors.append(f"presets/knowledge/Vault guide.md: names the kind {cells[0]}, which has no template in "
                              "presets/knowledge/templates/")
    if not kinds:
        errors.append("presets/knowledge/Vault guide.md: no table of kinds found: its header's first cell must be Kind")


def check_proposals():
    """A rejected idea must never come back built, and a shipped one must leave, or the record stops meaning anything."""
    f, statuses = ROOT / "docs/proposed-improvements.md", ("Proposed", "Planned", "Skipped for now", "Rejected")
    plugin = json.loads((ROOT / ".claude-plugin/plugin.json").read_text())["name"]
    for line in f.read_text().splitlines() if f.exists() else []:
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if not line.startswith("|") or len(cells) < 2 or cells[1] == "Status" or re.fullmatch(r":?-+:?", cells[1]):
            continue
        idea, status = cells[:2]
        if status not in statuses:
            errors.append(f"docs/proposed-improvements.md: {idea}: status '{status}' isn't one of {', '.join(statuses)}")
        elif m := re.match(rf"`{plugin}:([\w-]+)`", idea):  # a skill or agent idea; a feature idea names none first
            built = (ROOT / "skills" / m[1] / "SKILL.md").exists() or (ROOT / "agents" / f"{m[1]}.md").exists()
            if status == "Rejected" and built:
                errors.append(f"docs/proposed-improvements.md: {idea} is Rejected, but {m[0]} exists")
            elif built:
                errors.append(f"docs/proposed-improvements.md: {idea} is {status}, but {m[0]} exists: delete its row")


def check_evals():
    """`--tag <skill>` runs one skill's cases, so a case tagged with no skill, or a gone one, never runs alone; and a
    shipped skill with no case can be cut or changed with nothing to show it still does its job. Every case runs on
    Sonnet, the smallest model the skills are used on: a smaller one's slips cost words no session needs, and a bigger
    one hides what Sonnet would show."""
    skills = {d.name for d in ROOT.glob("skills/*/") if (d / "SKILL.md").exists()}
    ours = {f.parent.name for f in ROOT.glob(".claude/skills/*/SKILL.md")}  # never shipped, so a case is optional
    tested = set()
    for f in sorted(ROOT.glob("evals/*/prompt.md")):
        m = re.search(r"^tags:\s*\[([^\]]*)\]", f.read_text(), re.M)
        tags = {t.strip() for t in m[1].split(",")} if m else set()
        tested |= tags
        if not tags & (skills | ours):
            errors.append(f"{f.relative_to(ROOT)}: its tags name no skill in skills/ or .claude/skills/, so --tag can't run it alone")
        if not re.search(r"^model:\s*sonnet\s*$", f.read_text(), re.M):
            errors.append(f"{f.relative_to(ROOT)}: not `model: sonnet`: every case runs on Sonnet (evals/AGENTS.md)")
    for s in sorted(skills - tested):
        errors.append(f"skills/{s}: no eval case tagged {s}: add one that guards its intent (evals/AGENTS.md)")


def check_cases():
    """A case the eval tool can't read is left out of a run, which says so only at its end, the rest paid for. Capped at
    no cost at all, it reads every case and starts none, ending with exit 2."""
    if not shutil.which("claude"):
        print("· claude not installed: whether the eval cases can be read goes unchecked", flush=True)
        return
    with tempfile.TemporaryDirectory() as tmp:
        try:
            r = subprocess.run(["claude", "plugin", "eval", ROOT, "--case", "*", "--ablation", "none", "--trust-plugin",
                                "--max-cost-usd", "0", "--json", Path(tmp, "none.json")],
                               stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=60)
        except subprocess.TimeoutExpired:  # it takes a second, unless a cap of 0 has come to mean no cap
            errors.append("evals: stopped `claude plugin eval`, still going after a minute: see that --max-cost-usd 0 "
                          "still runs no case")
            return
    said = (r.stderr or r.stdout).strip()
    unread = [line.removeprefix("✗ ").replace(f"{ROOT}/", "") for line in said.splitlines() if line.startswith("✗ ")]
    if not unread and r.returncode != 2:
        unread = [f"evals: can't tell whether `claude plugin eval` reads each case: {said}"]
    errors.extend(unread)


def check_specs():
    """A spec holds its area's intent for whoever picks it up months later (plan/spec-file.md): tickets carry acceptance
    criteria, and a spec past a 10-minute read stops being read."""
    for f in sorted(ROOT.glob("docs/specs/*.md")):
        t, rel = f.read_text(), f.relative_to(ROOT)
        if re.search(r"^#+ *acceptance criteria", t, re.M | re.I):
            errors.append(f"{rel}: has an acceptance criteria section: tickets carry those (skills/plan/spec-file.md)")
        if (n := len(t.split())) > SPEC_WORDS:
            errors.append(f"{rel}: {n} words, over a 10-minute read ({SPEC_WORDS})")


def check_cli():
    """wbc runs on Node alone, so a plugin install needs no packages; the tools that check it stay at exact versions, so
    they change only when someone means them to."""
    cli = ROOT / "cli"
    package = json.loads((cli / "package.json").read_text())
    locked = json.loads((cli / "package-lock.json").read_text())["packages"]
    for kind in ("dependencies", "optionalDependencies", "peerDependencies"):
        if package.get(kind):
            errors.append(f"cli/package.json: {kind} holds {', '.join(package[kind])}: wbc runs with no package installed")
    for name, version in package["devDependencies"].items():
        if not re.fullmatch(r"\d+\.\d+\.\d+", version):
            errors.append(f"cli/package.json: {name} is {version}: pin it to an exact version")
        elif (has := locked.get(f"node_modules/{name}", {}).get("version")) != version:
            errors.append(f"cli/package-lock.json: {name} is {has}, but package.json has {version}: "
                          "npm install --prefix cli")
    tools = cli / "node_modules/.bin"
    if not all((tools / t).exists() for t in ("tsc", "biome")):
        errors.append("cli: the tools that check wbc aren't installed: npm ci --prefix cli")
        return
    biome = [tools / "biome", "ci", "--error-on-warnings", "--colors=off"]
    # biome takes only what's under the folder it runs in, so the TypeScript in .claude/ gets a run of its own.
    checks = {"node --test": (cli, ["node", "--test"]), "tsc": (cli, [tools / "tsc"]), "biome": (cli, [*biome, "."])}
    # Its worktrees/ is Claude Code's: whole copies of this repo, each with a biome.json of its own.
    ours = [d for d in (".claude/hooks", ".claude/skills") if any((ROOT / d).rglob("*.mts"))]
    if ours:
        checks["biome in .claude/"] = (ROOT, [*biome, "--config-path=cli", *ours])
    # NODE_TEST_CONTEXT is set when a test of wbc runs this check, and would hide the inner run's results.
    env = {k: v for k, v in os.environ.items() if k not in ("NODE_TEST_CONTEXT", "FORCE_COLOR")}
    with tempfile.TemporaryDirectory() as tmp, ThreadPoolExecutor() as pool:
        kept = Path(tmp, "calls")  # each call a test's stand-in for a host's tool was given
        kept.touch()
        env["WBC_CALLS"] = str(kept)
        runs = pool.map(lambda c: subprocess.run(c[1], cwd=c[0], env=env, capture_output=True, text=True),
                        checks.values())
        for name, r in zip(checks, runs):
            if r.returncode:
                errors.append(f"cli: {name} fails:\n" + "\n".join((r.stdout + r.stderr).strip().splitlines()[-40:]))
        check_cli_flags(kept.read_text().splitlines())


def check_caps():
    """What a skill writes for people takes the words it needs (docs/specs/voice.md), and a count of words or sentences
    comes back one slot at a time."""
    for f in sorted([*ROOT.glob("skills/*/*.md"), *ROOT.glob("agents/*.md"), *ROOT.glob(".claude/skills/*/*.md")]):
        for i, line in enumerate(f.read_text().splitlines(), 1):
            if m := CAP.search(line):
                errors.append(f"{f.relative_to(ROOT)}:{i}: a count of words or sentences ({m[0]}): say what the text is "
                              "for instead")


if __name__ == "__main__":
    # Those that wait on other programs, side by side.
    slow = [check_cli]
    check_scripts()
    if "--cli" not in sys.argv:
        check_skills()
        check_voice()
        check_compact_line()
        check_subagent_line()
        check_vault_line()
        check_caps()
        check_presets()
        check_proposals()
        check_evals()
        check_specs()
        slow += [check_markdown, check_cases]
    with ThreadPoolExecutor() as pool:
        list(pool.map(lambda check: check(), slow))
    for e in errors:
        print(f"✗ {e}", flush=True)
    print(f"{len(errors)} problem(s)" if errors else "✓ all skill checks pass")
    sys.exit(1 if errors else 0)
