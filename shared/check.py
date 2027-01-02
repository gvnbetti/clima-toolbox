#!/usr/bin/env python3
"""Every check that needs no outside tool, in one run. .github/workflows/checks.yml runs it on each pull request.

  python3 shared/check.py        from anywhere in the repository; needs Node.js and Python-Markdown; about ten seconds

1. The calculation checks: validation/climate-reading/core_checks.js, room/tests/smoke.js, room/tests/modcheck.js.
2. Generated files are up to date: each generator runs again and must change nothing (shared core, Micro Clima's engine, Room Clima's build,
   reference lists, method, question and text pages). Files that were old are written new, so afterwards they only need committing.
3. Page heads and file stamps: shared/seo.py --check, shared/stamp.py --check; every page names the release in VERSION.
Not included: validation.html, whose commit number depends on the history, and everything that needs EnergyPlus, Radiance, SOLWEIG or a browser."""
import hashlib, pathlib, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
PY = sys.executable
failed = []

def run(name, *cmd):
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    ok = r.returncode == 0
    print(("ok    " if ok else "FAIL  ") + name, flush=True)
    if not ok:
        failed.append(name); print("\n".join("      " + l for l in (r.stdout + r.stderr).strip().splitlines()[-25:]), flush=True)
    return ok

def state():  # content of every file in the repository
    names = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, check=True).stdout.decode().split("\0")
    return {n: hashlib.sha1((ROOT / n).read_bytes()).hexdigest() for n in names if n and (ROOT / n).is_file()}

print("Calculations")
run("shared core, comfort bands, weather files (core_checks.js)", "node", "validation/climate-reading/core_checks.js")
run("Room Clima's engine runs (smoke.js)", "node", "room/tests/smoke.js")
run("Room Clima's weather changes equal Macro Clima's (modcheck.js)", "node", "room/tests/modcheck.js")

run("engine clima-thermal: tests", "node", "--test", "engines/clima-thermal/test/engine.test.mjs")

import datetime, re
yr = int(re.search(r'"carbon\.start": \{ v: (\d+)', (ROOT / "room/src/register.js").read_text())[1])
if yr != datetime.date.today().year + 3: print(f"note  Room Clima counts operational carbon from {yr}, Clima Budget from {datetime.date.today().year + 3}: move it on with room/mkgrid.py --start")

print("Generated files")
before = state()
stamped = run("file stamps (stamp.py --check)", PY, "shared/stamp.py", "--check")
for name, cmd in [("shared core", ["shared/mkmods.py", "macro", "shared/climamods.js"]), ("Micro Clima's engine", ["shared/addcore.py", "micro/index.html"]), ("Room Clima's build", ["room/build.py"]),
                  ("engine clima-thermal", ["engines/clima-thermal/build.py"]), ("reference lists", ["shared/mkrefs.py"]), ("method pages", ["shared/mkmethods.py"]), ("question page", ["shared/mkquestions.py"]), ("text pages", ["shared/mktexts.py"])]:
    run(f"{name}: generator runs", PY, *cmd)
run("stamps written", PY, "shared/stamp.py")  # the generators write pages without stamps
after = state(); old = sorted(n for n in after if after[n] != before.get(n))
print(("ok    " if not old else "FAIL  ") + "generated files are up to date" + (": " + ", ".join(old) + " (now written new: commit them)" if old else ""))
if old: failed.append("generated files")
run("page heads (seo.py --check)", PY, "shared/seo.py", "--check")

ver = (ROOT / "VERSION").read_text().strip(); ver += " beta" if ver.startswith("0.") else ""
wrong = sorted(n for n in after if n.endswith(".html") and any(v != ver for v in re.findall(r'data-release="([^"]*)"|\bRelease (\d+\.\d+\.\d+(?: beta)?)', (ROOT / n).read_text(errors="ignore")) for v in v if v))
cff = re.search(r"^version: (\S+)", (ROOT / "CITATION.cff").read_text(), re.M)[1]
if cff != ver.split()[0]: wrong.append("CITATION.cff")
print(("ok    " if not wrong else "FAIL  ") + f"every page names release {ver}" + (": not " + ", ".join(wrong) if wrong else ""))
if wrong: failed.append("release number")

print("\n" + (f"{len(failed)} FAILED: " + "; ".join(failed) if failed else "ALL PASS")); sys.exit(1 if failed else 0)
