# -*- coding: utf-8 -*-
"""
MoveFit M3 全量 8 大部位动作库扩充引擎（胸/背/腿/肩 + 手臂/核心/臀部/有氧）
特性：
1. 100% 完整保留原 M1 607 个动作（ex_001 ~ ex_607），不破坏既有训练记录/模板/收藏 ID；
2. 全量新增 4 大部位：手臂（二头/三头/前臂）、核心（腹肌/核心稳定）、臀部（臀大肌/臀中肌/髋外展）、有氧（跑步机跑步、跑步机爬坡走、爬坡机/登山机、椭圆机、动感单车、划船机、滑雪机、战绳、跳绳、波比跳等）；
3. 100% 简体中文地道命名（优先招牌词典 + gym-exercise-guide 地道中文 + 专业健身词组翻译，过滤任何残留生硬英文）；
4. 稀疏拉取全部新增 360x360 3D GIF 并多线程转为动态 WebP + 180px 缩略图，0 缺失校验；
5. 自动更新 app/data/exercises.json，并输出统计报告。
"""
import concurrent.futures
import json
import os
import re
import subprocess
from collections import Counter
from PIL import Image, ImageSequence

ROOT = r"E:\USERS\Desktop\MoveFit"
DATA_JSON = os.path.join(ROOT, "app", "data", "exercises.json")
PREVIEW_607 = os.path.join(ROOT, "tools", "mapped_607_preview.json")
JAHEL_REPO = os.path.join(ROOT, "vendor-sources", "ExerciseGymGifsDB")
JAHEL_JSON = os.path.join(JAHEL_REPO, "api", "en", "exercises.json")
HASAN_JSON = os.path.join(ROOT, "vendor-sources", "exercises-dataset", "data", "exercises.json")
GENG_JSON = os.path.join(ROOT, "vendor-sources", "gym-exercise-guide", "data", "exercises.zh.json")
ANIMS_DIR = os.path.join(ROOT, "app", "static", "anims")
THUMBS_DIR = os.path.join(ROOT, "app", "static", "thumbs")
os.makedirs(ANIMS_DIR, exist_ok=True)
os.makedirs(THUMBS_DIR, exist_ok=True)


def norm_en(s):
    return re.sub(r"[^a-z0-9]+", " ", (s or "").lower()).strip()


def slug_key(gif_rel):
    base = gif_rel.replace("/", "__").replace(".gif", "")
    return re.sub(r"[^a-zA-Z0-9_\-]", "_", base)


# 读取既有 607 动作（若已是扩充版，只取前 607 条 base，确保幂等可重复执行！）
with open(DATA_JSON, encoding="utf-8") as f:
    cur_data = json.load(f)
base_607 = [e for e in cur_data["exercises"] if int(e["id"].split("_")[1]) <= 607]
assert len(base_607) == 607, f"Expected 607 base exercises, got {len(base_607)}"

with open(JAHEL_JSON, encoding="utf-8") as f:
    raw_j = json.load(f)
jahel_list = raw_j if isinstance(raw_j, list) else raw_j.get("exercises", raw_j.get("data", []))
jahel_by_file = {x["file"]: x for x in jahel_list}

with open(HASAN_JSON, encoding="utf-8") as f:
    hasan_list = json.load(f)
hasan_by_name = {norm_en(h.get("name", "")): h for h in hasan_list}

with open(GENG_JSON, encoding="utf-8") as f:
    geng_list = json.load(f)
geng_by_en = {norm_en(g.get("name_en", "")): g for g in geng_list}

# 英文肌群 -> body-muscles 89 块真实 ID
TARGET_TO_BODY_IDS = {
    "pectorals": ["chest-upper-left", "chest-upper-right", "chest-lower-left", "chest-lower-right"],
    "lats": ["lats-upper-left", "lats-upper-right", "lats-mid-left", "lats-mid-right", "lats-lower-left", "lats-lower-right"],
    "upper back": ["traps-mid-left", "traps-mid-right", "lats-upper-left", "lats-upper-right"],
    "upper-back": ["traps-mid-left", "traps-mid-right", "lats-upper-left", "lats-upper-right"],
    "traps": ["traps-upper-left", "traps-upper-right", "traps-mid-left", "traps-mid-right"],
    "spine": ["lower-back-erectors-left", "lower-back-erectors-right"],
    "lower back": ["lower-back-erectors-left", "lower-back-erectors-right"],
    "delts": ["shoulder-front-left", "shoulder-front-right", "shoulder-side-left", "shoulder-side-right"],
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
    "obliques": ["obliques-left", "obliques-right"],
    "serratus anterior": ["serratus-anterior-left", "serratus-anterior-right"],
    "serratus-anterior": ["serratus-anterior-left", "serratus-anterior-right"],
    "cardio": ["quads-left", "quads-right", "calves-gastroc-medial-left", "calves-gastroc-medial-right", "gluteus-maximus-left", "gluteus-maximus-right"],
    "cardiovascular system": ["quads-left", "quads-right", "calves-gastroc-medial-left", "calves-gastroc-medial-right", "gluteus-maximus-left", "gluteus-maximus-right"],
}

EN_MUSCLE_TO_ZH = {
    "pectorals": "胸大肌", "lats": "背阔肌", "upper-back": "上背肌群", "upper back": "上背肌群",
    "traps": "斜方肌", "spine": "竖脊肌", "lower back": "下背/竖脊肌", "delts": "三角肌",
    "shoulders": "三角肌", "quads": "股四头肌", "quadriceps": "股四头肌",
    "hamstrings": "腘绳肌", "glutes": "臀大肌", "calves": "小腿三头肌",
    "adductors": "大腿内收肌", "abductors": "臀中肌/髋外展肌", "biceps": "肱二头肌",
    "triceps": "肱三头肌", "forearms": "前臂肌群", "abs": "腹直肌",
    "abdominals": "腹直肌", "obliques": "腹斜肌", "core": "核心肌群",
    "serratus anterior": "前锯肌", "serratus-anterior": "前锯肌",
    "hip flexors": "髋屈肌", "cardio": "心肺耐力与下肢肌群", "cardiovascular system": "心肺耐力与下肢肌群",
    "wrists": "腕屈伸肌群", "grip muscles": "握力与前臂",
}

JAHEL_EQ_TO_ZH = {
    "barbell": "杠铃",
    "ez-bar": "杠铃",
    "dumbbell": "哑铃",
    "kettlebell": "壶铃",
    "cable": "绳索",
    "lever": "器械",
    "machine": "器械",
    "smith": "史密斯机",
    "band": "TRX&弹力带",
    "bodyweight": "自重",
    "other": "其他",
}

PART_TIPS = {
    "手臂": (
        ["大臂紧贴躯干或稳固在牧师凳/支撑位，避免肩部前后摆动借力。", "向心发力时感受二头或三头充分挤压，顶点停顿 0.5 秒。", "离心缓慢回放保持肌肉全程张力，手腕保持中立不折腕。"],
        ["❌ 身体大幅后仰甩动借力 → 腰部代偿、目标肌群刺激大减", "❌ 下放完全松弛卸力 → 肘关节压力增加"],
    ),
    "核心": (
        ["全程收紧腹部使骨盆保持中立或微后倾，避免腰椎反弓代偿。", "发力呼气、还原吸气，感受腹直肌/腹斜肌主动卷曲挤压。", "控制动作节奏宁慢勿快，避免用颈部猛拽或甩腿借力。"],
        ["❌ 双手抱头硬拉颈椎 → 脖子酸痛、腹部发力不足", "❌ 下放时腰部离开垫面过度反弓 → 下背酸痛"],
    ),
    "臀部": (
        ["脚跟踩稳地面，动作启动优先以髋关节驱动而非腰椎代偿。", "顶峰刻意夹紧臀部保持 1 秒，感受臀大肌/臀中肌强烈收缩。", "下放时缓慢控制离心，膝盖方向与脚尖保持一致不内扣。"],
        ["❌ 顶峰过度挺腰反弓 → 腰椎受压、臀部刺激弱", "❌ 膝盖内扣或脚步过近 → 股四头肌代偿过多"],
    ),
    "有氧": (
        ["保持核心微收、躯干直立，先进行 3–5 分钟低强度热身再进入目标配速或坡度。", "维持均匀深长的呼吸节奏，避免憋气或过度耸肩紧绷。", "结束前预留 2–3 分钟慢速冷身让心率平稳回落，及时补充水分。"],
        ["❌ 死抓扶手身体前趴 → 热量消耗大幅下降且影响步态", "❌ 未热身直接冲高坡高速 → 膝踝关节与心肺负荷过大"],
    ),
}

# ==============================================================================
# 1. 精品有氧清单（含用户点名的跑步机跑步、爬坡机，以及全部 Jahel 有氧 3D 动图）
# ==============================================================================
CURATED_CARDIO = [
    ("跑步机跑步", "有氧器械", "cardio/run-equipment.gif", "time", ["心肺系统", "股四头肌", "小腿三头肌"], ["臀大肌", "核心肌群"],
     ["quads-left", "quads-right", "calves-gastroc-medial-left", "calves-gastroc-medial-right"],
     ["gluteus-maximus-left", "gluteus-maximus-right", "hamstrings-medial-left", "hamstrings-medial-right"],
     ["目视前方、肩部放松自然摆臂，脚掌中前掌轻盈着地减少膝盖冲击。", "建议先以 5–6 km/h 快走热身 3 分钟，再逐步提升到目标速度或间歇跑。", "步频保持在 170–180 步/分钟左右，呼吸与步频协调（如两吸两呼）。"],
     ["❌ 步幅过大脚跟重重砸地 → 膝关节冲击伤风险高", "❌ 低头看手机或手扶面板跑步 → 姿态变形易踩空"]),

    ("跑步机爬坡走", "有氧器械", "cardio/walking-on-incline-treadmill.gif", "time", ["心肺系统", "臀大肌", "腘绳肌"], ["小腿三头肌", "股四头肌"],
     ["gluteus-maximus-left", "gluteus-maximus-right", "hamstrings-medial-left", "hamstrings-medial-right"],
     ["calves-gastroc-medial-left", "calves-gastroc-medial-right", "quads-left", "quads-right"],
     ["经典减脂参数参考：坡度 10%–15%、速度 4.0–5.2 km/h，持续 25–40 分钟。", "双手自然前后摆动，严禁双手紧抓前扶手借力，保持核心收紧微前倾。", "每一步由脚跟过渡至全脚掌发力蹬伸，清晰感受臀大肌与大腿后侧发力。"],
     ["❌ 双手死抓扶手身体后仰 → 坡度效果几乎归零", "❌ 踮脚尖碎步走 → 小腿过早酸胀而燃脂效率低"]),

    ("爬坡机 / 登山机（StairMaster）", "有氧器械", "cardio/walking-on-stepmill.gif", "time", ["心肺系统", "臀大肌", "股四头肌"], ["小腿三头肌", "腘绳肌"],
     ["gluteus-maximus-left", "gluteus-maximus-right", "quads-left", "quads-right"],
     ["calves-gastroc-medial-left", "calves-gastroc-medial-right", "hamstrings-lateral-left", "hamstrings-lateral-right"],
     ["整只脚掌稳踩台阶（而非仅用前脚掌），重心略微前移但保持背部挺直。", "双手仅轻触扶手保持平衡，绝不将上半身重量压在扶手上。", "新手推荐档位 4–6 档持续 15–25 分钟，进阶可尝试间歇冲刺或隔级登阶。"],
     ["❌ 双肘撑死在扶手上弯腰驼背 → 减脂效果腰斩且腰椎疲劳", "❌ 仅踮脚尖登阶 → 小腿过度代偿、臀腿刺激不足"]),

    ("椭圆机有氧", "有氧器械", "cardio/walk-elliptical-cross-trainer.gif", "time", ["心肺系统", "股四头肌", "臀大肌"], ["背阔肌", "肱三头肌"],
     ["quads-left", "quads-right", "gluteus-maximus-left", "gluteus-maximus-right"],
     ["hamstrings-medial-left", "hamstrings-medial-right", "calves-gastroc-medial-left", "calves-gastroc-medial-right"],
     ["双脚全掌贴紧踏板，膝关节始终微屈不完全锁死，对大体重和膝盖非常友好。", "调至中等阻力（脚下有踏实感不打空转），上下肢协调推拉共同燃脂。", "保持步频稳定在 60–75 RPM，核心收紧避免骨盆左右剧烈晃动。"],
     ["❌ 阻力调得过低靠惯性空转 → 几乎无训练刺激且易伤膝", "❌ 脚跟频繁抬起离板 → 小腿易抽筋、足底发麻"]),

    ("动感单车冲刺骑行", "有氧器械", "cardio/stationary-bike-run-v-3.gif", "time", ["心肺系统", "股四头肌", "臀大肌"], ["小腿三头肌", "核心肌群"],
     ["quads-left", "quads-right", "gluteus-maximus-left", "gluteus-maximus-right"],
     ["calves-gastroc-medial-left", "calves-gastroc-medial-right", "abs-upper-left", "abs-upper-right"],
     ["调好车座高度（脚踏最低点时膝盖微屈约 15°），站姿冲刺时务必加足阻力。", "核心收紧控制臀部稳定在车座上方，避免上半身大幅上下弹跳。", "非常适合 HIIT 间歇：30 秒高阻冲刺 + 60 秒低阻恢复循环 10–15 组。"],
     ["❌ 零阻力站姿狂蹬 → 极易拉伤膝关节韧带", "❌ 手肘锁死把体重压在手腕上 → 手腕与肩颈酸痛"]),

    ("健身车耐力骑行", "有氧器械", "cardio/stationary-bike-walk.gif", "time", ["心肺系统", "股四头肌"], ["腘绳肌", "小腿三头肌"],
     ["quads-left", "quads-right"],
     ["hamstrings-medial-left", "hamstrings-medial-right", "calves-gastroc-medial-left", "calves-gastroc-medial-right"],
     ["保持匀速踩踏（踏频 75–90 RPM），适合力量训练后 20–30 分钟低冲击燃脂。", "膝盖运动轨迹始终正对前方，避免外八或内扣。", "双手轻搭车把，保持胸腔打开呼吸顺畅。"],
     ["❌ 车座过低 → 膝盖过度折叠前侧易疼痛", "❌ 踩踏发力断断续续只踩不提 → 效率偏低"]),

    ("风阻交叉单车", "有氧器械", "cardio/cycle-cross-trainer.gif", "time", ["心肺系统", "全身肌群", "股四头肌"], ["三角肌", "背阔肌"],
     ["quads-left", "quads-right", "shoulder-front-left", "shoulder-front-right"],
     ["lats-upper-left", "lats-upper-right", "abs-upper-left", "abs-upper-right"],
     ["风阻越大蹬推阻力呈指数级上升，手脚同步推拉输出爆发力。", "适合 Tabata 或 20 秒全力输出 + 40 秒慢速恢复的极限心肺间歇。", "保持脊柱中立，避免冲刺疲劳后圆背耸肩。"],
     ["❌ 只用腿蹬手不发力 → 失去风阻单车全身高效燃脂优势", "❌ 一上来全力猛蹬不留余地 → 30 秒后心率爆表力竭"]),

    ("划船机有氧", "有氧器械", "upper-back/cable-seated-row.gif", "time", ["心肺系统", "背阔肌", "股四头肌"], ["臀大肌", "核心肌群", "肱二头肌"],
     ["lats-upper-left", "lats-upper-right", "quads-left", "quads-right"],
     ["gluteus-maximus-left", "gluteus-maximus-right", "lower-back-erectors-left", "lower-back-erectors-right"],
     ["牢记正确顺序：发力「蹬腿 → 后仰 → 拉手」，回放「伸臂 → 前倾 → 屈膝」。", "60% 力量来自双腿蹬伸，20% 来自核心后倾，20% 来自手臂后拉至胸下。", "桨频控制在 22–28 桨/分钟，拉动干脆有力、回放从容恢复。"],
     ["❌ 手比腿先拉 → 手臂早早酸爆而核心和背部没练到", "❌ 回放时先屈膝导致把手撞膝盖 → 动作节奏完全打乱"]),

    ("滑雪机有氧", "有氧器械", "triceps/ski-ergometer.gif", "time", ["心肺系统", "背阔肌", "核心肌群"], ["肱三头肌", "臀大肌"],
     ["lats-upper-left", "lats-upper-right", "abs-upper-left", "abs-upper-right"],
     ["triceps-long-left", "triceps-long-right", "gluteus-maximus-left", "gluteus-maximus-right"],
     ["双脚与肩同宽，屈髋下压的同时以核心和背阔肌合力将双绳向下爆发拉动。", "利用体重下沉配合呼气发力，手臂保持微屈顺势向大腿两侧扫过。", "极佳的上肢与核心爆发心肺训练，适合 500 米间歇或 10–15 分钟耐力。"],
     ["❌ 纯用手臂往下硬拽 → 肱三头肌过早力竭", "❌ 膝盖大幅下蹲代替屈髋 → 下肢疲劳且核心参与少"]),

    ("战绳间歇训练", "其他", "delts/battling-ropes.gif", "time", ["心肺系统", "三角肌", "核心肌群"], ["前臂肌群", "臀大肌"],
     ["shoulder-front-left", "shoulder-front-right", "abs-upper-left", "abs-upper-right"],
     ["forearm-left", "forearm-right", "quads-left", "quads-right"],
     ["双脚略宽于肩呈半蹲位，核心绷紧稳定骨盆，双手交替或同步上下甩出连续波浪。", "让绳波一直传递到锚点，每组全力甩动 20–30 秒、休息 30–40 秒。", "切忌憋气，保持短促有力的连续呼气节奏。"],
     ["❌ 站得笔直晃腰甩绳 → 下背代偿易酸痛", "❌ 绳子拉得太紧甩不起波浪 → 应略向前走半步留出松弛弧度"]),

    ("跳绳", "自重", "cardio/jump-rope.gif", "time", ["心肺系统", "小腿三头肌"], ["前臂肌群", "核心肌群"],
     ["calves-gastroc-medial-left", "calves-gastroc-medial-right", "calves-gastroc-lateral-left", "calves-gastroc-lateral-right"],
     ["quads-left", "quads-right", "forearm-left", "forearm-right"],
     ["大臂贴近躯干两侧，仅靠手腕灵巧画小圆摇绳，起跳高度 2–4 厘米即可。", "前脚掌轻柔落地并保持膝盖微屈缓冲，严禁直腿脚跟砸地。", "每组 1–3 分钟或 100–200 次，组间休 30–60 秒，高效燃脂且省时。"],
     ["❌ 双臂张大抡大圈摇绳 → 肩臂迅速酸痛、节奏乱", "❌ 跳得过高或硬着陆 → 胫骨前侧与膝踝易劳损"]),

    ("波比跳", "自重", "cardio/burpee.gif", "time", ["心肺系统", "全身肌群", "股四头肌"], ["胸大肌", "核心肌群"],
     ["quads-left", "quads-right", "chest-upper-left", "chest-upper-right"],
     ["abs-upper-left", "abs-upper-right", "shoulder-front-left", "shoulder-front-right"],
     ["下蹲撑地 → 双脚后跳呈平板支撑（进阶可加一次俯卧撑）→ 收腿纵跳击掌。", "后跳呈平板瞬间务必绷紧核心与臀部，严禁塌腰砸地。", "落地屈膝缓冲，可按 40 秒训练 + 20 秒休息进行多轮燃脂循环。"],
     ["❌ 平板支撑阶段严重塌腰 → 下背疼痛风险高", "❌ 落地膝盖锁死硬震 → 冲击膝关节"]),

    ("登山跑", "自重", "cardio/mountain-climber.gif", "time", ["心肺系统", "腹直肌", "髋屈肌"], ["三角肌", "股四头肌"],
     ["abs-upper-left", "abs-upper-right", "abs-lower-left", "abs-lower-right"],
     ["shoulder-front-left", "shoulder-front-right", "quads-left", "quads-right"],
     ["双手在双肩正下方撑地呈高平板位，快速交替提膝向胸口靠近。", "全程保持肩、髋、踝呈一条直线，臀部不要越翘越高。", "高速冲刺侧重心肺燃脂，慢速控节奏侧重下腹深层雕刻。"],
     ["❌ 臀部高高撅起像倒 V → 核心张力大幅丢失", "❌ 双手推离肩部正下方太远 → 肩关节不稳"]),

    ("户外 / 自由慢跑", "自重", "cardio/run.gif", "time", ["心肺系统", "股四头肌", "小腿三头肌"], ["臀大肌", "腘绳肌"],
     ["quads-left", "quads-right", "calves-gastroc-medial-left", "calves-gastroc-medial-right"],
     ["gluteus-maximus-left", "gluteus-maximus-right", "hamstrings-medial-left", "hamstrings-medial-right"],
     ["躯干微微前倾利用重力向前推进，双臂前后摆动避免左右横向甩动。", "有氧燃脂建议维持在可说完整句子的 Zone 2 有氧心率区间 30 分钟以上。", "跑后务必对小腿、大腿前侧与臀部进行静态拉伸。"],
     ["❌ 身体后仰脚跟刹停着地 → 膝盖冲击倍增", "❌ 呼吸浅快只用胸式呼吸 → 容易岔气"]),

    ("哑铃波比跳", "哑铃", "cardio/dumbbell-burpee.gif", "time", ["心肺系统", "全身肌群", "股四头肌"], ["三角肌", "核心肌群"],
     ["quads-left", "quads-right", "gluteus-maximus-left", "gluteus-maximus-right"],
     ["shoulder-front-left", "shoulder-front-right", "abs-upper-left", "abs-upper-right"],
     ["双手持稳六角哑铃撑地，核心绷紧完成平板后跳与起身提拉。", "选轻至中等重量，手腕保持直立切勿翻折。"],
     ["❌ 使用圆头易滚动哑铃 → 撑地打滑存在手腕受伤风险"]),

    ("开合波比跳", "自重", "cardio/jack-burpee.gif", "time", ["心肺系统", "全身肌群"], ["腹直肌", "股四头肌"],
     ["quads-left", "quads-right", "abs-upper-left", "abs-upper-right"],
     ["shoulder-front-left", "shoulder-front-right", "calves-gastroc-medial-left", "calves-gastroc-medial-right"],
     ["在波比跳平板支撑阶段加入一次双脚开合跳，起身配合开合击掌。", "核心全程锁定防塌腰，落地轻盈缓冲。"],
     ["❌ 开合瞬间腰椎下坠 → 核心泄力"]),

    ("开合星跳", "自重", "cardio/star-jump-male.gif", "time", ["心肺系统", "股四头肌", "三角肌"], ["小腿三头肌", "核心肌群"],
     ["quads-left", "quads-right", "calves-gastroc-medial-left", "calves-gastroc-medial-right"],
     ["shoulder-side-left", "shoulder-side-right", "gluteus-medius-left", "gluteus-medius-right"],
     ["半蹲蓄力爆发向上跳起，空中四肢呈大字星形展开，落地顺势屈膝缓冲。", "极佳的全身爆发心肺热身与 HIIT 燃脂动作。"],
     ["❌ 落地双腿僵直 → 冲击膝踝关节"]),

    ("开合跳", "自重", "cardio/jack-jump-male.gif", "time", ["心肺系统", "小腿三头肌", "三角肌"], ["股四头肌", "核心肌群"],
     ["calves-gastroc-medial-left", "calves-gastroc-medial-right", "shoulder-side-left", "shoulder-side-right"],
     ["quads-left", "quads-right", "abs-upper-left", "abs-upper-right"],
     ["双脚跳开的同时双臂经体侧高举击掌，落地前脚掌缓冲并迅速并拢。", "非常适合力量训练前 2–3 分钟快速提升体温与心率。"],
     ["❌ 膝盖向内扣 → 落地时膝盖应与脚尖同向"]),

    ("滑冰侧跳", "自重", "cardio/skater-hops.gif", "time", ["心肺系统", "臀中肌", "股四头肌"], ["小腿三头肌", "核心肌群"],
     ["gluteus-medius-left", "gluteus-medius-right", "quads-left", "quads-right"],
     ["calves-gastroc-medial-left", "calves-gastroc-medial-right", "gluteus-maximus-left", "gluteus-maximus-right"],
     ["模拟速滑姿势单腿侧向蹬地跳起，对侧腿从后方轻点地平衡，双臂协调摆动。", "着地屈髋缓冲吸收冲击，极佳的臀中肌与侧向敏捷燃脂训练。"],
     ["❌ 落地摇晃膝盖内扣 → 应先缩小跨度稳住落地再提速"]),

    ("熊爬有氧", "自重", "cardio/bear-crawl.gif", "time", ["心肺系统", "核心肌群", "三角肌"], ["股四头肌", "肱三头肌"],
     ["abs-upper-left", "abs-upper-right", "shoulder-front-left", "shoulder-front-right"],
     ["quads-left", "quads-right", "triceps-long-left", "triceps-long-right"],
     ["四足撑地膝盖离地仅 2–3 厘米，保持背部平如桌面，对侧手脚同步向前小步移动。", "核心全力抗旋转，不要让臀部翘高或左右剧烈摇摆。"],
     ["❌ 步子跨太大臀部翘起 → 核心失活"]),

    ("靠墙高抬腿冲刺", "自重", "cardio/high-knee-against-wall.gif", "time", ["心肺系统", "髋屈肌", "股四头肌"], ["小腿三头肌", "核心肌群"],
     ["quads-left", "quads-right", "abs-lower-left", "abs-lower-right"],
     ["calves-gastroc-medial-left", "calves-gastroc-medial-right", "gluteus-maximus-left", "gluteus-maximus-right"],
     ["双手扶墙身体前倾约 45°，核心紧绷快速交替将膝盖爆发提至髋部高度。", "前脚掌抓地发力蹬伸，提升短跑驱动力与心肺无氧阈值。"],
     ["❌ 腰椎塌陷翘臀 → 保持从头到后脚跟呈直线"]),

    ("短步快频跑", "自重", "cardio/short-stride-run.gif", "time", ["心肺系统", "小腿三头肌", "股四头肌"], ["核心肌群"],
     ["calves-gastroc-medial-left", "calves-gastroc-medial-right", "quads-left", "quads-right"],
     ["abs-lower-left", "abs-lower-right"],
     ["原地或小步幅保持极高步频快速交替点地，双臂配合快频摆动。", "适合 HIIT 间歇快速拉高心率。"],
     ["❌ 憋气耸肩 → 保持肩颈放松均匀呼吸"]),

    ("原地剪刀跳", "自重", "cardio/scissor-jumps-male.gif", "time", ["心肺系统", "股四头肌", "小腿三头肌"], ["臀大肌"],
     ["quads-left", "quads-right", "calves-gastroc-medial-left", "calves-gastroc-medial-right"],
     ["gluteus-maximus-left", "gluteus-maximus-right"],
     ["双脚前后快速交替剪刀式跳跃，双臂反向前后摆动维持节奏。", "前脚掌弹性落地减少地面反冲。"],
     ["❌ 上半身过度前倾晃动 → 核心收紧直立"]),

    ("前后跨步跳", "自重", "cardio/astride-jumps-male.gif", "time", ["心肺系统", "小腿三头肌", "股四头肌"], ["核心肌群"],
     ["quads-left", "quads-right", "calves-gastroc-medial-left", "calves-gastroc-medial-right"],
     ["abs-upper-left", "abs-upper-right"],
     ["双脚呈开立与并拢或前后快速弹跳，保持轻盈步频与节奏呼吸。"],
     ["❌ 脚跟砸地发声过大 → 应前脚掌缓冲"]),

    ("滑雪步侧移", "自重", "cardio/ski-step.gif", "time", ["心肺系统", "股四头肌", "臀大肌"], ["小腿三头肌", "核心肌群"],
     ["quads-left", "quads-right", "gluteus-maximus-left", "gluteus-maximus-right"],
     ["calves-gastroc-medial-left", "calves-gastroc-medial-right", "abs-upper-left", "abs-upper-right"],
     ["双臂配合前后摆动模拟越野滑雪，膝盖微屈弹性节奏发力。"],
     ["❌ 膝盖锁死摆动 → 应保持微屈弹性"]),

    ("行进高抬腿箭步", "自重", "cardio/walking-high-knees-lunge.gif", "time", ["心肺系统", "股四头肌", "臀大肌"], ["髋屈肌", "核心肌群"],
     ["quads-left", "quads-right", "gluteus-maximus-left", "gluteus-maximus-right"],
     ["abs-lower-left", "abs-lower-right", "hamstrings-medial-left", "hamstrings-medial-right"],
     ["先高抬腿激活髋屈肌与核心，顺势迈出稳步箭步蹲，交替行进。", "非常棒的练腿前动态热身与下肢有氧复合动作。"],
     ["❌ 迈步过窄重心左右摇晃 → 双脚保持髋宽轨道"]),

    ("半蹲爆发跳", "自重", "cardio/semi-squat-jump-male.gif", "time", ["心肺系统", "股四头肌", "臀大肌"], ["小腿三头肌"],
     ["quads-left", "quads-right", "gluteus-maximus-left", "gluteus-maximus-right"],
     ["calves-gastroc-medial-left", "calves-gastroc-medial-right"],
     ["屈髋半蹲后爆发蹬地起跳，落地顺势屈膝缓冲无缝衔接下一次。"],
     ["❌ 落地膝盖内扣 → 膝盖全程对准脚尖"]),

    ("前后敏捷垫步", "自重", "cardio/back-and-forth-step.gif", "time", ["心肺系统", "小腿三头肌"], ["股四头肌"],
     ["calves-gastroc-medial-left", "calves-gastroc-medial-right"],
     ["quads-left", "quads-right"],
     ["前脚掌轻盈前后快速垫步切换，适合热身和组间主动恢复。"],
     ["❌ 重心过高僵硬 → 膝盖微屈保持弹性"]),

    ("360度转体摆动跳", "自重", "cardio/swing-360.gif", "time", ["心肺系统", "核心肌群", "股四头肌"], ["小腿三头肌"],
     ["quads-left", "quads-right", "obliques-left", "obliques-right"],
     ["calves-gastroc-medial-left", "calves-gastroc-medial-right"],
     ["核心带动可控旋转跳跃，落地稳住重心后再反向转回，避免眩晕。"],
     ["❌ 落地未稳急于再转 → 扭伤脚踝风险"]),
]

# ==============================================================================
# 2. 招牌精准中文名直译表（覆盖手臂/核心/臀部高频王牌动作）
# ==============================================================================
EXACT_ZH_BY_FILE = {
    # 手臂 - 肱二头肌
    "biceps/barbell-curl.gif": "杠铃弯举",
    "biceps/barbell-preacher-curl.gif": "杠铃牧师凳弯举",
    "biceps/barbell-reverse-curl.gif": "杠铃反握弯举",
    "biceps/barbell-drag-curl.gif": "杠铃贴身拖拽弯举",
    "biceps/barbell-close-grip-curl.gif": "窄距杠铃弯举",
    "biceps/barbell-wide-grip-curl.gif": "宽距杠铃弯举",
    "biceps/ez-barbell-curl.gif": "EZ曲杆杠铃弯举",
    "biceps/ez-barbell-preacher-curl.gif": "EZ曲杆牧师凳弯举",
    "biceps/ez-barbell-reverse-grip-curl.gif": "EZ曲杆反握弯举",
    "biceps/ez-barbell-close-grip-curl.gif": "EZ曲杆窄距弯举",
    "biceps/dumbbell-alternate-biceps-curl.gif": "哑铃交替弯举",
    "biceps/dumbbell-biceps-curl.gif": "哑铃二头弯举",
    "biceps/dumbbell-hammer-curl.gif": "哑铃锤式弯举",
    "biceps/dumbbell-incline-biceps-curl.gif": "上斜哑铃弯举",
    "biceps/dumbbell-incline-hammer-curl.gif": "上斜哑铃锤式弯举",
    "biceps/dumbbell-concentration-curl.gif": "哑铃集中弯举",
    "biceps/dumbbell-preacher-curl.gif": "哑铃牧师凳弯举",
    "biceps/dumbbell-zottman-curl.gif": "哑铃佐特曼弯举",
    "biceps/dumbbell-cross-body-hammer-curl.gif": "哑铃交叉锤式弯举",
    "biceps/dumbbell-seated-biceps-curl.gif": "坐姿哑铃弯举",
    "biceps/dumbbell-spider-curl.gif": "哑铃蜘蛛弯举",
    "biceps/cable-curl.gif": "绳索二头弯举",
    "biceps/cable-hammer-curl-with-rope.gif": "绳索对握锤式弯举",
    "biceps/cable-preacher-curl.gif": "绳索牧师凳弯举",
    "biceps/cable-one-arm-curl.gif": "单臂绳索弯举",
    "biceps/cable-overhead-curl.gif": "高位双臂绳索弯举",
    "biceps/cable-bayesian-curl.gif": "绳索背身拉长弯举（拜占庭弯举）",
    "biceps/lever-preacher-curl.gif": "固定器械牧师凳弯举",
    "biceps/lever-biceps-curl.gif": "固定器械坐姿弯举",
    "biceps/chin-up.gif": "反手窄距引体向上（二头主导）",
    # 手臂 - 肱三头肌
    "triceps/cable-pushdown.gif": "龙门架直杆三头下压",
    "triceps/cable-pushdown-with-rope-attachment.gif": "龙门架麻绳三头下压",
    "triceps/cable-overhead-triceps-extension-rope-attachment.gif": "绳索过头三头臂屈伸",
    "triceps/cable-one-arm-tricep-pushdown.gif": "单臂绳索三头下压",
    "triceps/cable-reverse-grip-triceps-pushdown-sz-bar.gif": "绳索反握三头下压",
    "triceps/cable-triceps-kickback.gif": "绳索俯身三头臂屈伸",
    "triceps/barbell-close-grip-bench-press.gif": "窄距杠铃卧推（三头主导）",
    "triceps/barbell-lying-triceps-extension-skull-crusher.gif": "杠铃仰卧碎颅臂屈伸",
    "triceps/ez-barbell-lying-triceps-extension.gif": "EZ曲杆仰卧臂屈伸（碎颅者）",
    "triceps/dumbbell-lying-triceps-extension.gif": "哑铃仰卧臂屈伸",
    "triceps/dumbbell-seated-triceps-extension.gif": "坐姿双手哑铃过头臂屈伸",
    "triceps/dumbbell-one-arm-triceps-extension.gif": "单臂哑铃颈后臂屈伸",
    "triceps/dumbbell-kickback.gif": "哑铃俯身三头臂屈伸",
    "triceps/triceps-dip.gif": "双杠臂屈伸（三头主导）",
    "triceps/bench-dip-on-floor.gif": "凳上反屈伸",
    "triceps/diamond-push-up.gif": "钻石俯卧撑（窄距练三头）",
    "triceps/lever-triceps-extension.gif": "固定器械坐姿三头臂屈伸",
    "triceps/lever-seated-dip.gif": "固定器械坐姿下压臂屈伸",
    "triceps/assisted-triceps-dip-kneeling.gif": "辅助双杠臂屈伸",
    "triceps/weighted-tricep-dips.gif": "负重双杠臂屈伸",
    # 手臂 - 前臂
    "forearms/barbell-wrist-curl.gif": "杠铃腕弯举",
    "forearms/barbell-reverse-wrist-curl.gif": "杠铃反握腕弯举",
    "forearms/barbell-standing-back-wrist-curl.gif": "站姿背后杠铃腕弯举",
    "forearms/dumbbell-wrist-curl.gif": "哑铃腕弯举",
    "forearms/dumbbell-reverse-wrist-curl.gif": "哑铃反握腕弯举",
    "forearms/dumbbell-seated-neutral-wrist-curl.gif": "坐姿哑铃对握腕弯举",
    "forearms/cable-wrist-curl.gif": "绳索腕弯举",
    "forearms/finger-curls.gif": "杠铃手指弯举",
    "forearms/wrist-rollerer.gif": "卷绳器前臂训练",
    # 核心 - 腹肌
    "abs/crunch-floor.gif": "仰卧地面卷腹",
    "abs/cable-kneeling-crunch.gif": "龙门架跪姿绳索卷腹",
    "abs/hanging-leg-raise.gif": "悬垂举腿",
    "abs/hanging-knee-raise.gif": "悬垂屈膝举腿",
    "abs/hanging-straight-leg-raise.gif": "悬垂直腿举腿",
    "abs/wheel-rollout.gif": "健腹轮滚轮",
    "abs/barbell-rollerout.gif": "杠铃腹肌滚轮",
    "abs/front-plank-with-twist.gif": "转体平板支撑",
    "abs/weighted-front-plank.gif": "负重平板支撑",
    "abs/side-plank-male.gif": "侧平板支撑",
    "abs/russian-twist.gif": "俄罗斯转体",
    "abs/weighted-russian-twist.gif": "负重俄罗斯转体",
    "abs/air-bike.gif": "仰卧空中蹬车卷腹",
    "abs/dead-bug.gif": "死虫式核心稳定",
    "abs/lying-leg-raise-flat-bench.gif": "平凳仰卧举腿",
    "abs/reverse-crunch.gif": "仰卧反向卷腹",
    "abs/v-up.gif": "V字两头起",
    "abs/jackknife-sit-up.gif": "折刀式两头起",
    "abs/flutter-kicks.gif": "仰卧交替剪刀腿",
    "abs/alternate-heel-touchers.gif": "仰卧交替摸脚跟",
    "abs/cocoons.gif": "虫茧式团身卷腹",
    "abs/decline-crunch.gif": "下斜凳卷腹",
    "abs/decline-sit-up.gif": "下斜凳仰卧起坐",
    "abs/lever-seated-crunch.gif": "固定器械坐姿卷腹",
    "abs/cable-twist.gif": "龙门架站姿核心转体",
    "abs/cable-side-bend.gif": "龙门架侧屈体（腹斜肌）",
    "abs/dumbbell-side-bend.gif": "哑铃负重体侧屈",
    "abs/captains-chair-straight-leg-raise.gif": "罗马椅直腿举腿",
    "abs/assisted-hanging-knee-raise.gif": "辅助悬垂屈膝举腿",
    "abs/3-4-sit-up.gif": "四分之三仰卧起坐",
    "abs/bottoms-up.gif": "仰卧垂直顶髋举腿",
    "abs/cross-body-crunch.gif": "仰卧交叉卷腹",
    "abs/oblique-crunches-floor.gif": "地面侧卷腹（腹斜肌）",
    "abs/dragon-flag.gif": "龙旗（高阶核心）",
    # 臀部
    "glutes/barbell-hip-thrust.gif": "杠铃臀推",
    "glutes/barbell-glute-bridge.gif": "杠铃臀桥",
    "glutes/barbell-single-leg-hip-thrust.gif": "杠铃单腿臀推",
    "glutes/smith-hip-thrust.gif": "史密斯机臀推",
    "glutes/lever-hip-thrust.gif": "固定器械臀推机",
    "glutes/glute-bridge-march.gif": "臀桥交替踏步",
    "glutes/single-leg-glute-bridge.gif": "自重单腿臀桥",
    "glutes/cable-glute-kickback.gif": "龙门架绳索后踢腿（练臀）",
    "glutes/cable-pull-through-with-rope.gif": "龙门架麻绳胯下前拉（臀部）",
    "glutes/cable-hip-abduction.gif": "龙门架绳索站姿髋外展",
    "glutes/dumbbell-glute-bridge.gif": "哑铃臀桥",
    "glutes/dumbbell-frog-pump.gif": "哑铃蛙式臀桥",
    "glutes/kettlebell-swing.gif": "壶铃摇摆（臀部爆发）",
    "glutes/band-hip-thrust.gif": "弹力带臀推",
    "glutes/band-lateral-walk.gif": "弹力带侧向蟹步走",
    "glutes/donkey-kicks.gif": "跪姿驴踢（臀大肌）",
    "glutes/fire-hydrant.gif": "跪姿侧抬腿（消防栓式）",
    "glutes/frog-reverse-hyperextension.gif": "蛙式反向山羊挺身（练臀）",
    "glutes/barbell-bulgarian-split-squat.gif": "杠铃保加利亚分腿蹲（臀主导）",
    "glutes/dumbbell-step-up.gif": "哑铃台阶登凳（练臀）",
    "abductors/lever-seated-hip-abduction.gif": "固定器械坐姿髋外展（练臀中肌）",
    "abductors/side-lying-hip-abduction.gif": "侧卧髋外展抬腿",
    "abductors/band-seated-hip-abduction.gif": "弹力带坐姿髋外展",
    "abductors/cable-hip-abduction.gif": "绳索站姿髋外展",
    "abductors/clamshell.gif": "侧卧蚌式开合（臀中肌激活）",
}

# 专业健身短语中译表（按长度倒序替换，保证干净中文命名）
PHRASE_MAP = [
    # 器材
    ("ez barbell", "EZ曲杆"), ("ez bar", "EZ曲杆"), ("sz bar", "EZ曲杆"),
    ("resistance band", "弹力带"), ("exercise ball", "健身球"), ("stability ball", "瑞士球"),
    ("medicine ball", "药球"), ("bosu ball", "波速球"), ("smith machine", "史密斯机"),
    ("smith", "史密斯机"), ("kettlebell", "壶铃"), ("dumbbell", "哑铃"),
    ("barbell", "杠铃"), ("cable", "绳索"), ("lever", "器械"),
    ("machine", "器械"), ("band", "弹力带"), ("suspended", "TRX悬吊"),
    ("weighted", "负重"), ("assisted", "辅助"), ("rope attachment", "麻绳"),
    ("with rope", "麻绳"), ("v bar", "V把"), ("plate", "杠铃片"), ("towel", "毛巾"),
    ("bodyweight", "自重"), ("roller", "滚轮"), ("sled", "倒蹬机"),
    ("captains chair", "罗马椅"), ("roman chair", "罗马椅"), ("preacher", "牧师凳"),
    ("incline bench", "上斜凳"), ("decline bench", "下斜凳"), ("flat bench", "平凳"),
    ("bench", "凳上"), ("floor", "地面"), ("wall", "靠墙"), ("box", "跳箱"), ("step", "台阶"),
    # 姿势与握法
    ("one arm", "单臂"), ("single arm", "单臂"), ("two arm", "双臂"),
    ("one leg", "单腿"), ("single leg", "单腿"), ("alternate", "交替"), ("alternating", "交替"),
    ("reverse grip", "反握"), ("underhand", "反握"), ("overhand", "正握"),
    ("neutral grip", "对握"), ("close grip", "窄距"), ("wide grip", "宽距"),
    ("cross body", "交叉"), ("inner", "内侧"), ("outer", "外侧"),
    ("standing", "站姿"), ("seated", "坐姿"), ("kneeling", "跪姿"),
    ("lying", "仰卧"), ("prone", "俯卧"), ("supine", "仰卧"), ("side lying", "侧卧"),
    ("incline", "上斜"), ("decline", "下斜"), ("bent over", "俯身"), ("hanging", "悬垂"),
    ("overhead", "过头"), ("behind back", "背后"), ("behind neck", "颈后"),
    ("high pulley", "高位"), ("low pulley", "低位"), ("high", "高位"), ("low", "低位"),
    ("concentration", "集中"), ("spider", "蜘蛛"), ("hammer", "锤式"),
    ("zottman", "佐特曼"), ("drag", "拖拽"), ("scott", "牧师凳"),
    ("bulgarian", "保加利亚"), ("romanian", "罗马尼亚"), ("sumo", "相扑"),
    ("curtsy", "屈膝礼"), ("reverse", "反向"), ("straight leg", "直腿"),
    ("bent knee", "屈膝"), ("side", "侧向"), ("front", "前侧"), ("back", "后侧"),
    ("split", "分腿"), ("narrow", "窄距"), ("wide", "宽距"), ("deep", "深度"),
    ("isometric", "等长静力"), ("pulse", "小幅脉冲"), ("elevated", "垫高"),
    ("cross", "交叉"), ("twisted", "转体"), ("twisting", "转体"), ("twist", "转体"),
    # 核心动作词
    ("biceps curl", "二头弯举"), ("bicep curl", "二头弯举"),
    ("triceps extension", "三头臂屈伸"), ("tricep extension", "三头臂屈伸"),
    ("triceps pushdown", "三头下压"), ("tricep pushdown", "三头下压"),
    ("skull crusher", "碎颅臂屈伸"), ("wrist curl", "腕弯举"),
    ("finger curl", "手指弯举"), ("preacher curl", "牧师凳弯举"),
    ("bench press", "卧推"), ("push up", "俯卧撑"), ("pushup", "俯卧撑"),
    ("pull up", "引体向上"), ("chin up", "反手引体"),
    ("hip thrust", "臀推"), ("glute bridge", "臀桥"), ("bridge", "臀桥"),
    ("hip abduction", "髋外展"), ("abduction", "外展"),
    ("hip adduction", "髋内收"), ("adduction", "内收"),
    ("glute kickback", "后踢腿"), ("kickback", "后踢臂屈伸"),
    ("donkey kick", "跪姿驴踢"), ("fire hydrant", "消防栓侧抬腿"),
    ("step up", "登凳"), ("lunge", "箭步蹲"), ("squat", "深蹲"), ("deadlift", "硬拉"),
    ("pull through", "胯下前拉"), ("good morning", "早安式体前屈"),
    ("hyperextension", "山羊挺身"), ("leg raise", "举腿"), ("knee raise", "屈膝举腿"),
    ("knee tuck", "屈膝收腹"), ("sit up", "仰卧起坐"), ("crunch", "卷腹"),
    ("plank", "平板支撑"), ("rollout", "滚轮"), ("roll out", "滚轮"),
    ("wood chop", "伐木转体"), ("chop", "伐木转体"), ("windshield wiper", "雨刷转髋"),
    ("bicycle", "空中蹬车"), ("heel touch", "摸脚跟"), ("toe touch", "摸脚尖"),
    ("flutter kick", "剪刀腿"), ("scissor", "剪刀腿"), ("v up", "V字两头起"),
    ("jackknife", "折刀收腹"), ("dead bug", "死虫式"), ("bird dog", "鸟狗式"),
    ("russian", "俄罗斯"), ("oblique", "腹斜肌"), ("abdominal", "腹部"),
    ("side bend", "体侧屈"), ("dip", "臂屈伸"), ("pushdown", "下压"),
    ("extension", "臂屈伸"), ("curl", "弯举"), ("press", "推举"),
    ("raise", "上举"), ("swing", "摇摆"), ("walk", "行走"),
    ("stretch", "拉伸"), ("rotation", "旋转"), ("kick", "踢腿"),
    ("circle", "画圈"), ("hold", "静力保持"), ("march", "踏步"),
    ("frog", "蛙式"), ("clamshell", "蚌式开合"), ("clam", "蚌式开合"),
    ("thruster", "火箭推"), ("clean", "高翻"), ("snatch", "抓举"),
    ("fly", "飞鸟"), ("row", "划船"), ("pull", "拉动"), ("lift", "提拉"),
    ("pronation", "旋前"), ("supination", "旋后"), ("radial deviation", "桡偏"), ("ulnar deviation", "尺偏"),
    ("biceps", "二头"), ("bicep", "二头"), ("triceps", "三头"), ("tricep", "三头"),
    ("forearm", "前臂"), ("wrist", "腕部"), ("glute", "臀部"), ("hip", "髋部"),
    ("ab", "腹部"), ("core", "核心"), ("arm", "手臂"), ("leg", "腿部"), ("knee", "屈膝"),
    ("hand", "手部"), ("finger", "手指"), ("elbow", "肘部"), ("shoulder", "肩部"),
    ("chest", "胸部"), ("back", "背部"), ("head", "头部"), ("body", "自重"),
    ("male", ""), ("female", ""), ("on", ""), ("with", ""), ("to", ""), ("in", ""), ("of", ""), ("the", ""), ("and", ""), ("at", ""), ("from", ""),
]
PHRASE_MAP.sort(key=lambda x: -len(x[0]))


def translate_en_to_zh(name_en):
    s = norm_en(name_en)
    # 去掉版本后缀 v 2 / v 3
    s = re.sub(r"\bv\s*\d+\b", "", s).strip()
    out = s
    for en, zh in PHRASE_MAP:
        out = re.sub(r"\b" + re.escape(en) + r"\b", zh, out)
    # 去多余空格，折叠连续相同词（如“器械器械”->“器械”）
    out = re.sub(r"\s+", "", out)
    for dup in ["哑铃", "杠铃", "绳索", "器械", "自重", "弹力带", "牧师凳", "二头", "三头", "弯举", "臂屈伸", "卷腹", "臀部", "核心", "单臂", "单腿"]:
        out = out.replace(dup + dup, dup)
    # 检查是否还残留英文（允许 EZ、TRX、V）
    residual = re.sub(r"(EZ|TRX|V字|HIIT|StairMaster)", "", out)
    if re.search(r"[a-zA-Z]{2,}", residual):
        return ""
    if len(out) < 2:
        return ""
    return out


# ==============================================================================
# 3. 收集要新增的 4 大部位动作（有氧 / 手臂 / 核心 / 臀部）
# ==============================================================================
new_items = []
seen_files = set()
seen_names_by_part = {p: set() for p in ["手臂", "核心", "臀部", "有氧"]}

# 先把已有 607 里的 gif 记录下来，避免在臀部与腿部产生重复干扰（臀部优先保留专属练臀动作）
base_607_names = {e["name"] for e in base_607}

# A. 加入精选全套有氧（优先置顶，确保跑步机/爬坡机排前排！）
for (zh_name, eq_zh, gif_file, mtype, pm_zh, sm_zh, p_ids, s_ids, tips, mistakes) in CURATED_CARDIO:
    if gif_file not in jahel_by_file:
        print("WARN curated cardio missing gif:", gif_file)
        continue
    jx = jahel_by_file[gif_file]
    seen_files.add(("有氧", gif_file))
    seen_names_by_part["有氧"].add(zh_name)
    new_items.append({
        "name": zh_name,
        "nameEn": jx.get("name", ""),
        "bodyPart": "有氧",
        "equipment": eq_zh,
        "primaryMuscles": pm_zh,
        "secondaryMuscles": sm_zh,
        "bodyMuscleIds": {"primary": p_ids, "secondary": s_ids},
        "tips": tips,
        "mistakes": mistakes,
        "metricType": mtype,
        "jahelFile": gif_file,
        "matchType": "exact",
    })


def pick_body_part_items(target_part, filter_fn, max_count):
    candidates = [x for x in jahel_list if filter_fn(x)]
    # 排序优先级：1) 在 EXACT_ZH_BY_FILE 中 2) 在 geng_by_en 中 3) 无 v2/v3/female 冗余
    def rank(x):
        f = x["file"]
        n = norm_en(x.get("name", ""))
        r = 0
        if f in EXACT_ZH_BY_FILE:
            r += 100
        if n in geng_by_en:
            r += 40
        if n in hasan_by_name and (hasan_by_name[n].get("instruction_steps") or {}).get("zh"):
            r += 20
        if re.search(r"\bv\s*[234]\b|\bfemale\b|\(female\)", n):
            r -= 50
        if "stretch" in n:
            r -= 15
        return -r

    candidates.sort(key=rank)
    added = 0
    for jx in candidates:
        if added >= max_count:
            break
        gif_file = jx["file"]
        n_en = norm_en(jx.get("name", ""))
        if re.search(r"\bv\s*[234]\b|\bfemale\b", n_en) and gif_file not in EXACT_ZH_BY_FILE:
            continue

        # 决定地道中文名
        zh_name = EXACT_ZH_BY_FILE.get(gif_file, "")
        geng_hit = geng_by_en.get(n_en)
        hasan_hit = hasan_by_name.get(n_en)
        if not zh_name and geng_hit and geng_hit.get("name_zh"):
            cand_zh = geng_hit["name_zh"].strip()
            if len(cand_zh) >= 2 and not re.search(r"[a-zA-Z]{4,}", cand_zh):
                zh_name = cand_zh
        if not zh_name:
            zh_name = translate_en_to_zh(jx.get("name", ""))
        if not zh_name:
            continue
        if zh_name in seen_names_by_part[target_part]:
            continue
        # 臀部避免和腿部原 607 完全同名重复（但允许不同名或招牌练臀）
        if target_part == "臀部" and zh_name in base_607_names and gif_file not in EXACT_ZH_BY_FILE:
            continue

        # 器械映射
        eq_raw = (jx.get("equipment") or "other").lower()
        eq_zh = JAHEL_EQ_TO_ZH.get(eq_raw, "其他")
        if "弹力带" in zh_name or "TRX" in zh_name:
            eq_zh = "TRX&弹力带"
        elif "史密斯" in zh_name:
            eq_zh = "史密斯机"
        elif "壶铃" in zh_name:
            eq_zh = "壶铃"
        elif "哑铃" in zh_name:
            eq_zh = "哑铃"
        elif "杠铃" in zh_name or "EZ曲杆" in zh_name:
            eq_zh = "杠铃"
        elif "绳索" in zh_name or "龙门架" in zh_name:
            eq_zh = "绳索"

        # 肌群映射
        p_en = []
        s_en = []
        if hasan_hit:
            if hasan_hit.get("target"):
                p_en.append(hasan_hit["target"].lower())
            s_en.extend([m.lower() for m in (hasan_hit.get("secondary_muscles") or [])])
        else:
            if jx.get("muscle"):
                p_en.append(jx["muscle"].lower())
            s_en.extend([m.lower() for m in (jx.get("secondaryMuscles") or [])])

        p_ids = []
        s_ids = []
        for m in p_en:
            p_ids.extend(TARGET_TO_BODY_IDS.get(m, []))
        for m in s_en:
            s_ids.extend(TARGET_TO_BODY_IDS.get(m, []))
        if target_part == "核心" and any(k in zh_name for k in ["侧", "转体", "俄罗斯", "体侧屈", "伐木", "腹斜"]):
            p_ids = ["obliques-left", "obliques-right", "abs-upper-left", "abs-upper-right"]
        if not p_ids:
            fb = {
                "手臂": ["biceps-left", "biceps-right", "triceps-long-left", "triceps-long-right"],
                "核心": ["abs-upper-left", "abs-upper-right", "abs-lower-left", "abs-lower-right"],
                "臀部": ["gluteus-maximus-left", "gluteus-maximus-right", "gluteus-medius-left", "gluteus-medius-right"],
            }
            p_ids = fb[target_part]
        p_ids = list(dict.fromkeys(p_ids))
        s_ids = [x for x in dict.fromkeys(s_ids) if x not in p_ids][:6]

        p_zh = list(dict.fromkeys([EN_MUSCLE_TO_ZH.get(m, m) for m in p_en if EN_MUSCLE_TO_ZH.get(m)])) or [target_part + "核心肌群"]
        s_zh = list(dict.fromkeys([EN_MUSCLE_TO_ZH.get(m, m) for m in s_en if EN_MUSCLE_TO_ZH.get(m) and EN_MUSCLE_TO_ZH.get(m) not in p_zh]))[:3]

        # 要点与常见错误
        if geng_hit and geng_hit.get("cues_zh"):
            tips = geng_hit["cues_zh"][:4]
            mistakes = geng_hit.get("mistakes_zh", [])[:3] or PART_TIPS[target_part][1]
        elif hasan_hit and (hasan_hit.get("instruction_steps") or {}).get("zh"):
            tips = hasan_hit["instruction_steps"]["zh"][:4]
            mistakes = PART_TIPS[target_part][1]
        else:
            tips, mistakes = PART_TIPS[target_part]

        # metricType
        metric_type = "reps" if eq_zh == "自重" and "负重" not in zh_name else "weight_reps"
        if any(k in zh_name for k in ["平板支撑", "侧平板", "静力", "拉伸", "保持", "剪刀腿", "死虫"]):
            metric_type = "time"

        seen_names_by_part[target_part].add(zh_name)
        seen_files.add((target_part, gif_file))
        new_items.append({
            "name": zh_name,
            "nameEn": jx.get("name", ""),
            "bodyPart": target_part,
            "equipment": eq_zh,
            "primaryMuscles": p_zh,
            "secondaryMuscles": s_zh,
            "bodyMuscleIds": {"primary": p_ids, "secondary": s_ids},
            "tips": tips,
            "mistakes": mistakes,
            "metricType": metric_type,
            "jahelFile": gif_file,
            "matchType": "exact",
        })
        added += 1


# B. 扩充手臂（二头+三头+前臂）、核心（腹肌+前锯肌）、臀部（臀大肌+髋外展）
pick_body_part_items("手臂", lambda x: x.get("bodyPart") == "arms" and x["file"] != "triceps/ski-ergometer.gif", 120)
pick_body_part_items("核心", lambda x: x.get("bodyPart") == "core" or x.get("muscle") in ("abs", "serratus-anterior"), 80)
pick_body_part_items("臀部", lambda x: x.get("muscle") in ("glutes", "abductors"), 55)

print("New items breakdown:", Counter(x["bodyPart"] for x in new_items), "Total new:", len(new_items), flush=True)

# ==============================================================================
# 4. 一次性拉取所有需要的 360x360 GIF（保留老 244 份 + 拉取新需要的去重 GIF）
# ==============================================================================
with open(PREVIEW_607, encoding="utf-8") as f:
    old_gifs = {e["media"]["jahelFile"] for e in json.load(f)["exercises"] if e["media"].get("jahelFile")}
new_gifs = {x["jahelFile"] for x in new_items}
all_gifs = sorted(old_gifs | new_gifs)
need_dl = [gf for gf in all_gifs if not os.path.exists(os.path.join(JAHEL_REPO, gf))]
print(f"Total unique GIFs needed: {len(all_gifs)} (old={len(old_gifs)}, new_only={len(new_gifs - old_gifs)}, missing_locally={len(need_dl)})", flush=True)

if need_dl:
    print(f"Downloading {len(need_dl)} new 360x360 GIFs via 12 parallel curl workers...", flush=True)
    RAW = "https://raw.githubusercontent.com/JahelCuadrado/ExerciseGymGifsDB/main"
    done_cnt = 0
    fail_cnt = 0
    def dl(gf):
        dst = os.path.join(JAHEL_REPO, gf)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        for _ in range(3):
            r = subprocess.run(
                ["curl.exe", "-sSL", "--connect-timeout", "10", "--max-time", "30", "-o", dst, f"{RAW}/{gf}"],
                capture_output=True
            )
            if r.returncode == 0 and os.path.exists(dst) and os.path.getsize(dst) > 1000:
                return gf, True
        return gf, False
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        for gf, ok in pool.map(dl, need_dl):
            if ok:
                done_cnt += 1
            else:
                fail_cnt += 1
                print("FAILED DOWNLOAD:", gf, flush=True)
            if (done_cnt + fail_cnt) % 25 == 0 or (done_cnt + fail_cnt) == len(need_dl):
                print(f"  Download progress: {done_cnt}/{len(need_dl)} ok, {fail_cnt} failed", flush=True)

# ==============================================================================
# 5. 多线程转码动态 WebP + 180px 缩略图（已有文件自动秒跳过！）
# ==============================================================================
def convert_one(gf):
    src = os.path.join(JAHEL_REPO, gf)
    if not os.path.exists(src):
        return gf, "", 0, 0, False
    key = slug_key(gf)
    dst_anim = os.path.join(ANIMS_DIR, f"{key}.webp")
    dst_thumb = os.path.join(THUMBS_DIR, f"{key}.webp")
    if os.path.exists(dst_anim) and os.path.getsize(dst_anim) > 1000 and os.path.exists(dst_thumb) and os.path.getsize(dst_thumb) > 500:
        return gf, key, os.path.getsize(dst_anim), os.path.getsize(dst_thumb), True
    try:
        im = Image.open(src)
        frames = []
        durations = []
        for fr in ImageSequence.Iterator(im):
            frames.append(fr.convert("RGBA"))
            dur = fr.info.get("duration", 120)
            durations.append(dur if dur and dur > 10 else 120)
        if not frames:
            return gf, key, 0, 0, False
        frames[0].save(
            dst_anim, format="WEBP", save_all=True,
            append_images=frames[1:], duration=durations,
            loop=0, quality=72, method=4
        )
        frames[0].convert("RGB").resize((180, 180), Image.Resampling.LANCZOS).save(
            dst_thumb, format="WEBP", quality=80
        )
        return gf, key, os.path.getsize(dst_anim), os.path.getsize(dst_thumb), True
    except Exception as e:
        print(f"ERR convert {gf}: {e}", flush=True)
        return gf, key, 0, 0, False

conv_map = {}
anim_bytes = 0
thumb_bytes = 0
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
    for gf, key, ab, tb, ok in pool.map(convert_one, all_gifs):
        if ok:
            conv_map[gf] = key
            anim_bytes += ab
            thumb_bytes += tb

print(f"All WebP ready: {len(conv_map)}/{len(all_gifs)} | Anims={anim_bytes/1024/1024:.2f}MB | Thumbs={thumb_bytes/1024/1024:.2f}MB", flush=True)

# ==============================================================================
# 6. 组装最终 app/data/exercises.json（607 原版 + 新增 4 大部位）
# ==============================================================================
final_exercises = list(base_607)
seq = 608
for item in new_items:
    key = conv_map.get(item["jahelFile"], "")
    if not key:
        continue
    final_exercises.append({
        "id": f"ex_{seq:04d}" if seq >= 1000 else f"ex_{seq:03d}",
        "seq": seq,
        "name": item["name"],
        "nameEn": item["nameEn"],
        "pinyin": "",
        "bodyPart": item["bodyPart"],
        "equipment": item["equipment"],
        "primaryMuscles": item["primaryMuscles"],
        "secondaryMuscles": item["secondaryMuscles"],
        "bodyMuscleIds": item["bodyMuscleIds"],
        "tips": item["tips"],
        "mistakes": item["mistakes"],
        "metricType": item["metricType"],
        "media": {
            "thumb": f"/static/thumbs/{key}.webp",
            "anim": f"/static/anims/{key}.webp",
            "matchType": item["matchType"],
        },
    })
    seq += 1

part_summary = dict(Counter(e["bodyPart"] for e in final_exercises))
with open(DATA_JSON, "w", encoding="utf-8") as f:
    json.dump({
        "version": "2026.12.v3",
        "count": len(final_exercises),
        "uniqueAnims": len(conv_map),
        "bodyParts": ["胸", "背", "腿", "肩", "手臂", "核心", "臀部", "有氧"],
        "exercises": final_exercises,
    }, f, ensure_ascii=False, separators=(",", ":"))

print(f"SAVED {DATA_JSON} ({os.path.getsize(DATA_JSON)/1024:.1f} KB)")
print("FINAL TOTAL:", len(final_exercises), "| PARTS:", part_summary)
for p in ["有氧", "手臂", "核心", "臀部"]:
    samps = [e["name"] for e in final_exercises if e["bodyPart"] == p][:10]
    print(f"  [{p}] sample:", " / ".join(samps))
