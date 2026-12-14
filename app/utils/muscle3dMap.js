// MoveFit 3D 全身肌肉热力图映射引擎（对应开源 heatsy-body-model / Z-Anatomy 119 解剖分区）
// 将 MoveFit 的 bodyMuscleIds（89/54 肌群 ID）与 3D 模型 _PART_ID 精确联动，同时支撑 AI 肌群短板分析

export const MUSCLE_3D_ZONES = [
    {
        key: 'chest_upper',
        name: '上胸（锁骨部）',
        bodyPart: '胸',
        weekTarget: 6,
        mfIds: ['chest-upper-left', 'chest-upper-right'],
        partIndices: [16],
    },
    {
        key: 'chest_lower',
        name: '中下胸（胸大肌主体）',
        bodyPart: '胸',
        weekTarget: 10,
        mfIds: ['chest-lower-left', 'chest-lower-right'],
        partIndices: [17, 18, 19],
    },
    {
        key: 'serratus',
        name: '前锯肌',
        bodyPart: '核心',
        weekTarget: 4,
        mfIds: ['serratus-anterior-left', 'serratus-anterior-right'],
        partIndices: [21],
    },
    {
        key: 'delt_front',
        name: '三角肌前束',
        bodyPart: '肩',
        weekTarget: 8,
        mfIds: ['shoulder-front-left', 'shoulder-front-right'],
        partIndices: [9],
    },
    {
        key: 'delt_side',
        name: '三角肌中束',
        bodyPart: '肩',
        weekTarget: 10,
        mfIds: ['shoulder-side-left', 'shoulder-side-right'],
        partIndices: [10],
    },
    {
        key: 'delt_rear',
        name: '三角肌后束 & 肩袖',
        bodyPart: '肩',
        weekTarget: 8,
        mfIds: ['deltoid-rear-left', 'deltoid-rear-right'],
        partIndices: [11, 12, 13, 14, 15],
    },
    {
        key: 'traps_upper',
        name: '斜方肌上束',
        bodyPart: '背',
        weekTarget: 6,
        mfIds: ['traps-upper-left', 'traps-upper-right'],
        partIndices: [25],
    },
    {
        key: 'traps_mid',
        name: '上背（中下斜方 / 菱形肌）',
        bodyPart: '背',
        weekTarget: 10,
        mfIds: ['traps-mid-left', 'traps-mid-right'],
        partIndices: [26, 27, 30, 31],
    },
    {
        key: 'lats',
        name: '背阔肌 & 大圆肌',
        bodyPart: '背',
        weekTarget: 12,
        mfIds: ['lats-upper-left', 'lats-upper-right', 'lats-mid-left', 'lats-mid-right', 'lats-lower-left', 'lats-lower-right'],
        partIndices: [28, 29],
    },
    {
        key: 'erectors',
        name: '下背 / 竖脊肌',
        bodyPart: '背',
        weekTarget: 6,
        mfIds: ['lower-back-erectors-left', 'lower-back-erectors-right'],
        partIndices: [35, 36, 37, 38, 40],
    },
    {
        key: 'abs',
        name: '腹直肌（腹肌）',
        bodyPart: '核心',
        weekTarget: 8,
        mfIds: ['abs-upper-left', 'abs-upper-right', 'abs-lower-left', 'abs-lower-right'],
        partIndices: [41],
    },
    {
        key: 'obliques',
        name: '腹斜肌（人鱼线）',
        bodyPart: '核心',
        weekTarget: 6,
        mfIds: ['obliques-left', 'obliques-right'],
        partIndices: [42, 43, 44],
    },
    {
        key: 'biceps',
        name: '肱二头肌 & 肱肌',
        bodyPart: '手臂',
        weekTarget: 10,
        mfIds: ['biceps-left', 'biceps-right'],
        partIndices: [85, 86, 87, 88],
    },
    {
        key: 'triceps',
        name: '肱三头肌',
        bodyPart: '手臂',
        weekTarget: 10,
        mfIds: ['triceps-long-left', 'triceps-long-right', 'triceps-lateral-left', 'triceps-lateral-right'],
        partIndices: [89, 90, 91, 92],
    },
    {
        key: 'forearms',
        name: '前臂肌群',
        bodyPart: '手臂',
        weekTarget: 6,
        mfIds: ['forearm-left', 'forearm-right'],
        partIndices: [93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115],
    },
    {
        key: 'glute_max',
        name: '臀大肌',
        bodyPart: '臀部',
        weekTarget: 10,
        mfIds: ['gluteus-maximus-left', 'gluteus-maximus-right'],
        partIndices: [48],
    },
    {
        key: 'glute_med',
        name: '臀中肌（髋外展）',
        bodyPart: '臀部',
        weekTarget: 6,
        mfIds: ['gluteus-medius-left', 'gluteus-medius-right'],
        partIndices: [49, 50, 51],
    },
    {
        key: 'quads',
        name: '股四头肌（大腿前侧）',
        bodyPart: '腿',
        weekTarget: 12,
        mfIds: ['quads-left', 'quads-right'],
        partIndices: [47, 58, 59, 60, 61],
    },
    {
        key: 'adductors',
        name: '大腿内收肌',
        bodyPart: '腿',
        weekTarget: 6,
        mfIds: ['adductors-left', 'adductors-right'],
        partIndices: [62, 63, 64, 65, 66],
    },
    {
        key: 'hamstrings',
        name: '腘绳肌（大腿后侧）',
        bodyPart: '腿',
        weekTarget: 10,
        mfIds: ['hamstrings-medial-left', 'hamstrings-medial-right', 'hamstrings-lateral-left', 'hamstrings-lateral-right'],
        partIndices: [67, 68, 69, 70],
    },
    {
        key: 'calves',
        name: '小腿三头肌（腓肠/比目鱼）',
        bodyPart: '腿',
        weekTarget: 8,
        mfIds: ['calves-gastroc-medial-left', 'calves-gastroc-medial-right', 'calves-gastroc-lateral-left', 'calves-gastroc-lateral-right'],
        partIndices: [71, 72, 73],
    },
]

// 反向索引：Heatsy partIndex -> zone
export const PART_INDEX_TO_ZONE = {}
MUSCLE_3D_ZONES.forEach((z) => {
    z.partIndices.forEach((idx) => {
        PART_INDEX_TO_ZONE[idx] = z
    })
})

/**
 * 将 muscleSets ({ [mfMuscleId]: effectiveSets }) 转为 3D 模型热力数组与分析报告
 * @param {Record<string, number>} muscleSets
 * @param {'week'|'month'} period
 */
export function build3DMuscleReport(muscleSets = {}, period = 'week') {
    const scale = period === 'month' ? 4 : 1
    const partHeat = new Array(120).fill(0)
    const zones = []

    MUSCLE_3D_ZONES.forEach((z) => {
        // 左右对称 ID 取最大值（避免同一组动作同时带 left+right 时重复加倍）
        let maxSets = 0
        z.mfIds.forEach((id) => {
            const v = Number(muscleSets[id]) || 0
            if (v > maxSets) maxSets = v
        })
        const effectiveSets = Math.round(maxSets * 10) / 10
        const target = z.weekTarget * scale
        // 0 = 完全没练（无色），>0 随训练组数渐进染红直至 1.0 深红
        const heat = effectiveSets <= 0 ? 0 : Math.min(1, Math.max(0.14, effectiveSets / target))
        let levelLabel = '未训练'
        if (heat >= 0.85) levelLabel = '高强拉满'
        else if (heat >= 0.55) levelLabel = '充分刺激'
        else if (heat >= 0.25) levelLabel = '轻中刺激'
        else if (heat > 0) levelLabel = '少量带到'

        z.partIndices.forEach((idx) => {
            if (idx >= 0 && idx < 120 && heat > partHeat[idx]) {
                partHeat[idx] = Math.round(heat * 1000) / 1000
            }
        })

        zones.push({
            key: z.key,
            name: z.name,
            bodyPart: z.bodyPart,
            sets: effectiveSets,
            targetSets: target,
            heat: Math.round(heat * 1000) / 1000,
            pct: Math.min(100, Math.round((effectiveSets / Math.max(1, target)) * 100)),
            levelLabel,
        })
    })

    const trainedZones = zones.filter((z) => z.sets > 0).sort((a, b) => b.heat - a.heat)
    const untrainedZones = zones.filter((z) => z.sets <= 0)
    const weakZones = zones.filter((z) => z.heat > 0 && z.heat < 0.45).sort((a, b) => a.heat - b.heat)

    // 精简热力字典（仅存非零 partIndex，便于 URL hash / postMessage 秒传）
    const compactHeat = {}
    for (let i = 0; i < 120; i++) {
        if (partHeat[i] > 0) compactHeat[i] = partHeat[i]
    }

    return {
        period,
        partHeat,
        compactHeat,
        zones,
        trainedCount: trainedZones.length,
        totalZones: zones.length,
        topZones: trainedZones.slice(0, 6),
        weakZones,
        untrainedZones,
    }
}
