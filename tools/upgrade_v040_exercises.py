# -*- coding: utf-8 -*-
"""
MoveFit v0.4.0 动作库方案 A（P0 核心精装版：891 -> 1002 个动作）升级脚本
特性：
1. 100% 严格保留 ex_001 ~ ex_891 原 ID 与模板绑定主名，绝不破坏用户既有训练历史与收藏；
2. 原地修复 10+ 处严重机翻、器械错标、以及 10+ 处穿帮错配动图（如面拉错配耸肩、深蹲错配提踵等）；
3. 为 80+ 高频既有动作增补地道健身房中文别名 `aliases`（如蝴蝶机夹胸、龙门架夹胸、MAG 下拉、RDL、脸拉、楼梯机等）；
4. 新增 111 个商用健身房 P0 刚需动作（ex_892 ~ ex_1002），覆盖胸/背/肩/腿/臀部/手臂/核心/有氧 8 大部位；
5. 自动并发拉取缺失的 360x360 3D GIF 并转为动态 WebP + 180px 缩略图，幂等可重跑，执行结束做 0 缺失全量校验。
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
JAHEL_REPO = os.path.join(ROOT, "vendor-sources", "ExerciseGymGifsDB")
JAHEL_JSON = os.path.join(JAHEL_REPO, "api", "en", "exercises.json")
HASAN_JSON = os.path.join(ROOT, "vendor-sources", "exercises-dataset", "data", "exercises.json")
GENG_JSON = os.path.join(ROOT, "vendor-sources", "gym-exercise-guide", "data", "exercises.zh.json")
ANIMS_DIR = os.path.join(ROOT, "app", "static", "anims")
THUMBS_DIR = os.path.join(ROOT, "app", "static", "thumbs")
os.makedirs(ANIMS_DIR, exist_ok=True)
os.makedirs(THUMBS_DIR, exist_ok=True)


def slug_key(gif_rel):
    base = gif_rel.replace("/", "__").replace(".gif", "")
    return re.sub(r"[^a-zA-Z0-9_\-]", "_", base)


def norm_en(s):
    return re.sub(r"[^a-z0-9]+", " ", (s or "").lower()).strip()


with open(DATA_JSON, encoding="utf-8") as f:
    cur_data = json.load(f)

# 幂等保护：始终以原 ex_001 ~ ex_891 为基底
base_list = [e for e in cur_data["exercises"] if int(e["id"].split("_")[1]) <= 891]
assert len(base_list) == 891, f"Expected 891 base exercises, got {len(base_list)}"
by_id = {e["id"]: e for e in base_list}

with open(JAHEL_JSON, encoding="utf-8") as f:
    raw_j = json.load(f)
jahel_list = raw_j if isinstance(raw_j, list) else raw_j.get("exercises", raw_j.get("data", []))
jahel_by_file = {x["file"]: x for x in jahel_list}

with open(GENG_JSON, encoding="utf-8") as f:
    geng_list = json.load(f)
geng_by_en = {norm_en(g.get("name_en", "")): g for g in geng_list}

# ==============================================================================
# 1. 原地修复严重机翻、器械错标与高危动图错配（严禁更改 ID）
# ==============================================================================
INPLACE_FIXES = {
    "ex_079": {"name": "坐姿蝴蝶机夹胸（握把式）"},
    "ex_134": {"equipment": "哑铃"},
    "ex_461": {"equipment": "史密斯机"},
    "ex_469": {"equipment": "史密斯机"},
    "ex_567": {"equipment": "悍马机"},
    "ex_601": {"equipment": "史密斯机"},
    "ex_686": {"name": "平板撑肘推起（三头）"},
    "ex_735": {"name": "平凳仰卧哑铃二头弯举"},
    "ex_736": {"name": "平凳仰卧哑铃弯举"},
    "ex_789": {"name": "仰卧肘触膝卷腹"},
    "ex_803": {"name": "45度罗马椅体侧屈"},
    "ex_825": {"name": "前水平（街健核心）", "equipment": "自重", "metricType": "time"},
    "ex_831": {"name": "平凳仰卧屈膝收腹"},
    "ex_860": {"name": "弹力带俯身伸髋后踢"},
    "ex_873": {"name": "凳上自重伸髋"},
    "ex_876": {"name": "龙门架绳索站姿后踢腿（练臀）"},
    "ex_889": {"equipment": "器械"},
    "ex_890": {"equipment": "器械"},
    "ex_891": {"equipment": "器械"},
}

for eid, patch in INPLACE_FIXES.items():
    if eid in by_id:
        by_id[eid].update(patch)

# 高危错配动图替换（file -> matchType）
ANIM_FIXES = {
    "ex_026": ("pectorals/deep-push-up.gif", "exact"),
    "ex_148": ("glutes/barbell-rack-pull.gif", "exact"),
    "ex_235": ("upper-back/lever-reverse-t-bar-row.gif", "exact"),
    "ex_239": ("spine/lever-back-extension.gif", "exact"),
    "ex_271": ("lats/muscle-up.gif", "exact"),
    "ex_369": ("glutes/sled-hack-squat.gif", "shared"),
    "ex_370": ("glutes/sled-hack-squat.gif", "shared"),
    "ex_372": ("glutes/sled-hack-squat.gif", "shared"),
    "ex_386": ("glutes/sled-45-leg-press.gif", "exact"),
    "ex_388": ("glutes/sled-hack-squat.gif", "shared"),
    "ex_390": ("glutes/sled-lying-squat.gif", "shared"),
    "ex_396": ("glutes/sled-45-leg-press.gif", "exact"),
    "ex_398": ("glutes/sled-lying-squat.gif", "exact"),
    "ex_425": ("glutes/jump-squat.gif", "exact"),
    "ex_432": ("glutes/single-leg-squat-pistol-male.gif", "exact"),
    "ex_434": ("glutes/lunge-with-jump.gif", "exact"),
    "ex_436": ("glutes/jump-squat.gif", "exact"),
    "ex_548": ("delts/cable-standing-rear-delt-row-with-rope.gif", "exact"),
    "ex_571": ("delts/band-standing-rear-delt-row.gif", "shared"),
    "ex_591": ("triceps/handstand-push-up.gif", "exact"),
    "ex_592": ("triceps/handstand-push-up.gif", "exact"),
}

# ==============================================================================
# 2. 为既有 ex_001 ~ ex_891 高频动作补全商用健身房中文俗称 aliases
# ==============================================================================
EXISTING_ALIASES = {
    "ex_001": ["平板卧推", "平板杠铃卧推", "卧推", "胸推"],
    "ex_004": ["上斜卧推", "上胸卧推", "上斜杠铃推胸"],
    "ex_005": ["下斜卧推", "下胸卧推"],
    "ex_008": ["平板哑铃卧推", "平板卧推", "哑铃推胸"],
    "ex_010": ["上斜卧推", "哑铃上斜推胸", "上胸哑铃卧推"],
    "ex_040": ["龙门架夹胸", "龙门架飞鸟", "绳索飞鸟", "大飞鸟"],
    "ex_041": ["龙门架夹胸", "绳索大飞鸟", "立姿夹胸"],
    "ex_043": ["龙门架低位夹胸", "上胸夹胸", "低位绳索夹胸"],
    "ex_044": ["龙门架高位夹胸", "下胸夹胸", "高位绳索夹胸"],
    "ex_047": ["坐姿悍马推胸", "挂片推胸机", "分动推胸机"],
    "ex_048": ["悍马上斜推胸", "上斜推胸机", "上斜挂片推胸"],
    "ex_050": ["悍马下斜推胸", "下斜推胸机"],
    "ex_063": ["史密斯平板卧推", "史密斯推胸", "史密斯卧推"],
    "ex_065": ["史密斯上斜卧推", "史密斯上斜推胸", "史密斯上胸"],
    "ex_067": ["坐姿推胸机", "坐姿固定器械推胸", "推胸机", "固定推胸"],
    "ex_069": ["蝴蝶机夹胸", "把手式夹胸机"],
    "ex_070": ["蝴蝶机夹胸", "坐姿夹胸机", "夹胸机", "Pec Deck"],
    "ex_079": ["蝴蝶机夹胸", "坐姿夹胸机"],
    "ex_080": ["坐姿上斜推胸机", "上斜固定推胸", "上斜器械推胸"],
    "ex_096": ["练胸双杠臂屈伸", "双杠下胸", "双杠屈臂撑"],
    "ex_097": ["负重双杠臂屈伸", "负重双杠练胸"],
    "ex_144": ["俯身杠铃划船", "正手杠铃划船", "俯身划船"],
    "ex_145": ["耶茨划船", "反握杠铃划船", "反手俯身划船"],
    "ex_150": ["T杠划船", "窄距T杠划船", "地雷管划船", "T把划船"],
    "ex_153": ["T杠划船", "T把划船", "地雷管T杠划船"],
    "ex_154": ["宽距T杠划船", "T杠宽握划船"],
    "ex_156": ["俯身哑铃划船", "双臂哑铃划船"],
    "ex_162": ["单臂哑铃划船", "单手哑铃划船", "手扶哑铃划船", "锯木式划船"],
    "ex_178": ["高位下拉", "宽握高位下拉", "背阔肌下拉", "正握高位下拉"],
    "ex_179": ["窄距高位下拉", "窄握高位下拉"],
    "ex_180": ["直臂下拉", "龙门架直臂下压", "绳索直臂下拉"],
    "ex_181": ["龙门架坐姿划船", "绳索坐姿划船", "低位划船", "V把坐姿划船"],
    "ex_182": ["宽握坐姿绳索划船", "龙门架宽距划船"],
    "ex_184": ["窄握坐姿绳索划船", "V把坐姿划船"],
    "ex_187": ["V把高位下拉", "V把窄距高位下拉", "对握窄距下拉", "MAG窄握下拉"],
    "ex_189": ["直杆直臂下压", "龙门架直杆下压"],
    "ex_192": ["单臂高位下拉", "单手高位下拉", "龙门架单臂下拉"],
    "ex_196": ["V把坐姿划船", "V杆坐姿划船"],
    "ex_200": ["MAG高位下拉", "MAG握把高位下拉", "中距对握高位下拉", "平行握高位下拉"],
    "ex_202": ["绳索高位下拉", "龙门架高位下拉"],
    "ex_211": ["悍马坐姿划船", "挂片划船机", "分动式划船机"],
    "ex_212": ["悍马高位下拉", "分动式高位下拉", "挂片高位下拉"],
    "ex_229": ["史密斯划船", "史密斯机反手杠铃划船"],
    "ex_232": ["固定T杠划船", "器械T杠划船"],
    "ex_233": ["辅助引体向上机", "器械辅助引体", "跪姿辅助引体"],
    "ex_235": ["胸托T杠划船", "俯卧T杠划船", "胸托划船", "斜板T杠划船"],
    "ex_244": ["坐姿固定器械划船", "固定器械划船", "坐姿划船机"],
    "ex_272": ["宽距引体向上", "正手引体向上", "单杠引体"],
    "ex_277": ["罗马椅挺身", "背部伸展", "下背挺身", "45度山羊挺身"],
    "ex_311": ["深蹲", "后蹲", "高杠深蹲"],
    "ex_314": ["杠铃前蹲", "颈前深蹲"],
    "ex_315": ["杠铃硬拉", "传统硬拉", "经典硬拉"],
    "ex_316": ["相扑硬拉", "宽距硬拉"],
    "ex_317": ["杠铃RDL", "RDL", "罗马尼亚硬拉"],
    "ex_321": ["杠铃保加利亚分腿蹲", "保加利亚分腿蹲"],
    "ex_325": ["安全深蹲杠深蹲", "SSB深蹲"],
    "ex_327": ["杠铃提踵", "站姿提踵"],
    "ex_330": ["哑铃罗马尼亚硬拉", "哑铃RDL"],
    "ex_332": ["高脚杯深蹲", "酒杯深蹲"],
    "ex_337": ["哑铃保加利亚分腿蹲", "保加利亚分腿蹲", "单腿保加利亚蹲"],
    "ex_360": ["壶铃高脚杯深蹲", "壶铃酒杯深蹲"],
    "ex_370": ["摆式深蹲", "Pendulum Squat", "钟摆深蹲机"],
    "ex_373": ["史密斯深蹲"],
    "ex_376": ["史密斯保加利亚分腿蹲", "史密斯分腿蹲"],
    "ex_379": ["哈克深蹲", "哈克深蹲机", "Hack Squat"],
    "ex_381": ["俯卧腿弯举", "趴姿腿弯举", "器械俯卧腿弯举", "俯卧勾腿"],
    "ex_382": ["坐姿腿弯举机", "腘绳肌弯举", "坐姿勾腿"],
    "ex_384": ["腿屈伸机", "踢腿机", "坐姿踢腿机", "股四头肌伸展机"],
    "ex_385": ["倒蹬机", "45度腿举", "坐姿腿举", "蹬腿机"],
    "ex_386": ["倒蹬机", "45度倒蹬", "45度腿举", "腿举机"],
    "ex_396": ["45度倒蹬", "窄距倒蹬机", "45度腿举"],
    "ex_400": ["夹腿机", "大腿内收机", "开合机内收", "坐姿内收机"],
    "ex_475": ["军事推举", "站姿推肩", "OHP", "过头推举"],
    "ex_477": ["坐姿推肩", "杠铃推肩", "坐姿杠铃推肩"],
    "ex_481": ["杠铃提拉", "宽距提拉"],
    "ex_497": ["哑铃坐姿推举", "坐姿哑铃推举", "坐姿哑铃推肩", "推肩"],
    "ex_499": ["古巴旋转", "肩袖外旋推举"],
    "ex_500": ["阿诺德推举", "旋转哑铃推肩"],
    "ex_502": ["哑铃侧平举", "站姿哑铃侧平举", "飞鸟侧平举"],
    "ex_506": ["哑铃前平举", "交替前平举"],
    "ex_507": ["哑铃俯身飞鸟", "哑铃后束飞鸟", "俯身侧平举"],
    "ex_511": ["哑铃提拉", "哑铃直立划船"],
    "ex_540": ["绳索提拉", "龙门架直立划船"],
    "ex_546": ["龙门架双臂侧平举", "龙门架侧平举", "低位绳索侧平举"],
    "ex_547": ["龙门架单臂侧平举", "单臂绳索侧平举", "高位绳索侧平举"],
    "ex_548": ["绳索面拉", "龙门架面拉", "脸拉", "拉面", "Face Pull"],
    "ex_555": ["卧姿面拉", "躺姿面拉"],
    "ex_556": ["悍马机推肩", "悍马推肩", "挂片推肩机"],
    "ex_561": ["史密斯推肩", "史密斯坐姿推举"],
    "ex_562": ["坐姿器械侧平举", "侧平举机", "固定侧平举"],
    "ex_563": ["坐姿固定推肩机", "推肩机", "器械推肩"],
    "ex_564": ["反向蝴蝶机", "反向蝴蝶机后束", "蝴蝶机后束", "反向飞鸟机"],
    "ex_569": ["反向蝴蝶机", "坐姿反向飞鸟机", "后束飞鸟机"],
    "ex_608": ["跑步机爬坡", "爬坡走", "12-3-30爬坡"],
    "ex_609": ["慢跑", "跑步机有氧", "室内跑"],
    "ex_610": ["楼梯机", "登山机", "台阶机", "爬楼机"],
    "ex_611": ["椭圆机有氧", "太空漫步机"],
    "ex_612": ["动感单车", "单车", "室内骑行"],
    "ex_614": ["风阻单车", "Assault Bike", "风车"],
    "ex_615": ["Concept2", "风阻划船机", "划船机有氧"],
    "ex_616": ["SkiErg", "滑雪机有氧"],
    "ex_637": ["直杆杠铃弯举", "站姿杠铃弯举"],
    "ex_638": ["龙门架牧师凳弯举", "绳索牧师凳"],
    "ex_642": ["杠铃牧师凳", "斜托杠铃弯举"],
    "ex_655": ["哑铃牧师凳", "斜托哑铃弯举"],
    "ex_658": ["曲杆弯举", "曲杆杠铃弯举", "W杆弯举"],
    "ex_660": ["器械牧师凳弯举", "坐姿牧师凳机"],
    "ex_668": ["碎颅者", "仰卧杠铃臂屈伸", "杠铃碎颅者"],
    "ex_669": ["板凳臂屈伸", "凳上臂屈伸", "三头反屈伸"],
    "ex_670": ["单臂三头下压", "龙门架单臂下压"],
    "ex_671": ["过头绳索臂屈伸", "绳索颈后臂屈伸", "绳索过头伸展"],
    "ex_672": ["麻绳下压", "绳索下压", "三头下压", "龙门架三头下压"],
    "ex_673": ["直杆下压", "龙门架下压", "直杆三头下压"],
    "ex_677": ["哑铃颈后臂屈伸", "双手哑铃过头臂屈伸", "坐姿颈后臂屈伸"],
    "ex_758": ["空中自行车", "自行车卷腹", "单车卷腹"],
    "ex_764": ["健腹凳卷腹", "下斜卷腹"],
    "ex_766": ["单杠悬垂举腿", "吊杠举腿"],
    "ex_772": ["跪姿卷腹", "绳索卷腹", "祈祷卷腹", "龙门架卷腹"],
    "ex_775": ["罗马椅举腿", "倚靠举腿"],
    "ex_780": ["卷腹机", "坐姿卷腹机", "固定器械卷腹"],
    "ex_837": ["臀桥", "杠铃臀桥"],
    "ex_838": ["坐姿髋外展机", "外展机", "分腿机", "开合机外展", "臀中肌外展机"],
    "ex_839": ["绳索胯下前拉", "练臀前拉", "龙门架胯下前拉"],
    "ex_876": ["龙门架后踢", "绳索后踢腿", "龙门架站姿后踢", "绳索后蹬"],
    "ex_889": ["45度倒蹬机", "45度腿举"],
}

# ==============================================================================
# 3. 111 个 P0 核心新增商用健身房刚需动作（ex_892 ~ ex_1002）
# ==============================================================================
MUSCLE_PRESETS = {
    "chest_all": (["胸大肌"], ["肱三头肌", "三角肌前束"], ["chest-upper-left", "chest-upper-right", "chest-lower-left", "chest-lower-right"], ["triceps-long-left", "triceps-long-right", "shoulder-front-left", "shoulder-front-right"]),
    "chest_upper": (["胸大肌上束"], ["三角肌前束", "肱三头肌"], ["chest-upper-left", "chest-upper-right"], ["shoulder-front-left", "shoulder-front-right", "triceps-long-left", "triceps-long-right"]),
    "chest_lower": (["胸大肌下束"], ["肱三头肌", "三角肌前束"], ["chest-lower-left", "chest-lower-right"], ["triceps-long-left", "triceps-long-right", "shoulder-front-left", "shoulder-front-right"]),
    "traps": (["斜方肌上束"], ["斜方肌中束", "前臂肌群"], ["traps-upper-left", "traps-upper-right"], ["traps-mid-left", "traps-mid-right", "forearm-left", "forearm-right"]),
    "lats": (["背阔肌"], ["肱二头肌", "大圆肌", "上背肌群"], ["lats-upper-left", "lats-upper-right", "lats-mid-left", "lats-mid-right", "lats-lower-left", "lats-lower-right"], ["biceps-left", "biceps-right", "traps-mid-left", "traps-mid-right"]),
    "upper_back": (["上背肌群", "背阔肌"], ["三角肌后束", "肱二头肌"], ["traps-mid-left", "traps-mid-right", "lats-upper-left", "lats-upper-right", "lats-mid-left", "lats-mid-right"], ["deltoid-rear-left", "deltoid-rear-right", "biceps-left", "biceps-right"]),
    "lower_back": (["竖脊肌", "下背肌群"], ["臀大肌", "腘绳肌"], ["lower-back-erectors-left", "lower-back-erectors-right"], ["gluteus-maximus-left", "gluteus-maximus-right", "hamstrings-medial-left", "hamstrings-medial-right"]),
    "delt_front_side": (["三角肌前束", "三角肌中束"], ["肱三头肌", "斜方肌上束"], ["shoulder-front-left", "shoulder-front-right", "shoulder-side-left", "shoulder-side-right"], ["triceps-long-left", "triceps-long-right", "traps-upper-left", "traps-upper-right"]),
    "delt_side": (["三角肌中束"], ["三角肌前束", "斜方肌上束"], ["shoulder-side-left", "shoulder-side-right"], ["shoulder-front-left", "shoulder-front-right", "traps-upper-left", "traps-upper-right"]),
    "delt_rear": (["三角肌后束"], ["斜方肌中束", "菱形肌"], ["deltoid-rear-left", "deltoid-rear-right"], ["traps-mid-left", "traps-mid-right"]),
    "calves": (["小腿三头肌"], ["比目鱼肌"], ["calves-gastroc-medial-left", "calves-gastroc-medial-right", "calves-gastroc-lateral-left", "calves-gastroc-lateral-right"], []),
    "quads": (["股四头肌"], ["臀大肌", "腘绳肌"], ["quads-left", "quads-right"], ["gluteus-maximus-left", "gluteus-maximus-right", "hamstrings-lateral-left", "hamstrings-lateral-right"]),
    "hamstrings": (["腘绳肌"], ["臀大肌", "竖脊肌"], ["hamstrings-medial-left", "hamstrings-medial-right", "hamstrings-lateral-left", "hamstrings-lateral-right"], ["gluteus-maximus-left", "gluteus-maximus-right", "lower-back-erectors-left", "lower-back-erectors-right"]),
    "adductors": (["大腿内收肌"], ["股四头肌"], ["adductors-left", "adductors-right"], ["quads-left", "quads-right"]),
    "glutes": (["臀大肌"], ["腘绳肌", "臀中肌"], ["gluteus-maximus-left", "gluteus-maximus-right"], ["hamstrings-medial-left", "hamstrings-medial-right", "gluteus-medius-left", "gluteus-medius-right"]),
    "glute_med": (["臀中肌"], ["臀大肌"], ["gluteus-medius-left", "gluteus-medius-right"], ["gluteus-maximus-left", "gluteus-maximus-right"]),
    "biceps": (["肱二头肌"], ["前臂肌群"], ["biceps-left", "biceps-right"], ["forearm-left", "forearm-right"]),
    "triceps": (["肱三头肌"], ["三角肌前束"], ["triceps-long-left", "triceps-long-right", "triceps-lateral-left", "triceps-lateral-right"], ["shoulder-front-left", "shoulder-front-right"]),
    "forearms": (["前臂肌群"], ["斜方肌上束", "肱二头肌"], ["forearm-left", "forearm-right"], ["traps-upper-left", "traps-upper-right", "biceps-left", "biceps-right"]),
    "abs": (["腹直肌"], ["腹斜肌", "核心肌群"], ["abs-upper-left", "abs-upper-right", "abs-lower-left", "abs-lower-right"], ["obliques-left", "obliques-right"]),
    "obliques": (["腹斜肌"], ["腹直肌", "核心肌群"], ["obliques-left", "obliques-right"], ["abs-upper-left", "abs-upper-right", "abs-lower-left", "abs-lower-right"]),
    "cardio": (["心肺耐力", "下肢肌群"], ["臀大肌", "小腿三头肌"], ["quads-left", "quads-right", "calves-gastroc-medial-left", "calves-gastroc-medial-right"], ["gluteus-maximus-left", "gluteus-maximus-right"]),
}

PART_DEFAULT_TIPS = {
    "胸": (["肩胛骨向后下沉贴稳靠背，全程保持挺胸发力，避免耸肩借力。", "离心下放缓慢控制 2 秒，感受胸大肌充分拉长，向心推/夹至顶峰停顿 0.5 秒。"], ["❌ 含胸圆肩导致肩前束过度代偿", "❌ 底部借助惯性猛弹，易伤肩关节"]),
    "背": (["动作启动前先做「沉肩收肩胛」，用手肘往后下方拉动，而不是单纯用小臂弯举硬拽。", "拉至顶峰挤压背部 0.5 秒，还原阶段缓慢控制放长背阔肌。"], ["❌ 耸肩缩颈导致上斜方过度发力", "❌ 身体大幅前后摇晃借力，下背酸痛"]),
    "肩": (["沉肩收核心，避免斜方肌耸起抢发力；侧平举/后束控制重量宁轻勿甩。", "向心发力流畅，离心慢放 2 秒保持三角肌持续张力。"], ["❌ 耸肩借力或大幅甩腰摆动", "❌ 推举时过度挺腰导致腰椎受压"]),
    "腿": (["双脚踩稳发力，膝盖与脚尖方向保持一致，全程核心收紧不弓腰。", "下蹲/离心阶段控制节奏，起身呼气发力，顶端膝盖不完全反弓锁死。"], ["❌ 膝盖内扣或脚跟离地重心前倾", "❌ 下背部反弓（眨眼）承受剪切力"]),
    "臀部": (["顶峰收紧臀部时保持下巴微收、肋骨下沉，避免用塌腰顶胯代替伸髋。", "在顶点停顿挤压 1 秒，充分激活臀大肌与臀中肌。"], ["❌ 顶起过高导致腰椎超伸代偿", "❌ 动作过快没有顶峰收缩感"]),
    "手臂": (["大臂贴稳躯干或稳固在牧师凳/支撑位，避免肩部前摆借力。", "向心挤压二头/三头至顶峰停顿 0.5 秒，离心慢放不完全卸力。"], ["❌ 身体后仰大幅甩动借力", "❌ 手腕后折导致腕关节不适"]),
    "核心": (["发力时呼气卷动脊柱或收紧腹压，保持下背贴稳不塌腰。", "动作慢而稳，感受腹部灼烧感而非髋屈肌酸痛。"], ["❌ 塌腰导致下背腰椎代偿疼痛", "❌ 憋气过猛或靠惯性甩腿"]),
    "有氧": (["保持稳定呼吸节奏与核心直立，将心率控制在目标燃脂区间（约 130–145 bpm）。", "循序渐进增加坡度/阻力或时长，结束后慢走 3 分钟放松心率。"], ["❌ 双手死撑扶手大幅降低燃脂效率", "❌ 步幅过大导致膝踝冲击过大"]),
}

# (name, bodyPart, equipment, musclePreset, metricType, gifFile, matchType, aliases)
P0_NEW_EXERCISES = [
    # === 胸 (10) ===
    ("龙门架高位夹胸（练下胸）", "胸", "绳索", "chest_lower", "weight_reps", "pectorals/cable-standing-up-straight-crossovers.gif", "exact", ["高位夹胸", "龙门架高位夹胸", "高位绳索夹胸", "下胸夹胸"]),
    ("龙门架中位夹胸（练中胸）", "胸", "绳索", "chest_all", "weight_reps", "pectorals/cable-middle-fly.gif", "exact", ["中位夹胸", "龙门架中位夹胸", "平拉夹胸", "绳索中位夹胸"]),
    ("龙门架低位夹胸（练上胸）", "胸", "绳索", "chest_upper", "weight_reps", "pectorals/cable-upper-chest-crossovers.gif", "exact", ["低位夹胸", "龙门架低位夹胸", "低位绳索夹胸", "上胸夹胸"]),
    ("龙门架单臂夹胸", "胸", "绳索", "chest_all", "weight_reps", "pectorals/cable-one-arm-decline-chest-fly.gif", "exact", ["单臂绳索夹胸", "单边夹胸", "单手龙门架夹胸"]),
    ("龙门架坐姿推胸", "胸", "绳索", "chest_all", "weight_reps", "pectorals/cable-seated-chest-press.gif", "exact", ["坐姿绳索推胸", "绳索推胸"]),
    ("固定器械下斜推胸", "胸", "器械", "chest_lower", "weight_reps", "pectorals/lever-decline-chest-press.gif", "shared", ["下斜推胸机", "坐姿下斜推胸", "器械下斜推胸"]),
    ("固定器械内胸推举（收拢式）", "胸", "器械", "chest_all", "weight_reps", "pectorals/machine-inner-chest-press.gif", "exact", ["聚拢推胸机", "收拢式推胸", "坐姿推胸机"]),
    ("哑铃仰卧屈臂上拉（平凳练胸）", "胸", "哑铃", "chest_all", "weight_reps", "pectorals/dumbbell-straight-arm-pullover.gif", "exact", ["哑铃仰卧上拉", "仰卧直臂上拉", "平凳哑铃上拉"]),
    ("下斜哑铃飞鸟", "胸", "哑铃", "chest_lower", "weight_reps", "pectorals/dumbbell-decline-fly.gif", "exact", ["下斜飞鸟", "下胸飞鸟"]),
    ("杠铃片夹胸推举（Svend Press）", "胸", "杠铃", "chest_all", "weight_reps", "pectorals/weighted-svend-press.gif", "exact", ["斯文推举", "站姿杠铃片夹胸", "Svend Press"]),

    # === 背 (17) ===
    ("杠铃耸肩", "背", "杠铃", "traps", "weight_reps", "traps/barbell-shrug.gif", "exact", ["站姿杠铃耸肩", "斜方肌耸肩"]),
    ("哑铃耸肩", "背", "哑铃", "traps", "weight_reps", "traps/dumbbell-shrug.gif", "exact", ["站姿哑铃耸肩", "哑铃斜方耸肩"]),
    ("史密斯机耸肩", "背", "史密斯机", "traps", "weight_reps", "traps/smith-shrug.gif", "exact", ["史密斯耸肩"]),
    ("固定器械耸肩", "背", "器械", "traps", "weight_reps", "traps/lever-shrug.gif", "exact", ["器械耸肩", "耸肩机"]),
    ("史密斯机正手杠铃划船", "背", "史密斯机", "upper_back", "weight_reps", "upper-back/smith-bent-over-row.gif", "exact", ["史密斯俯身划船", "史密斯正握划船", "史密斯划船"]),
    ("单臂哑铃俯身划船", "背", "哑铃", "lats", "weight_reps", "upper-back/dumbbell-one-arm-bent-over-row.gif", "exact", ["单臂哑铃划船", "单手哑铃划船", "跪凳划船"]),
    ("MAG 宽握对握高位下拉", "背", "绳索", "lats", "weight_reps", "lats/cable-pulldown-pro-lat-bar.gif", "exact", ["MAG高位下拉", "MAG宽握下拉", "宽把高位下拉", "MAG"]),
    ("MAG 中窄距对握高位下拉", "背", "绳索", "lats", "weight_reps", "lats/twin-handle-parallel-grip-lat-pulldown.gif", "exact", ["MAG中握下拉", "MAG窄握下拉", "双D把高位下拉", "平行握下拉"]),
    ("龙门架麻绳直臂下压", "背", "绳索", "lats", "weight_reps", "lats/cable-straight-arm-pulldown-with-rope.gif", "exact", ["麻绳直臂下压", "绳索直臂下压", "直臂下拉"]),
    ("胸托T杠划船（固定器械）", "背", "器械", "upper_back", "weight_reps", "upper-back/lever-reverse-t-bar-row.gif", "exact", ["胸托T杠", "T杠划船", "斜板胸托划船", "胸托划船机"]),
    ("固定器械窄距坐姿划船", "背", "器械", "lats", "weight_reps", "upper-back/lever-narrow-grip-seated-row.gif", "exact", ["坐姿窄距器械划船", "对握器械划船", "坐姿划船机"]),
    ("固定器械单臂高位划船", "背", "器械", "lats", "weight_reps", "upper-back/lever-one-arm-lateral-high-row.gif", "exact", ["高位划船机", "单臂高位划船", "悍马高位划船"]),
    ("龙门架麻绳坐姿划船", "背", "绳索", "upper_back", "weight_reps", "upper-back/cable-rope-seated-row.gif", "exact", ["麻绳坐姿划船", "绳索划船"]),
    ("固定器械反握高位下拉", "背", "器械", "lats", "weight_reps", "lats/reverse-grip-machine-lat-pulldown.gif", "exact", ["器械反握下拉", "反手下拉机"]),
    ("固定器械坐姿背伸展机", "背", "器械", "lower_back", "weight_reps", "spine/lever-back-extension.gif", "exact", ["坐姿背伸展机", "下背训练机", "腰背挺身机"]),
    ("龙门架跪姿单臂高位下拉", "背", "绳索", "lats", "weight_reps", "upper-back/cable-one-arm-straight-back-high-row-kneeling.gif", "exact", ["跪姿单臂下拉", "单臂高位下拉", "单边背阔下拉"]),
    ("山羊挺身（负重）", "背", "自重", "lower_back", "weight_reps", "spine/hyperextension.gif", "shared", ["负重山羊挺身", "抱片山羊挺身", "负重罗马椅挺身"]),

    # === 肩 (12) ===
    ("龙门架站姿绳索面拉", "肩", "绳索", "delt_rear", "weight_reps", "delts/cable-standing-rear-delt-row-with-rope.gif", "exact", ["绳索面拉", "龙门架面拉", "站姿面拉", "脸拉", "Face Pull"]),
    ("龙门架跪姿绳索面拉", "肩", "绳索", "delt_rear", "weight_reps", "delts/cable-kneeling-rear-delt-row-with-rope-male.gif", "exact", ["跪姿面拉", "跪姿脸拉"]),
    ("固定器械坐姿推肩机", "肩", "器械", "delt_front_side", "weight_reps", "delts/lever-shoulder-press.gif", "exact", ["坐姿推肩机", "推肩机", "固定推肩机", "器械推肩"]),
    ("固定器械单臂推肩", "肩", "器械", "delt_front_side", "weight_reps", "delts/lever-one-arm-shoulder-press.gif", "exact", ["单臂推肩机", "单边器械推肩"]),
    ("龙门架高位交叉后束飞鸟", "肩", "绳索", "delt_rear", "weight_reps", "delts/cable-standing-cross-over-high-reverse-fly.gif", "exact", ["龙门架后束飞鸟", "绳索交叉后束", "高位绳索反飞鸟"]),
    ("龙门架站姿绳索肩外旋（热身）", "肩", "绳索", "delt_rear", "weight_reps", "delts/cable-standing-shoulder-external-rotation.gif", "exact", ["绳索肩外旋", "肩袖热身", "外旋热身"]),
    ("龙门架坐姿绳索肩内旋（热身）", "肩", "绳索", "delt_front_side", "weight_reps", "delts/cable-seated-shoulder-internal-rotation.gif", "exact", ["绳索肩内旋", "肩袖内旋热身"]),
    ("史密斯机坐姿推肩", "肩", "史密斯机", "delt_front_side", "weight_reps", "delts/smith-seated-shoulder-press.gif", "exact", ["史密斯推肩", "史密斯坐姿推举"]),
    ("史密斯机颈后推举", "肩", "史密斯机", "delt_front_side", "weight_reps", "delts/smith-behind-neck-press.gif", "exact", ["史密斯颈后推肩"]),
    ("反向蝴蝶机对握后束飞鸟", "肩", "器械", "delt_rear", "weight_reps", "delts/lever-seated-reverse-fly-parallel-grip.gif", "exact", ["反向蝴蝶机", "对握反向飞鸟", "蝴蝶机后束"]),
    ("哑铃单臂扶架倾斜侧平举", "肩", "哑铃", "delt_side", "weight_reps", "delts/dumbbell-one-arm-lateral-raise-with-support.gif", "exact", ["扶架侧平举", "倾斜单臂侧平举", "手扶单臂侧平举"]),
    ("哑铃坐姿对握（锤式）推肩", "肩", "哑铃", "delt_front_side", "weight_reps", "delts/dumbbell-seated-shoulder-press-parallel-grip.gif", "exact", ["对握哑铃推肩", "锤式推肩", "掌心相对推肩"]),

    # === 腿 (21) ===
    ("固定器械坐姿提踵机", "腿", "器械", "calves", "weight_reps", "calves/lever-seated-calf-raise.gif", "exact", ["坐姿提踵", "坐姿提踵机", "比目鱼肌提踵"]),
    ("固定器械站姿提踵机", "腿", "器械", "calves", "weight_reps", "calves/lever-standing-calf-raise.gif", "exact", ["站姿提踵", "站姿提踵机", "小腿提踵机"]),
    ("45度倒蹬机提踵", "腿", "器械", "calves", "weight_reps", "calves/sled-45-calf-press.gif", "exact", ["倒蹬机提踵", "腿举机提踵"]),
    ("水平腿举机提踵", "腿", "器械", "calves", "weight_reps", "calves/sled-calf-press-on-leg-press.gif", "exact", ["坐姿腿举提踵", "蹬腿机提踵"]),
    ("哑铃站姿提踵", "腿", "哑铃", "calves", "weight_reps", "calves/dumbbell-standing-calf-raise.gif", "exact", ["哑铃提踵"]),
    ("哑铃单腿站姿提踵", "腿", "哑铃", "calves", "weight_reps", "calves/dumbbell-single-leg-calf-raise.gif", "exact", ["单腿提踵", "单脚哑铃提踵"]),
    ("史密斯机站姿提踵", "腿", "史密斯机", "calves", "weight_reps", "calves/smith-standing-leg-calf-raise.gif", "exact", ["史密斯提踵"]),
    ("自重站姿/台阶提踵", "腿", "自重", "calves", "reps", "calves/bodyweight-standing-calf-raise.gif", "exact", ["自重提踵", "台阶提踵"]),
    ("45度倒蹬机腿举（标准）", "腿", "器械", "quads", "weight_reps", "glutes/sled-45-leg-press.gif", "shared", ["45度倒蹬", "45度腿举", "倒蹬机", "斜板倒蹬"]),
    ("45度倒蹬机单腿腿举", "腿", "器械", "quads", "weight_reps", "glutes/sled-45-degrees-one-leg-press.gif", "exact", ["单腿倒蹬", "单腿45度腿举"]),
    ("固定器械俯卧单腿腿弯举", "腿", "器械", "hamstrings", "weight_reps", "hamstrings/lever-lying-two-one-leg-curl.gif", "exact", ["单腿俯卧腿弯举", "趴姿单腿勾腿"]),
    ("固定器械站/跪姿单腿弯举机", "腿", "器械", "hamstrings", "weight_reps", "hamstrings/lever-kneeling-leg-curl.gif", "exact", ["站姿腿弯举", "跪姿单腿弯举", "单腿勾腿机"]),
    ("杠铃早安式体前屈（Good Morning）", "腿", "杠铃", "hamstrings", "weight_reps", "hamstrings/barbell-good-morning.gif", "exact", ["早安式", "杠铃早安", "Good Morning"]),
    ("西斯深蹲（Sissy Squat）", "腿", "自重", "quads", "reps", "quads/sissy-squat.gif", "exact", ["西斯深蹲", "Sissy Squat"]),
    ("负重西斯深蹲", "腿", "自重", "quads", "weight_reps", "quads/weighted-sissy-squat.gif", "exact", ["抱片西斯深蹲"]),
    ("臀腿挺身（GHR / 罗马椅腘绳肌弯举）", "腿", "器械", "hamstrings", "reps", "hamstrings/glute-ham-raise.gif", "exact", ["GHR", "北欧腿弯举", "臀腿挺身"]),
    ("史密斯机哈克深蹲", "腿", "史密斯机", "quads", "weight_reps", "glutes/smith-hack-squat.gif", "exact", ["史密斯哈克蹲", "史密斯前置深蹲"]),
    ("龙门架绳索髋内收（大腿内侧）", "腿", "绳索", "adductors", "weight_reps", "adductors/cable-hip-adduction.gif", "exact", ["绳索髋内收", "龙门架内收"]),
    ("哑铃箭步走", "腿", "哑铃", "quads", "weight_reps", "glutes/dumbbell-lunge.gif", "shared", ["哑铃行进箭步蹲", "箭步走"]),
    ("史密斯机罗马尼亚硬拉（RDL）", "腿", "史密斯机", "hamstrings", "weight_reps", "glutes/smith-deadlift.gif", "shared", ["史密斯RDL", "史密斯直腿硬拉"]),
    ("V型深蹲机（V-Squat）", "腿", "器械", "quads", "weight_reps", "glutes/sled-hack-squat.gif", "shared", ["V-Squat", "V型深蹲", "摆式V深蹲"]),

    # === 臀部 (14) ===
    ("杠铃臀推（Hip Thrust）", "臀部", "杠铃", "glutes", "weight_reps", "glutes/barbell-glute-bridge-two-legs-on-bench-male.gif", "exact", ["臀推", "杠铃臀推", "靠凳臀推", "Hip Thrust"]),
    ("自重靠凳臀推", "臀部", "自重", "glutes", "reps", "glutes/glute-bridge-two-legs-on-bench-male.gif", "exact", ["自重臀推", "徒手臀推"]),
    ("固定器械臀推机 / 坐姿伸髋机", "臀部", "器械", "glutes", "weight_reps", "glutes/lever-hip-extension-v-2.gif", "exact", ["臀推机", "固定臀推机", "伸髋机", "器械臀推"]),
    ("自重单腿臀桥", "臀部", "自重", "glutes", "reps", "glutes/single-leg-bridge-with-outstretched-leg.gif", "exact", ["单腿臀桥", "单脚臀桥"]),
    ("侧卧直腿髋外展（臀中肌）", "臀部", "自重", "glute_med", "reps", "abductors/straight-leg-outer-hip-abductor.gif", "exact", ["侧卧抬腿", "侧卧髋外展"]),
    ("史密斯机臀推", "臀部", "史密斯机", "glutes", "weight_reps", "glutes/barbell-glute-bridge-two-legs-on-bench-male.gif", "shared", ["史密斯臀推"]),
    ("杠铃单腿臀推", "臀部", "杠铃", "glutes", "weight_reps", "glutes/barbell-glute-bridge-two-legs-on-bench-male.gif", "shared", ["单腿杠铃臀推"]),
    ("哑铃臀推 / 哑铃臀桥", "臀部", "哑铃", "glutes", "weight_reps", "glutes/barbell-glute-bridge.gif", "shared", ["哑铃臀推", "哑铃臀桥"]),
    ("龙门架绳索侧踢（站姿髋外展）", "臀部", "绳索", "glute_med", "weight_reps", "abductors/side-hip-abduction.gif", "shared", ["龙门架侧踢", "绳索髋外展", "站姿绳索外展"]),
    ("龙门架跪姿绳索后蹬", "臀部", "绳索", "glutes", "weight_reps", "glutes/cable-standing-hip-extension.gif", "shared", ["跪姿绳索后蹬", "绳索驴踢"]),
    ("跪姿驴踢（Donkey Kick）", "臀部", "自重", "glutes", "reps", "glutes/band-bent-over-hip-extension.gif", "shared", ["驴踢", "跪姿后抬腿", "Donkey Kick"]),
    ("跪姿侧抬腿（消防栓式）", "臀部", "自重", "glute_med", "reps", "abductors/side-hip-abduction.gif", "shared", ["消防栓", "消防栓式", "跪姿髋外展"]),
    ("侧卧蚌式开合（臀中肌激活）", "臀部", "自重", "glute_med", "reps", "abductors/side-bridge-hip-abduction.gif", "shared", ["蚌式", "蚌式开合", "贝壳式"]),
    ("哑铃保加利亚分腿蹲（练臀前倾版）", "臀部", "哑铃", "glutes", "weight_reps", "quads/dumbbell-single-leg-split-squat.gif", "shared", ["练臀保加利亚蹲", "前倾保加利亚分腿蹲"]),

    # === 手臂 (16) ===
    ("EZ曲杆牧师凳弯举", "手臂", "杠铃", "biceps", "weight_reps", "biceps/ez-barbell-close-grip-preacher-curl.gif", "exact", ["曲杆牧师凳弯举", "W杆牧师凳", "曲杆斜托弯举"]),
    ("EZ曲杆蜘蛛弯举", "手臂", "杠铃", "biceps", "weight_reps", "biceps/ez-barbell-spider-curl.gif", "exact", ["蜘蛛弯举", "曲杆蜘蛛弯举"]),
    ("固定器械坐姿二头弯举机", "手臂", "器械", "biceps", "weight_reps", "biceps/lever-bicep-curl.gif", "exact", ["二头弯举机", "固定弯举机", "坐姿弯举机"]),
    ("固定器械对握牧师凳弯举", "手臂", "器械", "biceps", "weight_reps", "biceps/lever-hammer-grip-preacher-curl.gif", "exact", ["对握弯举机", "器械锤式牧师凳"]),
    ("龙门架V杆三头下压", "手臂", "绳索", "triceps", "weight_reps", "triceps/cable-triceps-pushdown-v-bar.gif", "exact", ["V杆下压", "V把三头下压", "龙门架V把下压"]),
    ("龙门架反握三头下压", "手臂", "绳索", "triceps", "weight_reps", "triceps/cable-reverse-grip-pushdown.gif", "exact", ["反握下压", "反手三头下压"]),
    ("龙门架绳索俯身三头臂屈伸", "手臂", "绳索", "triceps", "weight_reps", "triceps/cable-kickback.gif", "exact", ["绳索后踢", "龙门架三头后展"]),
    ("龙门架高位过头麻绳三头臂屈伸", "手臂", "绳索", "triceps", "weight_reps", "triceps/cable-rope-high-pulley-overhead-tricep-extension.gif", "exact", ["麻绳过头臂屈伸", "高位过头臂屈伸", "绳索颈后臂屈伸"]),
    ("龙门架单臂过头三头臂屈伸", "手臂", "绳索", "triceps", "weight_reps", "triceps/cable-standing-one-arm-triceps-extension.gif", "exact", ["单臂过头臂屈伸", "单手绳索臂屈伸"]),
    ("EZ曲杆仰卧臂屈伸（碎颅者）", "手臂", "杠铃", "triceps", "weight_reps", "triceps/ez-bar-lying-close-grip-triceps-extension-behind-head.gif", "exact", ["曲杆碎颅者", "碎颅者", "仰卧曲杆臂屈伸", "W杆臂屈伸"]),
    ("EZ曲杆坐姿颈后过头臂屈伸", "手臂", "杠铃", "triceps", "weight_reps", "triceps/ez-barbell-seated-triceps-extension.gif", "exact", ["曲杆颈后臂屈伸", "颈后臂屈伸"]),
    ("单臂哑铃颈后过头臂屈伸", "手臂", "哑铃", "triceps", "weight_reps", "triceps/dumbbell-standing-one-arm-extension.gif", "exact", ["单手哑铃颈后臂屈伸", "单臂哑铃过头臂屈伸"]),
    ("单臂哑铃俯身三头臂屈伸", "手臂", "哑铃", "triceps", "weight_reps", "triceps/dumbbell-one-arm-kickback.gif", "exact", ["哑铃俯身臂屈伸", "哑铃三头后展"]),
    ("哑铃坐姿正握腕弯举", "手臂", "哑铃", "forearms", "weight_reps", "forearms/dumbbell-over-bench-wrist-curl.gif", "exact", ["腕弯举", "前臂腕弯举", "哑铃手腕弯举"]),
    ("哑铃农夫行走（前臂握力）", "手臂", "哑铃", "forearms", "weight_reps", "quads/farmers-walk.gif", "exact", ["农夫行走", "农夫走", "握力行走"]),
    ("龙门架背身拉长弯举（拜占庭弯举）", "手臂", "绳索", "biceps", "weight_reps", "biceps/cable-one-arm-curl.gif", "shared", ["拜占庭弯举", "背身绳索弯举", "贝叶斯弯举"]),

    # === 核心 (14) ===
    ("跪姿健腹轮（腹肌轮）", "核心", "其他", "abs", "reps", "abs/wheel-rollerout.gif", "exact", ["腹肌轮", "健腹轮", "跪姿腹肌轮"]),
    ("站姿健腹轮（高阶腹肌轮）", "核心", "其他", "abs", "reps", "abs/standing-wheel-rollerout.gif", "exact", ["站姿腹肌轮", "站姿滚轮"]),
    ("平板支撑（标准支撑）", "核心", "自重", "abs", "time", "abs/power-point-plank.gif", "exact", ["平板支撑", "Plank", "标准平板"]),
    ("侧平板支撑（标准侧桥）", "核心", "自重", "obliques", "time", "abs/side-bridge-v-2.gif", "exact", ["侧平板", "侧桥", "侧支撑"]),
    ("龙门架绳索伐木（Woodchopper）", "核心", "绳索", "obliques", "weight_reps", "abs/cable-twist-up-down.gif", "exact", ["绳索伐木", "龙门架伐木", "砍柴动作", "Woodchopper"]),
    ("罗马椅/双杠垂悬举腿", "核心", "自重", "abs", "reps", "abs/vertical-leg-raise-on-parallel-bars.gif", "exact", ["双杠举腿", "罗马椅举腿", "支撑举腿"]),
    ("固定器械坐姿卷腹机（垫胸版）", "核心", "器械", "abs", "weight_reps", "abs/lever-seated-crunch-chest-pad.gif", "exact", ["卷腹机", "固定器械卷腹", "器械坐姿卷腹"]),
    ("负重下斜凳卷腹 / 仰卧起坐", "核心", "自重", "abs", "weight_reps", "abs/weighted-decline-sit-up.gif", "exact", ["负重下斜卷腹", "健腹凳负重卷腹"]),
    ("自重 V 字两头起", "核心", "自重", "abs", "reps", "abs/v-sit-on-floor.gif", "exact", ["两头起", "V字卷腹", "V字两头起"]),
    ("地雷管核心转体（Landmine 180）", "核心", "杠铃", "obliques", "weight_reps", "abs/landmine-180.gif", "exact", ["地雷管转体", "Landmine 180", "杠铃核心旋转"]),
    ("悬垂屈膝举腿（自重/吊带）", "核心", "自重", "abs", "reps", "abs/arm-slingers-hanging-bent-knee-legs.gif", "exact", ["悬垂屈膝", "屈膝悬垂举腿"]),
    ("鸟狗式核心稳定（Bird Dog）", "核心", "自重", "abs", "reps", "abs/dead-bug.gif", "shared", ["鸟狗式", "Bird Dog"]),
    ("龙旗（Dragon Flag）", "核心", "自重", "abs", "reps", "abs/lying-leg-hip-raise.gif", "shared", ["龙旗", "李小龙旗", "Dragon Flag"]),
    ("固定器械腹斜肌坐姿转体机", "核心", "器械", "obliques", "weight_reps", "abs/lever-kneeling-twist.gif", "shared", ["转体机", "扭腰机", "腹斜肌旋转机"]),

    # === 有氧 (7) ===
    ("跑步机 HIIT 间歇冲刺跑", "有氧", "有氧器械", "cardio", "time", "cardio/run-equipment.gif", "shared", ["间歇跑", "HIIT跑步机", "冲刺跑"]),
    ("跑步机快走（低冲击燃脂）", "有氧", "有氧器械", "cardio", "time", "cardio/walking-on-incline-treadmill.gif", "shared", ["快走", "跑步机快走", "散步有氧"]),
    ("卧式健身车（Recumbent Bike）", "有氧", "有氧器械", "cardio", "time", "cardio/stationary-bike-walk.gif", "shared", ["卧式单车", "靠背单车", "卧式自行车"]),
    ("原地高抬腿跑", "有氧", "自重", "cardio", "time", "cardio/high-knee-against-wall.gif", "shared", ["高抬腿", "高抬腿跑"]),
    ("推雪橇（Sled Push）", "有氧", "其他", "cardio", "weight_reps", "cardio/push-to-run.gif", "exact", ["推雪橇", "雪橇冲刺", "Sled Push"]),
    ("拉雪橇（Sled Pull）", "有氧", "其他", "cardio", "weight_reps", "upper-back/cable-seated-row.gif", "shared", ["拉雪橇", "倒拉雪橇", "Sled Pull"]),
    ("跳箱（Box Jump）", "有氧", "其他", "cardio", "reps", "calves/box-jump-down-with-one-leg-stabilization.gif", "exact", ["跳箱", "增强式跳箱", "Box Jump"]),
]

assert len(P0_NEW_EXERCISES) == 111, f"Expected 111 new exercises, got {len(P0_NEW_EXERCISES)}"

# ==============================================================================
# 4. 收集所有需要的 GIF 文件并并发下载缺失项
# ==============================================================================
needed_gifs = set()
for gf, _ in ANIM_FIXES.values():
    needed_gifs.add(gf)
for row in P0_NEW_EXERCISES:
    needed_gifs.add(row[5])

need_dl = []
for gf in sorted(needed_gifs):
    key = slug_key(gf)
    dst_anim = os.path.join(ANIMS_DIR, f"{key}.webp")
    dst_thumb = os.path.join(THUMBS_DIR, f"{key}.webp")
    if os.path.exists(dst_anim) and os.path.getsize(dst_anim) > 1000 and os.path.exists(dst_thumb) and os.path.getsize(dst_thumb) > 500:
        continue
    if not os.path.exists(os.path.join(JAHEL_REPO, gf)):
        need_dl.append(gf)

print(f"Needed unique GIFs for v0.4.0 fixes+P0: {len(needed_gifs)}, need to download: {len(need_dl)}", flush=True)

if need_dl:
    RAW = "https://raw.githubusercontent.com/JahelCuadrado/ExerciseGymGifsDB/main"
    done_cnt = 0
    fail_list = []

    def dl(gf):
        dst = os.path.join(JAHEL_REPO, gf)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        for _ in range(3):
            r = subprocess.run(
                ["curl.exe", "-sSL", "--connect-timeout", "10", "--max-time", "30", "-o", dst, f"{RAW}/{gf}"],
                capture_output=True,
            )
            if r.returncode == 0 and os.path.exists(dst) and os.path.getsize(dst) > 1000:
                return gf, True
        return gf, False

    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        for gf, ok in pool.map(dl, need_dl):
            if ok:
                done_cnt += 1
            else:
                fail_list.append(gf)
            if (done_cnt + len(fail_list)) % 20 == 0 or (done_cnt + len(fail_list)) == len(need_dl):
                print(f"  Download progress: {done_cnt}/{len(need_dl)} ok, {len(fail_list)} failed", flush=True)
    if fail_list:
        raise RuntimeError(f"Failed to download GIFs: {fail_list}")

# ==============================================================================
# 5. 多线程转码动态 WebP + 180px 缩略图
# ==============================================================================
def convert_one(gf):
    key = slug_key(gf)
    dst_anim = os.path.join(ANIMS_DIR, f"{key}.webp")
    dst_thumb = os.path.join(THUMBS_DIR, f"{key}.webp")
    if os.path.exists(dst_anim) and os.path.getsize(dst_anim) > 1000 and os.path.exists(dst_thumb) and os.path.getsize(dst_thumb) > 500:
        return gf, key, True
    src = os.path.join(JAHEL_REPO, gf)
    if not os.path.exists(src):
        return gf, "", False
    try:
        im = Image.open(src)
        frames = []
        durations = []
        for fr in ImageSequence.Iterator(im):
            frames.append(fr.convert("RGBA"))
            dur = fr.info.get("duration", 120)
            durations.append(dur if dur and dur > 10 else 120)
        if not frames:
            return gf, "", False
        frames[0].save(
            dst_anim, format="WEBP", save_all=True,
            append_images=frames[1:], duration=durations,
            loop=0, quality=72, method=4,
        )
        frames[0].convert("RGB").resize((180, 180), Image.Resampling.LANCZOS).save(
            dst_thumb, format="WEBP", quality=80,
        )
        return gf, key, True
    except Exception as e:
        print(f"ERR convert {gf}: {e}", flush=True)
        return gf, "", False


conv_ok = {}
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
    for gf, key, ok in pool.map(convert_one, sorted(needed_gifs)):
        assert ok and key, f"Convert failed: {gf}"
        conv_ok[gf] = key

print(f"Converted/verified {len(conv_ok)} WebP pairs.", flush=True)

# 应用动图修复 & 别名补全到老动作
for eid, (gf, mtype) in ANIM_FIXES.items():
    if eid in by_id:
        key = conv_ok[gf]
        by_id[eid]["media"] = {
            "thumb": f"/static/thumbs/{key}.webp",
            "anim": f"/static/anims/{key}.webp",
            "matchType": mtype,
        }

for e in base_list:
    aliases = list(EXISTING_ALIASES.get(e["id"], []))
    e["aliases"] = aliases

# ==============================================================================
# 6. 追加 111 个 P0 新动作（ex_892 ~ ex_1002）
# ==============================================================================
final_exercises = list(base_list)
seq = 892
for name, body_part, eq, preset_key, metric_type, gf, mtype, aliases in P0_NEW_EXERCISES:
    key = conv_ok[gf]
    p_zh, s_zh, p_ids, s_ids = MUSCLE_PRESETS[preset_key]
    jx = jahel_by_file.get(gf, {})
    en_name = jx.get("name", "")
    # 尝试从 gym-exercise-guide 提取中文要领与错误
    g = geng_by_en.get(norm_en(en_name)) if en_name else None
    def_tips, def_mistakes = PART_DEFAULT_TIPS[body_part]
    tips = [t for t in (g.get("cues_zh") or []) if t] if g else []
    mistakes = [f"❌ {m}" if not m.startswith("❌") else m for m in (g.get("mistakes_zh") or []) if m] if g else []
    if not tips:
        tips = list(def_tips)
    if not mistakes:
        mistakes = list(def_mistakes)

    eid = f"ex_{seq:04d}" if seq >= 1000 else f"ex_{seq:03d}"
    final_exercises.append({
        "id": eid,
        "seq": seq,
        "name": name,
        "nameEn": en_name,
        "aliases": aliases,
        "pinyin": "",
        "bodyPart": body_part,
        "equipment": eq,
        "primaryMuscles": p_zh,
        "secondaryMuscles": s_zh,
        "bodyMuscleIds": {"primary": p_ids, "secondary": s_ids},
        "tips": tips,
        "mistakes": mistakes,
        "metricType": metric_type,
        "media": {
            "thumb": f"/static/thumbs/{key}.webp",
            "anim": f"/static/anims/{key}.webp",
            "matchType": mtype,
        },
    })
    seq += 1

# 0 缺失媒体校验
missing_media = []
unique_anims = set()
for e in final_exercises:
    anim_rel = e["media"]["anim"].lstrip("/")
    thumb_rel = e["media"]["thumb"].lstrip("/")
    unique_anims.add(anim_rel)
    if not os.path.exists(os.path.join(ROOT, "app", anim_rel)):
        missing_media.append((e["id"], anim_rel))
    if not os.path.exists(os.path.join(ROOT, "app", thumb_rel)):
        missing_media.append((e["id"], thumb_rel))
assert not missing_media, f"Missing media files: {missing_media[:10]}"

with open(DATA_JSON, "w", encoding="utf-8") as f:
    json.dump({
        "version": "2026.12.v4",
        "count": len(final_exercises),
        "uniqueAnims": len(unique_anims),
        "bodyParts": ["胸", "背", "腿", "肩", "手臂", "核心", "臀部", "有氧"],
        "exercises": final_exercises,
    }, f, ensure_ascii=False, separators=(",", ":"))

print(f"SAVED {DATA_JSON} ({os.path.getsize(DATA_JSON)/1024:.1f} KB)")
print(f"FINAL TOTAL: {len(final_exercises)} (uniqueAnims={len(unique_anims)})")
print("PARTS:", dict(Counter(e["bodyPart"] for e in final_exercises)))
print("EQS:", dict(Counter(e["equipment"] for e in final_exercises)))
