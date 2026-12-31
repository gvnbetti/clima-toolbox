#!/usr/bin/env python3
"""Does an older study still hold? Runs the app's step of a study twice, with the code of an earlier release and with the code here,
and compares every file it writes. If they are the same, the comparison with the reference tool stands without a new run.

  python3 validation/unchanged.py v0.22.0 thermal/room-types/dump.js [SET=holdout] [-- arguments of the last script]
  python3 validation/unchanged.py v0.25.0 outdoor-comfort/verify_dump.js+outdoor-comfort/ep_dump.js     a step that needs an earlier one

The earlier release is checked out into WORK/unchanged/<release> (git worktree) and uses the weather files here. Numbers are compared as
written by the script; the largest difference is listed where files differ. Exits with 1 if anything differs."""
import json, os, pathlib, shutil, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parents[1]; WORK = pathlib.Path(os.environ.get('WORK', ROOT / 'validation/_work')).resolve() / 'unchanged'
a = sys.argv[1:]; extra = a[a.index('--') + 1:] if '--' in a else []; a = a[:a.index('--')] if '--' in a else a
rel, script = a[:2]; env = dict(x.split('=', 1) for x in a[2:]); old = WORK / rel
if not old.exists():
    WORK.mkdir(parents=True, exist_ok=True); subprocess.run(['git', '-C', ROOT, 'worktree', 'add', '-f', '--detach', '-q', old, rel], check=True)
    f = old / 'validation/weather/files'; shutil.rmtree(f, ignore_errors=True); f.symlink_to(ROOT / 'validation/weather/files')


def run(root, name):
    out = WORK / f'{rel}_{script.replace("/", "_")}{"".join("_" + v for v in env.values())}_{name}'; shutil.rmtree(out, ignore_errors=True); out.mkdir(parents=True); steps = script.split('+')
    for x in steps:
        s = root / 'validation' / x
        r = subprocess.run((['node'] if s.suffix == '.js' else [sys.executable]) + [str(s)] + (extra if x == steps[-1] else []), cwd=s.parent, env={**os.environ, **env, 'WORK': str(out)}, capture_output=True, text=True)
        if r.returncode: sys.exit(f'{name}: {x} failed\n{r.stderr[-1500:]}')
    for f in out.glob('*engine*.js'): f.unlink()  # a copy of the code itself, not a result
    return out


def diff(x, y):  # largest difference of two JSON values; None: not comparable
    if isinstance(x, (int, float)) and isinstance(y, (int, float)) and not isinstance(x, bool): return abs(x - y)
    if isinstance(x, list) and isinstance(y, list) and len(x) == len(y): z = [diff(p, q) for p, q in zip(x, y)]
    elif isinstance(x, dict) and isinstance(y, dict) and x.keys() == y.keys(): z = [diff(x[k], y[k]) for k in x]
    else: return 0 if x == y else None
    return None if None in z else max(z, default=0)


o, n = run(old, 'then'), run(ROOT, 'now'); F = {p.relative_to(d) for d in (o, n) for p in d.rglob('*') if p.is_file()}; bad = []
for f in sorted(F):
    if not (o / f).exists() or not (n / f).exists(): bad.append(f'{f}: only {"now" if (n / f).exists() else "then"}'); continue
    p, q = (o / f).read_bytes(), (n / f).read_bytes()
    if p != q:
        try: d = diff(json.loads(p), json.loads(q))
        except ValueError: d = None
        if d != 0: bad.append(f'{f}: ' + ('differs' if d is None else f'largest difference {d:g}'))
print(f'{rel} {script} {" ".join(a[2:] + extra)}: {len(F)} files, ' + ('the same' if not bad else f'{len(bad)} differ')); [print('  ', b) for b in bad[:8]]; sys.exit(bool(bad))
