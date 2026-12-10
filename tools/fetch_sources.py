import subprocess, os

ROOT = r"E:\USERS\Desktop\MoveFit\vendor-sources"
os.makedirs(ROOT, exist_ok=True)

def run(cmd, cwd=None):
    print(">>", " ".join(cmd), flush=True)
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if p.stdout.strip():
        print(p.stdout.strip()[:400], flush=True)
    if p.returncode != 0:
        print("ERR:", p.stderr.strip()[:400], flush=True)
    return p.returncode == 0

repos = [
    ("ExerciseGymGifsDB", "https://github.com/JahelCuadrado/ExerciseGymGifsDB.git", ["api/en"]),
    ("exercises-dataset", "https://github.com/hasaneyldrm/exercises-dataset.git", ["data"]),
    ("gym-exercise-guide", "https://github.com/gengyueworks/gym-exercise-guide.git", ["data"]),
]

for name, url, sparse_dirs in repos:
    dst = os.path.join(ROOT, name)
    print(f"\n=== Fetching {name} ===", flush=True)
    if not os.path.exists(os.path.join(dst, ".git")):
        ok = run(["git", "clone", "--depth", "1", "--filter=blob:none", "--sparse", url, dst])
        if not ok:
            print(f"SKIP {name} clone failed", flush=True)
            continue
    run(["git", "sparse-checkout", "set", *sparse_dirs], cwd=dst)
    print(f"DONE {name}", flush=True)

# Summary check
for name, _, sparse_dirs in repos:
    p = os.path.join(ROOT, name, sparse_dirs[0])
    if os.path.exists(p):
        files = []
        for r, _, fs in os.walk(p):
            for f in fs:
                fp = os.path.join(r, f)
                files.append((os.path.relpath(fp, os.path.join(ROOT, name)), os.path.getsize(fp)))
        print(f"\nSUMMARY {name}: {len(files)} files, sample={files[:5]}", flush=True)
