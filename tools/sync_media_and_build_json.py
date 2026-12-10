# -*- coding: utf-8 -*-
"""
MoveFit M1 批量 3D 动图拉取、动态 WebP 转码与最终 exercises.json 构建脚本
步骤：
  1. 读取 tools/mapped_607_preview.json，提取 244 个去重 GIF 路径；
  2. 在 vendor-sources/ExerciseGymGifsDB 中通过 git sparse-checkout 一次性拉取这 244 个 360x360 GIF；
  3. 多线程用 Pillow 批量转为：
     - app/static/anims/{key}.webp（360x360 动态 WebP，质量 76，体积压缩 ~60%）
     - app/static/thumbs/{key}.webp（180x180 静态 WebP 缩略图，~4KB）
  4. 调用本地 pinyin-pro（若已安装于 scratch）预计算全部 607 个动作的全拼与首字母；
  5. 输出最终精简的 app/static/data/exercises.json。
"""
import json, os, re, subprocess, concurrent.futures
from PIL import Image, ImageSequence

ROOT = r"E:\USERS\Desktop\MoveFit"
PREVIEW_PATH = os.path.join(ROOT, "tools", "mapped_607_preview.json")
JAHEL_REPO = os.path.join(ROOT, "vendor-sources", "ExerciseGymGifsDB")
ANIMS_DIR = os.path.join(ROOT, "app", "static", "anims")
THUMBS_DIR = os.path.join(ROOT, "app", "static", "thumbs")
DATA_DIR = os.path.join(ROOT, "app", "data")
for d in (ANIMS_DIR, THUMBS_DIR, DATA_DIR):
    os.makedirs(d, exist_ok=True)

with open(PREVIEW_PATH, encoding="utf-8") as f:
    payload = json.load(f)

exercises = payload["exercises"]
gif_files = sorted({e["media"]["jahelFile"] for e in exercises if e["media"].get("jahelFile")})
print(f"Need {len(gif_files)} unique 360x360 GIFs for {len(exercises)} exercises.", flush=True)

# 1. Sparse-checkout all 244 GIFs in one fast git operation (keep api/en too)
print("Running git sparse-checkout for 244 GIFs...", flush=True)
p = subprocess.run(
    ["git", "sparse-checkout", "set", "--no-cone", "api/en", *gif_files],
    cwd=JAHEL_REPO,
    capture_output=True, text=True, encoding="utf-8", errors="replace"
)
if p.returncode != 0:
    print("git sparse-checkout stderr:", p.stderr[:500], flush=True)
    # Fallback: write sparse-checkout file directly and checkout
    sc_file = os.path.join(JAHEL_REPO, ".git", "info", "sparse-checkout")
    with open(sc_file, "w", encoding="utf-8", newline="\n") as sf:
        sf.write("/api/en/\n")
        for gf in gif_files:
            sf.write("/" + gf.lstrip("/") + "\n")
    p2 = subprocess.run(["git", "read-tree", "-mu", "HEAD"], cwd=JAHEL_REPO, capture_output=True, text=True, encoding="utf-8", errors="replace")
    print("Fallback read-tree rc:", p2.returncode, p2.stderr[:300], flush=True)

# Check how many exist locally
present = [gf for gf in gif_files if os.path.exists(os.path.join(JAHEL_REPO, gf))]
missing = [gf for gf in gif_files if gf not in set(present)]
print(f"Checked out locally: {len(present)}/{len(gif_files)}, missing: {len(missing)}", flush=True)

# Fallback curl for any missing files
if missing:
    RAW = "https://raw.githubusercontent.com/JahelCuadrado/ExerciseGymGifsDB/main"
    def dl_missing(gf):
        dst = os.path.join(JAHEL_REPO, gf)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        for _ in range(3):
            r = subprocess.run(["curl.exe", "-sSL", "--connect-timeout", "12", "--max-time", "40", "-o", dst, f"{RAW}/{gf}"], capture_output=True)
            if r.returncode == 0 and os.path.exists(dst) and os.path.getsize(dst) > 1000:
                return gf, True
        return gf, False
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for gf, ok in pool.map(dl_missing, missing):
            if ok:
                present.append(gf)
            else:
                print("STILL MISSING:", gf, flush=True)

def slug_key(gif_rel):
    base = gif_rel.replace("/", "__").replace(".gif", "")
    return re.sub(r"[^a-zA-Z0-9_\-]", "_", base)

# 2. Batch convert GIF -> Animated WebP + 180x180 Thumb WebP
print(f"Transcoding {len(present)} GIFs to animated WebP + 180px thumbs...", flush=True)

def convert_one(gf):
    src = os.path.join(JAHEL_REPO, gf)
    key = slug_key(gf)
    dst_anim = os.path.join(ANIMS_DIR, f"{key}.webp")
    dst_thumb = os.path.join(THUMBS_DIR, f"{key}.webp")
    if os.path.exists(dst_anim) and os.path.getsize(dst_anim) > 1000 and os.path.exists(dst_thumb) and os.path.getsize(dst_thumb) > 500:
        return gf, key, os.path.getsize(dst_anim), os.path.getsize(dst_thumb), True
    try:
        im = Image.open(src)
        frames = []
        durations = []
        for f in ImageSequence.Iterator(im):
            frames.append(f.convert("RGBA"))
            dur = f.info.get("duration", 120)
            durations.append(dur if dur and dur > 10 else 120)
        if not frames:
            return gf, key, 0, 0, False
        frames[0].save(
            dst_anim, format="WEBP", save_all=True,
            append_images=frames[1:], duration=durations,
            loop=0, quality=76, method=4
        )
        frames[0].convert("RGB").resize((180, 180), Image.Resampling.LANCZOS).save(
            dst_thumb, format="WEBP", quality=82
        )
        return gf, key, os.path.getsize(dst_anim), os.path.getsize(dst_thumb), True
    except Exception as e:
        print(f"ERR convert {gf}: {e}", flush=True)
        return gf, key, 0, 0, False

conv_map = {}
total_anim_bytes = 0
total_thumb_bytes = 0
ok_cnt = 0
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
    for gf, key, ab, tb, ok in pool.map(convert_one, present):
        if ok:
            conv_map[gf] = key
            total_anim_bytes += ab
            total_thumb_bytes += tb
            ok_cnt += 1

print(f"Transcoded OK: {ok_cnt}/{len(gif_files)} | Total AnimWebP={total_anim_bytes/1024/1024:.2f}MB | Total Thumbs={total_thumb_bytes/1024/1024:.2f}MB", flush=True)

# 3. Build final app/static/data/exercises.json (pinyin will be enriched in next step if pinyin-pro available)
final_list = []
for e in exercises:
    gf = e["media"]["jahelFile"]
    key = conv_map.get(gf, "")
    final_list.append({
        "id": e["id"],
        "seq": e["seq"],
        "name": e["name"],
        "nameEn": e["nameEn"],
        "pinyin": "",
        "bodyPart": e["bodyPart"],
        "equipment": e["equipment"],
        "primaryMuscles": e["primaryMuscles"],
        "secondaryMuscles": e["secondaryMuscles"],
        "bodyMuscleIds": e["bodyMuscleIds"],
        "tips": e["tips"],
        "mistakes": e["mistakes"],
        "metricType": e["metricType"],
        "media": {
            "thumb": f"/static/thumbs/{key}.webp" if key else "",
            "anim": f"/static/anims/{key}.webp" if key else "",
            "matchType": e["media"]["matchType"],
        }
    })

out_json = os.path.join(DATA_DIR, "exercises.json")
with open(out_json, "w", encoding="utf-8") as f:
    json.dump({
        "version": "2026.12.v2",
        "count": len(final_list),
        "uniqueAnims": ok_cnt,
        "exercises": final_list
    }, f, ensure_ascii=False, separators=(",", ":"))

print(f"Written {out_json} ({os.path.getsize(out_json)/1024:.1f} KB)", flush=True)
