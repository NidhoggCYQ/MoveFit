# -*- coding: utf-8 -*-
"""
MoveFit 607 动作三库智能融合引擎
输入：
  1. docs/动作清单.csv（用户训记录屏去重的 607 个 胸/背/腿/肩 动作）
  2. vendor-sources/ExerciseGymGifsDB/api/en/exercises.json（1,323 个 360×360 高清 3D 动图索引）
  3. vendor-sources/exercises-dataset/data/exercises.json（1,324 个多语言含中文步骤与精准肌群）
  4. vendor-sources/gym-exercise-guide/data/exercises.zh.json（873 个地道中文动作要点与常见错误）
输出：
  - docs/mapping_review.csv（供人工抽检每一条映射的置信度与对应英文动图）
  - tools/mapped_607_preview.json（融合后的完整结构化动作元数据，供下一步批量拉取 360×360 GIF 并转动态 WebP）
"""
import csv, json, os, re, unicodedata
from collections import Counter

ROOT = r"E:\USERS\Desktop\MoveFit"
CSV_PATH = os.path.join(ROOT, "docs", "动作清单.csv")
JAHEL_PATH = os.path.join(ROOT, "vendor-sources", "ExerciseGymGifsDB", "api", "en", "exercises.json")
HASAN_PATH = os.path.join(ROOT, "vendor-sources", "exercises-dataset", "data", "exercises.json")
GENG_PATH = os.path.join(ROOT, "vendor-sources", "gym-exercise-guide", "data", "exercises.zh.json")

# 1. 加载数据源
with open(CSV_PATH, encoding="utf-8-sig") as f:
    user_rows = list(csv.DictReader(f))

with open(JAHEL_PATH, encoding="utf-8") as f:
    raw1 = json.load(f)
jahel_list = raw1 if isinstance(raw1, list) else raw1.get("exercises", raw1.get("data", []))

with open(HASAN_PATH, encoding="utf-8") as f:
    hasan_list = json.load(f)

with open(GENG_PATH, encoding="utf-8") as f:
    geng_list = json.load(f)

def norm_en(s):
    s = (s or "").lower()
    s = re.sub(r"[^a-z0-9]+", " ", s).strip()
    return s

# 建立 Hasan 按规范化英文名索引（用于取中文步骤与肌群）
hasan_by_name = {}
for h in hasan_list:
    hasan_by_name[norm_en(h.get("name", ""))] = h

# 建立 Gengyue 按规范化英文名 & 中文名索引（用于地道中文要点与常见错误）
geng_by_en = {}
geng_by_zh = {}
for g in geng_list:
    geng_by_en[norm_en(g.get("name_en", ""))] = g
    zh = re.sub(r"[\s（）()_\-·]", "", g.get("name_zh", ""))
    if zh:
        geng_by_zh[zh] = g

# 为 Jahel 每条建立丰富英文特征
# Jahel bodyPart: chest, back, legs, shoulders, arms, core, cardio
# Jahel equipment: barbell, dumbbell, kettlebell, cable, lever, smith, machine, band, bodyweight, ez-bar, other
PART_TO_JAHEL = {
    "胸": {"chest"},
    "背": {"back"},
    "腿": {"legs"},
    "肩": {"shoulders"},
}
PART_TO_JAHEL_MUSCLES = {
    "胸": {"pectorals"},
    "背": {"lats", "upper-back", "traps", "spine"},
    "腿": {"quads", "hamstrings", "glutes", "calves", "adductors", "abductors"},
    "肩": {"delts", "traps"},
}

EQ_TO_JAHEL = {
    "杠铃": {"barbell", "ez-bar"},
    "哑铃": {"dumbbell"},
    "壶铃": {"kettlebell"},
    "绳索": {"cable"},
    "悍马机": {"lever", "machine"},
    "史密斯机": {"smith"},
    "器械": {"lever", "machine", "smith", "cable"},
    "TRX&弹力带": {"band", "bodyweight", "other"},
    "自重": {"bodyweight", "other"},
    "其他": {"other", "bodyweight", "barbell", "dumbbell", "machine"},
}

# 中文动作关键词 -> 英文特征词及权重
CN_TO_EN_TOKENS = [
    # 动作核心词根（高权）
    ("卧推", ["bench press", "chest press", "press"], 6.0),
    ("推胸", ["chest press", "bench press", "press"], 6.0),
    ("胸推", ["chest press", "bench press", "press"], 6.0),
    ("推举", ["press", "shoulder press", "overhead press"], 5.5),
    ("推肩", ["shoulder press", "overhead press", "press"], 6.0),
    ("肩推", ["shoulder press", "overhead press", "press"], 6.0),
    ("阿诺德", ["arnold"], 7.0),
    ("布拉德福德", ["bradford"], 7.0),
    ("古巴", ["cuban"], 6.0),
    ("斯科特", ["scott"], 5.0),
    ("夹胸", ["fly", "crossover", "pec deck"], 6.0),
    ("蝴蝶机", ["pec deck", "butterfly", "seated fly", "lever seated fly"], 6.5),
    ("飞鸟", ["fly", "rear delt", "reverse fly"], 6.0),
    ("俯卧撑", ["push up", "push-up"], 7.0),
    ("臂屈伸", ["dip", "chest dip"], 6.5),
    ("双杠", ["dip", "parallel bar"], 4.5),
    ("屈臂上拉", ["pullover"], 7.0),
    ("屈臂上抬", ["pullover"], 6.5),
    ("直臂上拉", ["pullover"], 6.5),
    ("过头拉", ["pullover"], 6.5),
    ("引体向上", ["pull up", "chin up", "pull-up"], 7.0),
    ("引体", ["pull up", "chin up", "inverted row"], 6.0),
    ("高位下拉", ["lat pulldown", "pulldown"], 7.0),
    ("下拉", ["pulldown", "pull down"], 6.0),
    ("直臂下压", ["straight arm pulldown", "pullover", "pushdown"], 6.5),
    ("下压", ["pulldown", "pushdown", "dip"], 4.5),
    ("划船", ["row"], 7.0),
    ("潘德雷", ["pendlay", "bent over row"], 5.5),
    ("海豹", ["seal", "incline row", "lying row"], 5.0),
    ("T杆", ["t bar", "t-bar"], 6.5),
    ("t杆", ["t bar", "t-bar"], 6.5),
    ("地雷杆", ["landmine", "t bar"], 5.5),
    ("面拉", ["face pull"], 7.0),
    ("耸肩", ["shrug"], 7.0),
    ("山羊挺身", ["hyperextension", "back extension"], 7.0),
    ("超人", ["superman", "back extension"], 6.5),
    ("硬拉", ["deadlift"], 7.0),
    ("罗马尼亚", ["romanian"], 6.5),
    ("直腿", ["straight leg", "stiff leg"], 6.0),
    ("相扑", ["sumo"], 6.0),
    ("深蹲", ["squat"], 7.0),
    ("前蹲", ["front squat", "squat"], 6.5),
    ("哈克", ["hack squat", "hack"], 6.5),
    ("泽奇", ["zercher"], 6.5),
    ("杰弗森", ["jefferson"], 6.5),
    ("高脚杯", ["goblet"], 6.0),
    ("酒杯", ["goblet"], 6.0),
    ("保加利亚", ["bulgarian", "split squat", "single leg squat"], 6.5),
    ("分腿蹲", ["split squat", "lunge"], 6.0),
    ("箭步蹲", ["lunge", "split squat"], 6.5),
    ("弓步", ["lunge"], 6.5),
    ("侧弓步", ["side lunge", "lateral lunge"], 6.5),
    ("哥萨克", ["cossack", "side lunge"], 5.5),
    ("登凳", ["step up", "step-up"], 6.5),
    ("台阶上步", ["step up", "step-up"], 6.5),
    ("腿举", ["leg press"], 7.0),
    ("倒蹬", ["leg press"], 7.0),
    ("腿屈伸", ["leg extension"], 7.0),
    ("腿弯举", ["leg curl"], 7.0),
    ("腘绳肌弯举", ["leg curl"], 6.5),
    ("臀推", ["hip thrust", "glute bridge"], 7.0),
    ("臀桥", ["glute bridge", "hip thrust"], 7.0),
    ("提踵", ["calf raise"], 7.0),
    ("髋外展", ["hip abduction", "abduction"], 6.5),
    ("髋内收", ["hip adduction", "adduction"], 6.5),
    ("早安式", ["good morning"], 7.0),
    ("高翻", ["clean"], 6.5),
    ("抓举", ["snatch"], 6.5),
    ("火箭推", ["thruster", "push press"], 6.0),
    ("土耳其起身", ["turkish get up"], 7.0),
    ("侧平举", ["lateral raise"], 7.0),
    ("前平举", ["front raise"], 7.0),
    ("后束", ["rear delt", "reverse fly"], 6.0),
    ("直立划船", ["upright row"], 7.0),
    ("提拉", ["upright row", "high pull"], 5.5),
    ("外旋", ["external rotation"], 6.5),
    ("内旋", ["internal rotation"], 6.5),
    ("Y字", ["y raise", "front raise", "incline"], 5.0),
    ("T字", ["rear delt", "reverse fly", "bent over"], 5.0),
    ("W字", ["external rotation", "rear delt"], 4.5),
    ("绕环", ["circle", "around the world"], 5.0),
    ("环绕", ["circle", "around the world"], 5.0),
    ("拉伸", ["stretch"], 6.5),
    ("开胸", ["stretch"], 5.0),
    ("猫式", ["cat", "stretch"], 6.0),
    ("开合跳", ["jumping jack"], 6.0),
    ("波比", ["burpee"], 6.0),
    ("叛逆划船", ["renegade row"], 6.5),
    ("反身划船", ["inverted row"], 6.5),
    ("反向划船", ["inverted row"], 6.5),
    ("大剪刀", ["high row", "row"], 4.5),
    ("摆荡", ["swing"], 6.5),
    ("壶铃摆", ["kettlebell swing"], 6.5),
    ("派克", ["pike"], 5.5),
    ("钻石", ["diamond", "close grip"], 5.5),
    ("射手", ["archer", "side push"], 5.0),
    ("鼓掌", ["clap", "plyo"], 5.5),
    ("眼镜蛇", ["cobra"], 5.0),
    ("pallor", ["pallof", "press"], 5.5),
    ("Pallof", ["pallof", "press"], 5.5),

    # 角度/姿态/握法修饰词（中权）
    ("上斜", ["incline"], 3.5),
    ("下斜", ["decline"], 3.5),
    ("平板", ["flat", "bench"], 2.0),
    ("平躺", ["lying", "bench"], 2.0),
    ("地板", ["floor"], 3.5),
    ("仰卧", ["lying", "supine"], 2.5),
    ("俯卧", ["lying", "prone", "incline"], 2.5),
    ("俯身", ["bent over", "bent-over"], 3.0),
    ("坐姿", ["seated"], 3.0),
    ("站姿", ["standing"], 2.5),
    ("跪姿", ["kneeling"], 3.0),
    ("侧卧", ["side lying"], 3.0),
    ("单臂", ["one arm", "single arm"], 3.0),
    ("单手", ["one arm", "single arm"], 3.0),
    ("单边", ["one arm", "single arm", "unilateral"], 2.8),
    ("单腿", ["single leg", "one leg"], 3.2),
    ("交替", ["alternate", "alternating"], 2.5),
    ("宽距", ["wide grip", "wide"], 2.8),
    ("宽握", ["wide grip", "wide"], 2.8),
    ("窄距", ["close grip", "narrow"], 2.8),
    ("窄握", ["close grip", "narrow"], 2.8),
    ("反手", ["reverse grip", "underhand"], 3.0),
    ("反握", ["reverse grip", "underhand"], 3.0),
    ("对握", ["neutral grip", "hammer", "v-bar", "v bar"], 2.8),
    ("锤式", ["hammer", "neutral grip"], 3.0),
    ("掌心向内", ["neutral grip", "hammer"], 2.8),
    ("正手", ["overhand", "pronated"], 1.5),
    ("颈后", ["behind neck"], 3.2),
    ("高位", ["high"], 2.2),
    ("低位", ["low"], 2.2),
    ("十字", ["crossover", "cross"], 2.5),
    ("辅助", ["assisted"], 3.0),
    ("负重", ["weighted"], 2.5),
    ("暂停", ["pause", "bench press"], 2.0),
    ("健身球", ["stability ball", "exercise ball"], 3.5),
    ("支撑球", ["stability ball", "exercise ball"], 3.0),
    ("吊环", ["ring", "suspended"], 3.0),
    ("泡沫轴", ["foam roller", "roller"], 3.5),
    ("挤压", ["squeeze", "crush"], 3.0),
    ("扭转", ["twist", "rotation"], 2.5),
    ("旋转", ["twist", "rotation"], 2.5),
    ("V-bar", ["v-bar", "v bar"], 3.5),
    ("V把", ["v-bar", "v bar"], 3.5),
    ("杠铃片", ["plate", "svend"], 3.5),
    ("靠墙", ["wall"], 2.5),
    ("墙式", ["wall"], 2.5),
    ("箱上", ["box"], 2.5),
    ("EZ曲杆", ["ez barbell", "ez bar"], 3.5),
    ("绳索", ["cable"], 2.5),
    ("杠铃", ["barbell"], 2.5),
    ("哑铃", ["dumbbell"], 2.5),
    ("壶铃", ["kettlebell"], 2.5),
    ("史密斯", ["smith"], 3.5),
    ("弹力带", ["band"], 3.0),
    ("弹力绳", ["band"], 3.0),
    ("TRX", ["suspended", "trx"], 3.0),
]

# 英文目标肌群 -> vulovix/body-muscles 精准肌肉 ID
TARGET_TO_BODY_IDS = {
    "pectorals": ["chest-upper-left", "chest-upper-right", "chest-lower-left", "chest-lower-right"],
    "upper chest": ["chest-upper-left", "chest-upper-right"],
    "lats": ["lats-upper-left", "lats-upper-right", "lats-mid-left", "lats-mid-right", "lats-lower-left", "lats-lower-right"],
    "upper back": ["traps-mid-left", "traps-mid-right", "lats-upper-left", "lats-upper-right", "deltoid-rear-left", "deltoid-rear-right"],
    "upper-back": ["traps-mid-left", "traps-mid-right", "lats-upper-left", "lats-upper-right"],
    "traps": ["traps-upper-left", "traps-upper-right", "traps-mid-left", "traps-mid-right"],
    "spine": ["lower-back-erectors-left", "lower-back-erectors-right"],
    "lower back": ["lower-back-erectors-left", "lower-back-erectors-right"],
    "delts": ["shoulder-front-left", "shoulder-front-right", "shoulder-side-left", "shoulder-side-right"],
    "deltoids": ["shoulder-front-left", "shoulder-front-right", "shoulder-side-left", "shoulder-side-right"],
    "shoulders": ["shoulder-front-left", "shoulder-front-right", "shoulder-side-left", "shoulder-side-right"],
    "quads": ["quads-left", "quads-right"],
    "quadriceps": ["quads-left", "quads-right"],
    "hamstrings": ["hamstrings-medial-left", "hamstrings-medial-right", "hamstrings-lateral-left", "hamstrings-lateral-right"],
    "glutes": ["gluteus-maximus-left", "gluteus-maximus-right", "gluteus-medius-left", "gluteus-medius-right"],
    "calves": ["calves-gastroc-medial-left", "calves-gastroc-medial-right", "calves-gastroc-lateral-left", "calves-gastroc-lateral-right"],
    "adductors": ["adductors-left", "adductors-right"],
    "abductors": ["gluteus-medius-left", "gluteus-medius-right"],
    "biceps": ["biceps-left", "biceps-right"],
    "triceps": ["triceps-long-left", "triceps-long-right", "triceps-lateral-left", "triceps-lateral-right"],
    "forearms": ["forearm-left", "forearm-right"],
    "abs": ["abs-upper-left", "abs-upper-right", "abs-lower-left", "abs-lower-right"],
    "abdominals": ["abs-upper-left", "abs-upper-right", "abs-lower-left", "abs-lower-right"],
    "serratus anterior": ["serratus-anterior-left", "serratus-anterior-right"],
    "serratus-anterior": ["serratus-anterior-left", "serratus-anterior-right"],
    "rhomboids": ["traps-mid-left", "traps-mid-right"],
    "rear deltoids": ["deltoid-rear-left", "deltoid-rear-right"],
}

EN_MUSCLE_TO_ZH = {
    "pectorals": "胸大肌", "lats": "背阔肌", "upper-back": "上背/菱形肌", "upper back": "上背/菱形肌",
    "traps": "斜方肌", "spine": "竖脊肌", "lower back": "下背/竖脊肌", "delts": "三角肌",
    "shoulders": "三角肌", "deltoids": "三角肌", "quads": "股四头肌", "quadriceps": "股四头肌",
    "hamstrings": "腘绳肌", "glutes": "臀大肌", "calves": "小腿三头肌", "adductors": "大腿内收肌",
    "abductors": "臀中肌/外展肌", "biceps": "肱二头肌", "triceps": "肱三头肌", "forearms": "前臂肌群",
    "abs": "腹直肌", "abdominals": "腹直肌", "core": "核心肌群", "hip flexors": "髋屈肌",
    "rhomboids": "菱形肌", "rear deltoids": "三角肌后束", "serratus anterior": "前锯肌",
    "serratus-anterior": "前锯肌", "obliques": "腹斜肌", "chest": "胸大肌", "back": "背部肌群",
}

PART_FALLBACK_TIPS = {
    "胸": (
        ["肩胛骨后缩下沉贴稳支撑面，核心收紧保持胸椎自然挺起。", "离心下放控制节奏，感受胸大肌充分拉伸后再发力推起/夹紧。", "呼气发力、吸气还原，顶点避免过度锁死肘关节。"],
        ["❌ 耸肩或圆肩借力 → 容易压迫肩峰、胸肌刺激弱", "❌ 借助惯性猛砸或弹性反弹 → 关节风险高"]
    ),
    "背": (
        ["动作启动前先沉肩收紧肩胛骨，避免纯用手臂硬拉。", "以肘关节向后/向下引导发力，顶峰刻意挤压背部 0.5–1 秒。", "吸气控制回放，保持背部张力不突然松垮。"],
        ["❌ 耸肩缩颈 → 上斜方肌过度代偿，背阔肌没感觉", "❌ 躯干大幅晃动借力 → 腰椎压力增大"]
    ),
    "腿": (
        ["双脚稳踩地面，膝盖运动轨迹始终与脚尖方向一致。", "核心绷紧保持脊柱中立，下蹲或屈髋阶段放慢控制。", "呼气蹬地发力起身，注意避免膝盖内扣或过度超伸。"],
        ["❌ 膝盖内扣或脚跟离地 → 膝关节受力异常", "❌ 下背弓腰塌陷 → 腰椎受伤风险高"]
    ),
    "肩": (
        ["沉肩收核心，避免过度挺腰借力完成动作。", "以肘部带动上举或推举，感受目标三角肌主导发力。", "顶峰短暂停顿后缓慢下放，全程保持肌肉张力。"],
        ["❌ 重量过大导致耸肩代偿 → 斜方肌酸痛、三角肌刺激不足", "❌ 靠甩腰惯性起重量 → 动作变形"]
    ),
}

# 预处理 Jahel 每条的检索文本
jahel_pre = []
for ex in jahel_list:
    n_en = norm_en(ex.get("name", ""))
    slug = (ex.get("slug") or "").replace("-", " ").lower()
    bp = (ex.get("bodyPart") or "").lower()
    mu = (ex.get("muscle") or "").lower()
    eq = (ex.get("equipment") or "").lower()
    jahel_pre.append((ex, n_en, slug, bp, mu, eq, f" {n_en} {slug} "))

# 预处理 Gengyue 每条用于中文桥接
geng_pre = []
for g in geng_list:
    zh_clean = re.sub(r"[\s（）()_\-·]", "", g.get("name_zh", ""))
    geng_pre.append((g, zh_clean, norm_en(g.get("name_en", ""))))

def score_candidate(name_cn, part_cn, eq_cn, cand):
    ex, n_en, slug, bp, mu, eq, hay = cand
    score = 0.0
    # 部位过滤/加权
    if bp in PART_TO_JAHEL.get(part_cn, set()) or mu in PART_TO_JAHEL_MUSCLES.get(part_cn, set()):
        score += 4.0
    else:
        score -= 5.0

    # 器械匹配
    target_eqs = EQ_TO_JAHEL.get(eq_cn, set())
    if eq in target_eqs:
        score += 3.5
    elif eq_cn in ("悍马机", "器械") and eq in ("lever", "machine", "cable"):
        score += 2.5
    elif eq_cn == "TRX&弹力带" and eq in ("band", "bodyweight"):
        score += 2.5
    else:
        score -= 1.2

    # 词根命中
    core_hits = 0
    for cn_tok, en_list, w in CN_TO_EN_TOKENS:
        if cn_tok in name_cn:
            matched = False
            for en_tok in en_list:
                if f" {en_tok} " in hay or en_tok in n_en:
                    score += w
                    matched = True
                    if w >= 5.0:
                        core_hits += 1
                    break
            if not matched and w >= 5.5:
                score -= 1.2

    # 惩罚明显不符的词（如没写上斜/下斜/单臂/反手/前蹲/阿诺德/交替/颈后等，避免特化变体抢占标准动作）
    penalties = [
        ("incline", ("上斜",), 2.5),
        ("decline", ("下斜",), 2.5),
        ("one arm", ("单臂", "单手", "单边"), 3.0),
        ("single arm", ("单臂", "单手", "单边"), 3.0),
        ("single leg", ("单腿", "保加利亚", "分腿"), 3.0),
        ("alternate", ("交替",), 3.0),
        ("alternating", ("交替",), 3.0),
        ("reverse grip", ("反手", "反握"), 3.0),
        ("underhand", ("反手", "反握"), 2.5),
        ("close grip", ("窄距", "窄握", "钻石"), 2.8),
        ("wide grip", ("宽距", "宽握"), 2.5),
        ("behind neck", ("颈后",), 5.0),
        ("rear ", ("颈后", "后束", "反向", "后撤"), 2.5),
        ("front squat", ("前蹲", "前架"), 4.5),
        ("zercher", ("泽奇",), 5.0),
        ("jefferson", ("杰弗森",), 5.0),
        ("hack", ("哈克",), 4.5),
        ("pendlay", ("潘德雷",), 4.5),
        ("arnold", ("阿诺德",), 5.0),
        ("bradford", ("布拉德福德",), 5.0),
        ("sumo", ("相扑",), 3.5),
        ("stability ball", ("健身球", "支撑球"), 4.0),
        ("bosu", ("波速球", "半球"), 4.0),
        ("stretch", ("拉伸", "放松", "开胸", "猫式"), 4.5),
        ("jump", ("跳", "鼓掌", "爆发"), 4.5),
        ("assisted", ("辅助",), 3.5),
        ("weighted", ("负重",), 2.5),
        ("floor", ("地板", "地面"), 3.5),
        ("kneeling", ("跪姿",), 2.8),
        ("smith", ("史密斯",), 3.5),
        ("kettlebell", ("壶铃",), 3.5),
        ("barbell", ("杠铃", "地雷杆", "T杆", "t杆", "EZ", "硬拉", "前蹲", "高翻", "抓举"), 3.0),
        ("dumbbell", ("哑铃", "阿诺德", "古巴", "斯科特", "侧平举", "前平举", "俯身飞鸟"), 3.0),
        ("cable", ("绳索", "下拉", "划船", "夹胸", "面拉", "V-bar", "铁杆"), 2.5),
    ]
    for en_p, cn_reqs, pw in penalties:
        if en_p in n_en and not any(c in name_cn for c in cn_reqs) and not any(c in eq_cn for c in cn_reqs):
            score -= pw

    # 强化器材完全匹配奖励
    if eq_cn == "哑铃" and eq == "dumbbell":
        score += 2.5
    elif eq_cn == "杠铃" and eq == "barbell":
        score += 2.5
    elif eq_cn == "壶铃" and eq == "kettlebell":
        score += 2.5
    elif eq_cn == "绳索" and eq == "cable":
        score += 2.5
    elif eq_cn == "史密斯机" and eq == "smith":
        score += 3.0

    # 更短更标准的名称轻微加分
    score -= len(n_en.split()) * 0.12
    return score, core_hits

# 常见 OCR 错字清洗
TYPO_FIX = {
    "弹力带pallor推": "弹力带 Pallof 抗旋转推",
}

# 核心王牌动作精确锁定表（保证最常练的 30+ 招牌动作 100% 对版最正宗 360x360 动图）
EXACT_OVERRIDES = {
    ("胸", "杠铃", "杠铃卧推"): "barbell bench press",
    ("胸", "杠铃", "宽距杠铃卧推"): "barbell wide bench press",
    ("胸", "杠铃", "上斜杠铃卧推"): "barbell incline bench press",
    ("胸", "杠铃", "下斜杠铃卧推"): "barbell decline bench press",
    ("胸", "哑铃", "哑铃卧推"): "dumbbell bench press",
    ("胸", "哑铃", "平躺哑铃卧推"): "dumbbell bench press",
    ("胸", "哑铃", "上斜哑铃卧推"): "dumbbell incline bench press",
    ("胸", "哑铃", "下斜哑铃卧推"): "dumbbell decline bench press",
    ("胸", "哑铃", "哑铃飞鸟"): "dumbbell fly",
    ("胸", "哑铃", "上斜哑铃飞鸟"): "dumbbell incline fly",
    ("胸", "绳索", "绳索十字夹胸"): "cable standing fly",
    ("胸", "绳索", "绳索夹胸"): "cable standing fly",
    ("胸", "自重", "俯卧撑"): "push-up",
    ("胸", "自重", "双杠臂屈伸"): "chest dip",
    ("背", "杠铃", "杠铃划船"): "barbell bent over row",
    ("背", "杠铃", "反手杠铃划船"): "barbell reverse grip bent over row",
    ("背", "杠铃", "潘德雷划船"): "barbell pendlay row",
    ("背", "哑铃", "哑铃划船"): "dumbbell bent over row",
    ("背", "哑铃", "哑铃靠背屈臂上拉"): "dumbbell pullover",
    ("背", "绳索", "宽距高位下拉"): "cable pulldown",
    ("背", "绳索", "坐姿划船"): "cable seated row",
    ("背", "绳索", "绳索直臂下压"): "cable straight arm pulldown",
    ("背", "自重", "引体向上"): "pull-up",
    ("腿", "杠铃", "杠铃深蹲"): "barbell full squat",
    ("腿", "杠铃", "前蹲"): "barbell front squat",
    ("腿", "杠铃", "硬拉"): "barbell deadlift",
    ("腿", "杠铃", "相扑硬拉"): "barbell sumo deadlift",
    ("腿", "杠铃", "杠铃罗马尼亚硬拉"): "barbell romanian deadlift",
    ("腿", "哑铃", "哑铃保加利亚蹲"): "dumbbell single leg split squat",
    ("肩", "杠铃", "站姿杠铃推举"): "barbell standing overhead press",
    ("肩", "杠铃", "坐姿杠铃推举"): "barbell seated overhead press",
    ("肩", "哑铃", "哑铃推肩"): "dumbbell seated shoulder press",
    ("肩", "哑铃", "阿诺德推肩"): "dumbbell arnold press",
    ("肩", "哑铃", "侧平举"): "dumbbell lateral raise",
    ("肩", "哑铃", "前平举"): "dumbbell front raise",
    ("肩", "哑铃", "俯身飞鸟"): "dumbbell rear fly",
}

results = []
stats = Counter()
unique_gifs = set()

for row in user_rows:
    idx = int(row["序号"])
    part = row["部位"].strip()
    eq = row["器械分组"].strip()
    orig_name = row["动作名称"].strip()
    clean_name = TYPO_FIX.get(orig_name, orig_name)

    # 先试 Gengyue 中文名精准/高相似桥接，拿英文名辅助打分
    zh_key = re.sub(r"[\s（）()_\-·版本0-9vV]", "", clean_name)
    geng_hit = geng_by_zh.get(zh_key)

    # 优先检查核心王牌动作精确锁定表
    override_en = EXACT_OVERRIDES.get((part, eq, clean_name))
    best = None
    best_score = -999.0
    best_core = 0
    if override_en:
        ov_norm = norm_en(override_en)
        for cand in jahel_pre:
            if cand[1] == ov_norm:
                best = cand
                best_score = 30.0
                best_core = 3
                break

    if not best:
        for cand in jahel_pre:
            sc, ch = score_candidate(clean_name, part, eq, cand)
            if geng_hit and norm_en(geng_hit.get("name_en", "")) == cand[1]:
                sc += 8.0
                ch += 2
            if sc > best_score:
                best_score = sc
                best = cand
                best_core = ch

    ex = best[0]
    n_en = best[1]
    gif_file = ex.get("file", "")
    unique_gifs.add(gif_file)

    if best_score >= 12.5 and best_core >= 1:
        match_type = "exact"
    elif best_score >= 8.0:
        match_type = "shared"
    else:
        match_type = "fallback"
    stats[match_type] += 1

    # 融合 Hasan & Gengyue 中文要点与精准肌群
    hasan_hit = hasan_by_name.get(n_en)
    if not geng_hit:
        geng_hit = geng_by_en.get(n_en)

    # 目标肌肉组装
    primary_en = []
    secondary_en = []
    if hasan_hit:
        if hasan_hit.get("target"):
            primary_en.append(hasan_hit["target"].lower())
        for sm in (hasan_hit.get("secondary_muscles") or []):
            secondary_en.append(sm.lower())
    else:
        if ex.get("muscle"):
            primary_en.append(ex["muscle"].lower())
        for sm in (ex.get("secondaryMuscles") or []):
            secondary_en.append(sm.lower())

    # 根据动作中文名做细分纠偏（如上斜胸、肩后束）
    primary_body_ids = []
    secondary_body_ids = []
    for m in primary_en:
        primary_body_ids.extend(TARGET_TO_BODY_IDS.get(m, []))
    for m in secondary_en:
        secondary_body_ids.extend(TARGET_TO_BODY_IDS.get(m, []))
    if part == "胸" and "上斜" in clean_name:
        primary_body_ids = ["chest-upper-left", "chest-upper-right"]
    elif part == "肩" and ("后束" in clean_name or "俯身飞鸟" in clean_name or "面拉" in clean_name or "反向飞鸟" in clean_name):
        primary_body_ids = ["deltoid-rear-left", "deltoid-rear-right"]
    elif part == "肩" and "侧平举" in clean_name:
        primary_body_ids = ["shoulder-side-left", "shoulder-side-right"]
    elif part == "肩" and ("前平举" in clean_name or "推举" in clean_name or "推肩" in clean_name):
        primary_body_ids = ["shoulder-front-left", "shoulder-front-right", "shoulder-side-left", "shoulder-side-right"]

    if not primary_body_ids:
        fallback_map = {
            "胸": ["chest-upper-left", "chest-upper-right", "chest-lower-left", "chest-lower-right"],
            "背": ["lats-upper-left", "lats-upper-right", "lats-mid-left", "lats-mid-right"],
            "腿": ["quads-left", "quads-right", "gluteus-maximus-left", "gluteus-maximus-right"],
            "肩": ["shoulder-front-left", "shoulder-front-right", "shoulder-side-left", "shoulder-side-right"],
        }
        primary_body_ids = fallback_map[part]

    # 去重
    primary_body_ids = list(dict.fromkeys(primary_body_ids))
    secondary_body_ids = [x for x in dict.fromkeys(secondary_body_ids) if x not in primary_body_ids]

    primary_zh = list(dict.fromkeys([EN_MUSCLE_TO_ZH.get(m, m) for m in primary_en])) or [part + "部核心肌群"]
    secondary_zh = list(dict.fromkeys([EN_MUSCLE_TO_ZH.get(m, m) for m in secondary_en if EN_MUSCLE_TO_ZH.get(m, m) not in primary_zh]))

    # 中文要点与常见错误（优先 Gengyue，其次 Hasan 中文步骤，最后部位标准要点）
    if geng_hit and geng_hit.get("cues_zh"):
        tips = geng_hit["cues_zh"][:4]
        mistakes = geng_hit.get("mistakes_zh", [])[:3]
        tips_src = "gym-exercise-guide"
    elif hasan_hit and (hasan_hit.get("instruction_steps") or {}).get("zh"):
        tips = hasan_hit["instruction_steps"]["zh"][:4]
        mistakes = PART_FALLBACK_TIPS[part][1]
        tips_src = "exercises-dataset-zh"
    else:
        tips, mistakes = PART_FALLBACK_TIPS[part]
        tips_src = "part-template"

    metric_type = "reps" if eq == "自重" and "负重" not in clean_name else "weight_reps"
    if "拉伸" in clean_name or "放松" in clean_name or "平板" in clean_name and "支撑" in clean_name:
        metric_type = "time"

    ex_id = f"ex_{idx:03d}"
    results.append({
        "id": ex_id,
        "seq": idx,
        "name": clean_name,
        "origName": orig_name if orig_name != clean_name else "",
        "nameEn": ex.get("name", ""),
        "bodyPart": part,
        "equipment": eq,
        "primaryMuscles": primary_zh,
        "secondaryMuscles": secondary_zh[:3],
        "bodyMuscleIds": {
            "primary": primary_body_ids,
            "secondary": secondary_body_ids[:6],
        },
        "tips": tips,
        "mistakes": mistakes,
        "tipsSource": tips_src,
        "metricType": metric_type,
        "media": {
            "jahelFile": gif_file,
            "jahelId": ex.get("id", ""),
            "matchType": match_type,
            "score": round(best_score, 2),
        }
    })

# 输出复核 CSV
review_csv = os.path.join(ROOT, "docs", "mapping_review.csv")
with open(review_csv, "w", encoding="utf-8-sig", newline="") as f:
    w = csv.writer(f)
    w.writerow(["序号", "部位", "器械", "中文动作名", "匹配等级", "分数", "映射英文动图名", "动图文件", "要点来源", "主肌群"])
    for r in results:
        w.writerow([
            r["seq"], r["bodyPart"], r["equipment"], r["name"],
            r["media"]["matchType"], r["media"]["score"],
            r["nameEn"], r["media"]["jahelFile"], r["tipsSource"],
            "、".join(r["primaryMuscles"])
        ])

preview_json = os.path.join(ROOT, "tools", "mapped_607_preview.json")
with open(preview_json, "w", encoding="utf-8") as f:
    json.dump({"version": "2026.12.m1", "count": len(results), "uniqueGifs": len(unique_gifs), "exercises": results}, f, ensure_ascii=False, indent=2)

print("=== 607 动作智能映射统计 ===")
print("Total:", len(results))
print("Match levels:", dict(stats))
print("Unique 360x360 GIFs needed:", len(unique_gifs))
tips_cnt = Counter(r["tipsSource"] for r in results)
print("Tips sources:", dict(tips_cnt))
print("\n--- 抽样前 15 条胸/背/腿/肩 ---")
for i in [0, 3, 7, 9, 12, 39, 143, 154, 177, 310, 316, 470, 496, 501]:
    r = results[i]
    print(f"#{r['seq']:3d} [{r['bodyPart']}/{r['equipment']}] {r['name']:18s} -> ({r['media']['matchType']:8s} {r['media']['score']:5.1f}) {r['nameEn']} [{r['media']['jahelFile']}]")
