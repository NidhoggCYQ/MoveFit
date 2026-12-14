// MoveFit v0.4.0 训练计划、四大分化模板（胸/背/肩/腿+融入有氧）、超时自动结束、历史日历与 2D/3D 肌群热力核心服务
// 纯 JS 零 DOM 依赖，HarmonyOS NEXT / Android / iOS / H5 全端通用
import { storageRepo } from '../repositories/storageRepo.js'
import { BODY_PARTS, findExerciseIdByName, getExerciseById } from './exerciseService.js'

const TODAY_PLAN_KEY = 'movefit_v1_today_plan'
const LEGACY_DEFAULT_IDS = ['tpl_push', 'tpl_pull', 'tpl_legs', 'tpl_arms_core', 'tpl_cardio']

export const CARDIO_PRESETS = [
    { id: 'cardio_incline', label: '跑步机爬坡走', exerciseName: '跑步机爬坡走', fallbackId: 'ex_608', weight: 12, reps: 25, desc: '坡度 12 · 25 分钟（刷脂不伤膝）' },
    { id: 'cardio_stair', label: '爬坡机 / 楼梯机', exerciseName: '爬坡机 / 登山机（StairMaster）', fallbackId: 'ex_610', weight: 6, reps: 20, desc: '6 档 · 20 分钟（高效燃脂）' },
    { id: 'cardio_run', label: '跑步机慢跑', exerciseName: '跑步机跑步', fallbackId: 'ex_609', weight: 8, reps: 25, desc: '配速 8 · 25 分钟（心肺强化）' },
    { id: 'cardio_bike', label: '动感单车', exerciseName: '动感单车骑行', fallbackId: 'ex_612', weight: 6, reps: 25, desc: '中阻力 · 25 分钟（关节友好）' },
]

function getDefaultCardioItem(presetIndex = 0) {
    const p = CARDIO_PRESETS[presetIndex] || CARDIO_PRESETS[0]
    return {
        exerciseId: findExerciseIdByName(p.exerciseName, p.fallbackId),
        restSec: 60,
        sets: [{ weight: p.weight, reps: p.reps }],
        isIntegratedCardio: true,
    }
}

// 通用大众版四大分化模板（公共 APK / iPhone PWA / GitHub 干净基线，不含任何个人隐私计划）
export function buildDefaultTemplates() {
    return [
        {
            id: 'tpl_chest',
            heroChar: '胸',
            name: '练胸日',
            subtitle: '胸大肌上中下束 + 肱三头肌强化',
            bodyPart: '胸',
            estMinutes: 55,
            includeCardio: true,
            items: [
                { exerciseId: 'ex_001', restSec: 90, sets: [{ weight: 50, reps: 8 }, { weight: 50, reps: 8 }, { weight: 50, reps: 8 }, { weight: 50, reps: 8 }] },
                { exerciseId: 'ex_010', restSec: 90, sets: [{ weight: 17.5, reps: 10 }, { weight: 17.5, reps: 10 }, { weight: 17.5, reps: 10 }, { weight: 17.5, reps: 10 }] },
                { exerciseId: findExerciseIdByName('悍马机推胸', 'ex_047'), restSec: 75, sets: [{ weight: 40, reps: 10 }, { weight: 40, reps: 10 }, { weight: 40, reps: 10 }] },
                { exerciseId: findExerciseIdByName('蝴蝶机飞鸟', 'ex_070'), restSec: 60, sets: [{ weight: 35, reps: 12 }, { weight: 35, reps: 12 }, { weight: 35, reps: 12 }] },
                { exerciseId: findExerciseIdByName('龙门架麻绳三头下压', 'ex_672'), restSec: 60, sets: [{ weight: 20, reps: 12 }, { weight: 20, reps: 12 }, { weight: 20, reps: 12 }] },
                getDefaultCardioItem(0),
            ],
        },
        {
            id: 'tpl_back',
            heroChar: '背',
            name: '练背日',
            subtitle: '背阔肌倒三角 + 上背厚度 + 二头肌',
            bodyPart: '背',
            estMinutes: 50,
            includeCardio: false,
            items: [
                { exerciseId: 'ex_178', restSec: 90, sets: [{ weight: 45, reps: 10 }, { weight: 45, reps: 10 }, { weight: 45, reps: 10 }, { weight: 45, reps: 10 }] },
                { exerciseId: 'ex_181', restSec: 75, sets: [{ weight: 45, reps: 10 }, { weight: 45, reps: 10 }, { weight: 45, reps: 10 }, { weight: 45, reps: 10 }] },
                { exerciseId: findExerciseIdByName('单臂哑铃俯身划船', 'ex_162'), restSec: 75, sets: [{ weight: 17.5, reps: 10 }, { weight: 17.5, reps: 10 }, { weight: 17.5, reps: 10 }] },
                { exerciseId: findExerciseIdByName('绳索直臂下压', 'ex_180'), restSec: 60, sets: [{ weight: 20, reps: 12 }, { weight: 20, reps: 12 }, { weight: 20, reps: 12 }] },
                { exerciseId: findExerciseIdByName('EZ曲杆杠铃弯举', 'ex_658'), restSec: 60, sets: [{ weight: 20, reps: 12 }, { weight: 20, reps: 12 }, { weight: 20, reps: 12 }] },
            ],
        },
        {
            id: 'tpl_shoulder',
            heroChar: '肩',
            name: '练肩日',
            subtitle: '三角肌前中后束立体感 + 核心雕琢',
            bodyPart: '肩',
            estMinutes: 55,
            includeCardio: true,
            items: [
                { exerciseId: 'ex_497', restSec: 90, sets: [{ weight: 15, reps: 10 }, { weight: 15, reps: 10 }, { weight: 15, reps: 10 }, { weight: 15, reps: 10 }] },
                { exerciseId: 'ex_502', restSec: 60, sets: [{ weight: 8, reps: 15 }, { weight: 8, reps: 15 }, { weight: 8, reps: 15 }, { weight: 8, reps: 15 }] },
                { exerciseId: findExerciseIdByName('蝴蝶机反向飞鸟', 'ex_564'), restSec: 60, sets: [{ weight: 25, reps: 15 }, { weight: 25, reps: 15 }, { weight: 25, reps: 15 }] },
                { exerciseId: findExerciseIdByName('面拉', 'ex_548'), restSec: 60, sets: [{ weight: 20, reps: 15 }, { weight: 20, reps: 15 }, { weight: 20, reps: 15 }] },
                { exerciseId: findExerciseIdByName('龙门架跪姿绳索卷腹', 'ex_772'), restSec: 60, sets: [{ weight: 25, reps: 15 }, { weight: 25, reps: 15 }, { weight: 25, reps: 15 }] },
                getDefaultCardioItem(0),
            ],
        },
        {
            id: 'tpl_legs',
            heroChar: '腿',
            name: '练腿日',
            subtitle: '股四、腘绳肌、臀部与小腿基石',
            bodyPart: '腿',
            estMinutes: 55,
            includeCardio: false,
            items: [
                { exerciseId: 'ex_311', restSec: 120, sets: [{ weight: 60, reps: 8 }, { weight: 60, reps: 8 }, { weight: 60, reps: 8 }, { weight: 60, reps: 8 }] },
                { exerciseId: findExerciseIdByName('器械倒蹬', 'ex_386'), restSec: 90, sets: [{ weight: 100, reps: 10 }, { weight: 100, reps: 10 }, { weight: 100, reps: 10 }, { weight: 100, reps: 10 }] },
                { exerciseId: findExerciseIdByName('坐姿腿屈伸', 'ex_384'), restSec: 60, sets: [{ weight: 40, reps: 12 }, { weight: 40, reps: 12 }, { weight: 40, reps: 12 }] },
                { exerciseId: findExerciseIdByName('坐姿腿弯举', 'ex_382'), restSec: 60, sets: [{ weight: 35, reps: 12 }, { weight: 35, reps: 12 }, { weight: 35, reps: 12 }] },
                { exerciseId: findExerciseIdByName('固定器械站姿提踵机', 'ex_327'), restSec: 60, sets: [{ weight: 40, reps: 15 }, { weight: 40, reps: 15 }, { weight: 40, reps: 15 }] },
            ],
        },
    ]
}

function clone(obj) {
    return JSON.parse(JSON.stringify(obj))
}

export function formatDateStr(d = new Date()) {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
}

export function formatDuration(sec = 0) {
    const s = Math.max(0, Math.floor(sec))
    const hh = Math.floor(s / 3600)
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
    const ss = String(s % 60).padStart(2, '0')
    return hh > 0 ? `${hh}:${mm}:${ss}` : `${mm}:${ss}`
}

export function estimate1RM(weight, reps) {
    const w = Number(weight) || 0
    const r = Number(reps) || 0
    if (w <= 0 || r <= 0) return 0
    if (r === 1) return Math.round(w * 10) / 10
    return Math.round(w * (1 + r / 30) * 10) / 10
}

export function displayWeight(weightKg, unit = 'kg') {
    const w = Number(weightKg) || 0
    if (unit === 'lb') return Math.round(w * 2.20462 * 2) / 2
    return Math.round(w * 10) / 10
}

export function toKg(displayVal, unit = 'kg') {
    const v = Number(displayVal) || 0
    if (unit === 'lb') return Math.round((v / 2.20462) * 10) / 10
    return Math.round(v * 10) / 10
}

export function formatSetSummary(set, metricType = 'weight_reps', unit = 'kg') {
    const w = Number(set?.weight) || 0
    const r = Number(set?.reps) || 0
    if (metricType === 'time') {
        return w > 0 ? `档位/坡度 ${w} · ${r} 分钟` : `${r} 分钟`
    }
    if (metricType === 'reps') {
        return `${r} 次`
    }
    return `${displayWeight(w, unit)} ${unit} × ${r}`
}

export function calcPlanMinutes(items = []) {
    let mins = 0
    items.forEach((it) => {
        const ex = getExerciseById(it.exerciseId)
        if (ex?.metricType === 'time') {
            mins += (it.sets || []).reduce((acc, s) => acc + (Number(s.reps) || 15), 0)
        } else {
            mins += (it.sets?.length || 3) * 3
        }
    })
    return Math.max(15, Math.round(mins))
}

export function hasCardioItem(plan) {
    if (!plan || !Array.isArray(plan.items)) return false
    return plan.items.some((it) => {
        const ex = getExerciseById(it.exerciseId)
        return ex?.bodyPart === '有氧' || it.isIntegratedCardio
    })
}

export function getPlanCardioMinutes(plan) {
    if (!plan || !Array.isArray(plan.items)) return 0
    let mins = 0
    plan.items.forEach((it) => {
        const ex = getExerciseById(it.exerciseId)
        if (ex?.bodyPart === '有氧' || it.isIntegratedCardio) {
            mins += (it.sets || []).reduce((acc, s) => acc + (Number(s.reps) || 20), 0)
        }
    })
    return Math.round(mins)
}

// ==================== 模板与今日训练 ====================

export function getTemplates() {
    const defaults = buildDefaultTemplates()
    let list = storageRepo.getTemplates()
    const schemaVer = storageRepo.getTemplateSchemaVer()

    if (!Array.isArray(list) || list.length === 0) {
        list = clone(defaults)
        storageRepo.saveTemplates(list)
        storageRepo.setTemplateSchemaVer(4)
        return list
    }

    // v0.3 -> v0.4 平滑升级：将旧版默认「推日/拉日/腿日/手臂核心/孤立有氧」替换为「胸/背/肩/腿（融合有氧）」，完整保留用户自定义模板
    if (schemaVer < 4) {
        const userCustoms = list.filter((t) => !LEGACY_DEFAULT_IDS.includes(t.id) && !['tpl_chest', 'tpl_back', 'tpl_shoulder', 'tpl_legs'].includes(t.id))
        const next = [...clone(defaults), ...userCustoms]
        storageRepo.saveTemplates(next)
        storageRepo.setTemplateSchemaVer(4)
        // 如果今日计划还是老推/拉日，同步切到新的练胸日
        try {
            const rawToday = uni.getStorageSync(TODAY_PLAN_KEY)
            const curToday = rawToday ? (typeof rawToday === 'string' ? JSON.parse(rawToday) : rawToday) : null
            if (!curToday || LEGACY_DEFAULT_IDS.includes(curToday.id)) {
                setTodayPlan(clone(next[0]))
            }
        } catch (_e) {}
        return next
    }

    // 确保每张模板都有 heroChar 供大字展示
    return list.map((t) => ({
        ...t,
        heroChar: t.heroChar || (t.bodyPart || t.name || '训').slice(0, 1),
    }))
}

export function saveTemplate(tpl) {
    const list = getTemplates()
    const idx = list.findIndex((t) => t.id === tpl.id)
    const clean = {
        ...tpl,
        id: tpl.id || `tpl_${Date.now()}`,
        heroChar: tpl.heroChar || (tpl.bodyPart || tpl.name || '训').slice(0, 1),
        estMinutes: calcPlanMinutes(tpl.items || []),
    }
    if (idx >= 0) list[idx] = clean
    else list.push(clean)
    storageRepo.saveTemplates(list)
    return clean
}

export function replaceAllCoreTemplates(newCoreTemplates) {
    const existing = getTemplates()
    const coreIds = new Set(newCoreTemplates.map((t) => t.id))
    const customs = existing.filter((t) => !['tpl_chest', 'tpl_back', 'tpl_shoulder', 'tpl_legs'].includes(t.id) && !coreIds.has(t.id))
    const merged = [...newCoreTemplates.map((t) => ({
        ...t,
        heroChar: t.heroChar || (t.bodyPart || t.name || '训').slice(0, 1),
        estMinutes: calcPlanMinutes(t.items || []),
    })), ...customs]
    storageRepo.saveTemplates(merged)
    storageRepo.setTemplateSchemaVer(4)
    if (merged.length > 0) setTodayPlan(clone(merged[0]))
    return merged
}

export function deleteTemplate(templateId) {
    const list = getTemplates().filter((t) => t.id !== templateId)
    storageRepo.saveTemplates(list)
}

export function getTodayPlan() {
    const tpls = getTemplates()
    try {
        const raw = uni.getStorageSync(TODAY_PLAN_KEY)
        if (raw) {
            const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
            if (parsed && Array.isArray(parsed.items)) {
                return {
                    ...parsed,
                    heroChar: parsed.heroChar || (parsed.bodyPart || parsed.name || '训').slice(0, 1),
                }
            }
        }
    } catch (_e) {}
    const first = clone(tpls[0])
    setTodayPlan(first)
    return first
}

export function setTodayPlan(plan) {
    const clean = {
        ...plan,
        heroChar: plan.heroChar || (plan.bodyPart || plan.name || '训').slice(0, 1),
        estMinutes: calcPlanMinutes(plan.items || []),
    }
    uni.setStorageSync(TODAY_PLAN_KEY, JSON.stringify(clean))
    return clean
}

export function applyTemplateToToday(templateId) {
    const tpl = getTemplates().find((t) => t.id === templateId)
    if (!tpl) return getTodayPlan()
    return setTodayPlan(clone(tpl))
}

// 首页一键在今日训练中开关/切换融入式练后有氧
export function toggleTodayPlanCardio(enable, presetIndex = 0) {
    const plan = clone(getTodayPlan())
    const nonCardio = (plan.items || []).filter((it) => {
        const ex = getExerciseById(it.exerciseId)
        return ex?.bodyPart !== '有氧' && !it.isIntegratedCardio
    })
    if (enable) {
        nonCardio.push(getDefaultCardioItem(presetIndex))
    }
    plan.items = nonCardio
    plan.includeCardio = Boolean(enable)
    const saved = setTodayPlan(plan)
    // 若对应某个内置/已存模板，同步记忆该模板的有氧开关偏好
    const tpls = getTemplates()
    const idx = tpls.findIndex((t) => t.id === saved.id)
    if (idx >= 0) {
        tpls[idx] = clone(saved)
        storageRepo.saveTemplates(tpls)
    }
    return saved
}

export function addExerciseToTodayPlan(exerciseId) {
    const plan = getTodayPlan()
    const ex = getExerciseById(exerciseId)
    if (!ex) return plan
    const exists = plan.items.find((it) => it.exerciseId === exerciseId)
    if (!exists) {
        const settings = storageRepo.getSettings()
        const last = getLastExerciseRecord(exerciseId)
        let sets
        if (ex.metricType === 'time') {
            const defSlope = last ? last.weight : (ex.bodyPart === '有氧' ? 12 : 0)
            const defMin = last ? last.reps : (ex.bodyPart === '有氧' ? 25 : 1)
            sets = [{ weight: defSlope, reps: defMin }]
        } else {
            const defW = last ? last.weight : (ex.metricType === 'reps' ? 0 : 20)
            const defR = last ? last.reps : 10
            sets = [
                { weight: defW, reps: defR },
                { weight: defW, reps: defR },
                { weight: defW, reps: defR },
            ]
        }
        plan.items.push({
            exerciseId,
            restSec: settings.defaultRestSec || 90,
            sets,
        })
        return setTodayPlan(plan)
    }
    return plan
}

// ==================== 历史记录查询与 PR ====================

export function getAllSessions() {
    return storageRepo.getAllSessions()
}

export function getLastExerciseRecord(exerciseId) {
    const sessions = getAllSessions()
    for (const s of sessions) {
        const item = (s.exercises || []).find((e) => e.exerciseId === exerciseId)
        if (item && Array.isArray(item.sets)) {
            const doneSets = item.sets.filter((st) => st.completed)
            if (doneSets.length > 0) {
                const best = doneSets.reduce((a, b) => (b.weight * b.reps > a.weight * a.reps ? b : a), doneSets[0])
                return { date: s.date, weight: best.weight, reps: best.reps, sets: doneSets }
            }
        }
    }
    return null
}

export function getExerciseStats(exerciseId) {
    const sessions = getAllSessions()
    const exDef = getExerciseById(exerciseId)
    const isTime = exDef?.metricType === 'time'
    let maxWeight = 0
    let max1RM = 0
    let maxMinutes = 0
    let totalMinutes = 0
    let trainCount = 0
    let lastRecord = null
    const historyPoints = []

    for (const s of sessions) {
        const item = (s.exercises || []).find((e) => e.exerciseId === exerciseId)
        if (!item) continue
        const doneSets = (item.sets || []).filter((st) => st.completed)
        if (doneSets.length === 0) continue
        trainCount++
        let dayMaxW = 0
        let dayMax1RM = 0
        let dayMinutes = 0
        doneSets.forEach((st) => {
            const w = Number(st.weight) || 0
            const r = Number(st.reps) || 0
            if (isTime) {
                dayMinutes += r
                totalMinutes += r
                if (r > maxMinutes) maxMinutes = r
            } else {
                const rm = estimate1RM(w, r)
                if (w > maxWeight) maxWeight = w
                if (rm > max1RM) max1RM = rm
                if (w > dayMaxW) dayMaxW = w
                if (rm > dayMax1RM) dayMax1RM = rm
            }
        })
        if (!lastRecord) {
            const top = doneSets[doneSets.length - 1]
            lastRecord = { date: s.date, weight: top.weight, reps: top.reps }
        }
        historyPoints.push({ date: s.date, maxWeight: dayMaxW, est1RM: isTime ? dayMinutes : dayMax1RM })
    }

    return {
        trainCount,
        maxWeight,
        max1RM,
        maxMinutes,
        totalMinutes,
        lastRecord,
        historyPoints: historyPoints.reverse().slice(-8),
    }
}

// ==================== 实时训练会话 + 防忘点完成超时自动结束 ====================

export function getActiveWorkout() {
    return storageRepo.getActiveWorkout()
}

export function startWorkoutFromPlan(plan = null) {
    const src = clone(plan || getTodayPlan())
    const settings = storageRepo.getSettings()
    const now = Date.now()
    const exercises = (src.items || []).map((it) => {
        const ex = getExerciseById(it.exerciseId)
        const last = getLastExerciseRecord(it.exerciseId)
        const mType = ex?.metricType || 'weight_reps'
        const sets = (it.sets || []).map((st, idx) => {
            const prev = last?.sets?.[idx] || last?.sets?.[0]
            let prevText = '—'
            if (prev) {
                if (mType === 'time') prevText = prev.weight > 0 ? `档${prev.weight}·${prev.reps}分` : `${prev.reps}分`
                else if (mType === 'reps') prevText = `${prev.reps}次`
                else prevText = `${prev.weight}×${prev.reps}`
            }
            return {
                weight: prev ? prev.weight : (Number(st.weight) || 0),
                reps: prev ? prev.reps : (Number(st.reps) || (mType === 'time' ? 25 : 10)),
                prevText,
                completed: false,
            }
        })
        return {
            exerciseId: it.exerciseId,
            name: ex ? ex.name : '未知动作',
            bodyPart: ex ? ex.bodyPart : '胸',
            equipment: ex ? ex.equipment : '',
            metricType: mType,
            thumb: ex?.media?.thumb || '',
            anim: ex?.media?.anim || '',
            primaryMuscles: ex?.primaryMuscles || [],
            secondaryMuscles: ex?.secondaryMuscles || [],
            bodyMuscleIds: ex?.bodyMuscleIds || { primary: [], secondary: [] },
            tips: ex?.tips || [],
            restSec: it.restSec || settings.defaultRestSec || 90,
            sets,
        }
    })

    const session = {
        id: `wk_${now}`,
        date: formatDateStr(new Date(now)),
        startAt: new Date(now).toISOString(),
        startTs: now,
        lastActiveTs: now,
        lastCompletedSetTs: 0,
        templateId: src.id || '',
        title: src.name || '今日训练',
        bodyPart: src.bodyPart || (exercises[0]?.bodyPart || '胸'),
        status: 'active',
        exercises,
    }
    storageRepo.saveActiveWorkout(session)
    return session
}

export function saveActiveWorkout(session, { markActive = true, markSetCompleted = false } = {}) {
    if (!session) {
        storageRepo.saveActiveWorkout(null)
        return
    }
    const now = Date.now()
    if (markActive) session.lastActiveTs = now
    if (markSetCompleted) session.lastCompletedSetTs = now
    storageRepo.saveActiveWorkout(session)
}

export function discardActiveWorkout() {
    storageRepo.saveActiveWorkout(null)
}

export function finishActiveWorkout(session, opts = {}) {
    if (!session) return null
    const endTs = Number(opts.endTs) || Date.now()
    const startTs = Number(session.startTs) || endTs
    const durationSec = Math.max(60, Math.floor((endTs - startTs) / 1000))
    let completedSets = 0
    let totalVolume = 0
    let totalCardioMin = 0
    const prs = []
    const muscleIntensity = {}
    const partCounter = {}

    session.exercises.forEach((exItem) => {
        const exDef = getExerciseById(exItem.exerciseId)
        const mType = exItem.metricType || exDef?.metricType || 'weight_reps'
        const prevStats = getExerciseStats(exItem.exerciseId)
        let exMax1RM = 0
        let exDone = 0
        exItem.sets.forEach((st) => {
            if (st.completed) {
                completedSets++
                exDone++
                const w = Number(st.weight) || 0
                const r = Number(st.reps) || 0
                if (mType === 'time') {
                    totalCardioMin += r
                } else {
                    totalVolume += w * r
                    const rm = estimate1RM(w, r)
                    if (rm > exMax1RM) exMax1RM = rm
                }
            }
        })
        if (exDone > 0) {
            // 有氧动作不覆盖主力量部位命名，除非全程仅有氧
            if (exItem.bodyPart !== '有氧') {
                partCounter[exItem.bodyPart] = (partCounter[exItem.bodyPart] || 0) + exDone
            }
            if (mType !== 'time' && exMax1RM > 0 && exMax1RM > prevStats.max1RM) {
                prs.push({ name: exItem.name, est1RM: exMax1RM })
            }
            const bm = exItem.bodyMuscleIds || exDef?.bodyMuscleIds || {}
            ;(bm.primary || []).forEach((id) => {
                muscleIntensity[id] = Math.min(10, (muscleIntensity[id] || 0) + exDone * 2.5)
            })
            ;(bm.secondary || []).forEach((id) => {
                muscleIntensity[id] = Math.min(10, (muscleIntensity[id] || 0) + exDone * 1.2)
            })
        }
    })

    const topPart = Object.entries(partCounter).sort((a, b) => b[1] - a[1])[0]?.[0] || session.bodyPart || '胸'

    const finished = {
        ...session,
        endAt: new Date(endTs).toISOString(),
        durationSec,
        completedSets,
        totalVolume: Math.round(totalVolume),
        totalCardioMin: Math.round(totalCardioMin),
        bodyPart: topPart,
        prs,
        muscleIntensity,
        autoFinished: Boolean(opts.autoFinished),
        autoFinishReason: opts.autoFinishReason || '',
        status: 'done',
    }
    storageRepo.saveSession(finished)
    storageRepo.saveActiveWorkout(null)
    return finished
}

/**
 * 防忘点「完成」自动结算检查器：
 * 1) 长时间无操作（默认 60 分钟）或单次总时长超过安全封顶（默认 180 分钟）时自动结束；
 * 2) 若已完成 ≥1 组，将结束时间智能回拨至「最后一次完成组的时间 + 2 分钟收尾缓冲」，避免跑出一整晚假时长；
 * 3) 若 0 组未练则直接安静丢弃，不污染训练历史。
 */
export function checkAndAutoFinishWorkout() {
    const active = storageRepo.getActiveWorkout()
    if (!active) return { triggered: false }

    const settings = storageRepo.getSettings()
    const idleLimitMin = Number(settings.autoFinishIdleMin ?? 60)
    const maxLimitMin = Number(settings.maxWorkoutMin ?? 180)
    if (idleLimitMin <= 0 && maxLimitMin <= 0) return { triggered: false }

    const now = Date.now()
    const startTs = Number(active.startTs) || now
    const lastActiveTs = Number(active.lastActiveTs || active.lastCompletedSetTs || startTs)
    const idleMs = now - lastActiveTs
    const totalMs = now - startTs

    const hitIdle = idleLimitMin > 0 && idleMs >= idleLimitMin * 60 * 1000
    const hitMax = maxLimitMin > 0 && totalMs >= maxLimitMin * 60 * 1000
    if (!hitIdle && !hitMax) return { triggered: false }

    const doneSets = (active.exercises || []).reduce(
        (acc, ex) => acc + (ex.sets || []).filter((s) => s.completed).length,
        0
    )

    if (doneSets <= 0) {
        storageRepo.saveActiveWorkout(null)
        const notice = {
            type: 'discarded',
            title: active.title || '上次训练',
            idleMin: Math.round(idleMs / 60000),
            message: `上次开启的「${active.title || '训练'}」超过 ${idleLimitMin || maxLimitMin} 分钟无操作且未完成任何组数，已自动结束清理，避免计时一直挂起。`,
        }
        storageRepo.setAutoFinishNotice(notice)
        return { triggered: true, discarded: true, notice }
    }

    // 合理结算时间：最后一次完成组的时间（或最后操作时间）+ 2 分钟收尾缓冲，且不超当前时间、不超总时长封顶
    const anchorTs = Number(active.lastCompletedSetTs) || lastActiveTs
    const maxAllowedEnd = startTs + Math.max(60, maxLimitMin) * 60 * 1000
    const calibratedEndTs = Math.min(now, maxAllowedEnd, Math.max(startTs + 60000, anchorTs + 120000))
    const reason = hitIdle ? `超过 ${idleLimitMin} 分钟无操作自动结算` : `达到 ${maxLimitMin} 分钟上限自动结算`
    const finished = finishActiveWorkout(active, {
        endTs: calibratedEndTs,
        autoFinished: true,
        autoFinishReason: reason,
    })

    const notice = {
        type: 'saved',
        title: finished.title,
        durationSec: finished.durationSec,
        completedSets: finished.completedSets,
        totalVolume: finished.totalVolume,
        totalCardioMin: finished.totalCardioMin,
        message: `检测到上次「${finished.title}」${reason}，已自动帮你保存 ${finished.completedSets} 组战绩，并将训练时长校准为 ${formatDuration(finished.durationSec)}（已自动剔除超时挂机时间）。`,
    }
    storageRepo.setAutoFinishNotice(notice)
    return { triggered: true, discarded: false, session: finished, notice }
}

export function consumeAutoFinishNotice() {
    const notice = storageRepo.getAutoFinishNotice()
    if (notice) storageRepo.setAutoFinishNotice(null)
    return notice
}

// ==================== 首页本周打卡（力量 + 每周 3 次有氧进度） & 2D/3D 热力统计 ====================

export function getThisWeekOverview() {
    const now = new Date()
    const dayOfWeek = now.getDay() === 0 ? 7 : now.getDay()
    const monday = new Date(now)
    monday.setDate(now.getDate() - (dayOfWeek - 1))
    monday.setHours(0, 0, 0, 0)
    const mondayStr = formatDateStr(monday)

    const sessions = getAllSessions()
    const weekSessions = sessions.filter((s) => (s.date || '') >= mondayStr)
    const trainedDates = new Set(weekSessions.map((s) => s.date))
    const cardioDates = new Set(
        weekSessions
            .filter((s) => (Number(s.totalCardioMin) || 0) >= 5 || (s.exercises || []).some((e) => e.bodyPart === '有氧' && (e.sets || []).some((st) => st.completed)))
            .map((s) => s.date)
    )

    const profile = storageRepo.getBodyProfile()
    const targetDays = Number(profile.weeklyStrengthDays) || 4
    const cardioTarget = Number(profile.weeklyCardioTarget) || 3

    const labels = ['一', '二', '三', '四', '五', '六', '日']
    const days = []
    let trainedCount = 0

    for (let i = 0; i < 7; i++) {
        const d = new Date(monday)
        d.setDate(monday.getDate() + i)
        const ds = formatDateStr(d)
        const done = trainedDates.has(ds)
        const hasCardio = cardioDates.has(ds)
        if (done) trainedCount++
        days.push({
            label: labels[i],
            date: ds,
            done,
            hasCardio,
            isToday: i === dayOfWeek - 1,
        })
    }

    const totalCardioMin = weekSessions.reduce((acc, s) => acc + (Number(s.totalCardioMin) || 0), 0)

    return {
        days,
        trainedCount,
        targetDays,
        cardioCount: cardioDates.size,
        cardioTarget,
        totalCardioMin: Math.round(totalCardioMin),
    }
}

/**
 * 聚合本周 / 本月实际已完成训练的肌群热力图
 */
export function getMuscleHeatmapStats(range = 'week') {
    const now = new Date()
    const cutoff = new Date(now)
    if (range === 'week') {
        const dow = now.getDay() === 0 ? 7 : now.getDay()
        cutoff.setDate(now.getDate() - (dow - 1))
    } else {
        cutoff.setDate(1)
    }
    cutoff.setHours(0, 0, 0, 0)
    const cutoffStr = formatDateStr(cutoff)

    const sessions = getAllSessions().filter((s) => (s.date || '') >= cutoffStr)
    const partSets = {}
    BODY_PARTS.forEach((p) => { partSets[p] = 0 })
    const muscleSets = {}
    let totalSets = 0
    let totalCardioMin = 0

    sessions.forEach((s) => {
        totalCardioMin += Number(s.totalCardioMin) || 0
        ;(s.exercises || []).forEach((exItem) => {
            const done = (exItem.sets || []).filter((st) => st.completed).length
            if (done <= 0) return
            totalSets += done
            if (partSets[exItem.bodyPart] !== undefined) partSets[exItem.bodyPart] += done
            const exDef = getExerciseById(exItem.exerciseId)
            const bm = exItem.bodyMuscleIds || exDef?.bodyMuscleIds || {}
            ;(bm.primary || []).forEach((id) => {
                muscleSets[id] = (muscleSets[id] || 0) + done
            })
            ;(bm.secondary || []).forEach((id) => {
                muscleSets[id] = (muscleSets[id] || 0) + done * 0.5
            })
        })
    })

    const scaleMax = range === 'week' ? 12 : 36
    const intensityMap = {}
    Object.entries(muscleSets).forEach(([id, sets]) => {
        intensityMap[id] = Math.min(10, Math.max(2, Math.round((sets / scaleMax) * 10)))
    })

    return { totalSets, totalCardioMin, sessionCount: sessions.length, partSets, intensityMap, muscleSets }
}

/**
 * 预估「每周计划 / 每月计划」将会练到的全身肌群热力分布（供 360° 3D 肌肉热力图切换预览）
 */
export function getPlanMuscleHeatmapStats(range = 'week') {
    const mult = range === 'month' ? 4 : 1
    const templates = getTemplates()
    // 默认取前 4 张核心分化模板（胸/背/肩/腿）或全部非重复模板来核算一周计划覆盖量
    const coreTpls = templates.filter((t) => ['tpl_chest', 'tpl_back', 'tpl_shoulder', 'tpl_legs'].includes(t.id))
    const source = coreTpls.length > 0 ? coreTpls : templates.slice(0, 4)

    const partSets = {}
    BODY_PARTS.forEach((p) => { partSets[p] = 0 })
    const muscleSets = {}
    let totalSets = 0
    let totalCardioMin = 0

    source.forEach((tpl) => {
        ;(tpl.items || []).forEach((it) => {
            const exDef = getExerciseById(it.exerciseId)
            if (!exDef) return
            const cnt = (it.sets || []).length * mult
            if (exDef.metricType === 'time' || exDef.bodyPart === '有氧') {
                totalCardioMin += (it.sets || []).reduce((acc, s) => acc + (Number(s.reps) || 20), 0) * mult
            }
            if (cnt <= 0) return
            totalSets += cnt
            if (partSets[exDef.bodyPart] !== undefined) partSets[exDef.bodyPart] += cnt
            const bm = exDef.bodyMuscleIds || {}
            ;(bm.primary || []).forEach((id) => {
                muscleSets[id] = (muscleSets[id] || 0) + cnt
            })
            ;(bm.secondary || []).forEach((id) => {
                muscleSets[id] = (muscleSets[id] || 0) + cnt * 0.5
            })
        })
    })

    const scaleMax = range === 'week' ? 12 : 48
    const intensityMap = {}
    Object.entries(muscleSets).forEach(([id, sets]) => {
        intensityMap[id] = Math.min(10, Math.max(2, Math.round((sets / scaleMax) * 10)))
    })

    return {
        totalSets,
        totalCardioMin: Math.round(totalCardioMin),
        sessionCount: source.length * mult,
        partSets,
        intensityMap,
        muscleSets,
    }
}

export function getWeeklyVolumeTrend() {
    const sessions = getAllSessions()
    const now = new Date()
    const dow = now.getDay() === 0 ? 7 : now.getDay()
    const thisMonday = new Date(now)
    thisMonday.setDate(now.getDate() - (dow - 1))
    thisMonday.setHours(0, 0, 0, 0)

    const weeks = []
    for (let w = 4; w >= 0; w--) {
        const start = new Date(thisMonday)
        start.setDate(thisMonday.getDate() - w * 7)
        const end = new Date(start)
        end.setDate(start.getDate() + 6)
        const sStr = formatDateStr(start)
        const eStr = formatDateStr(end)
        const vol = sessions
            .filter((s) => s.date >= sStr && s.date <= eStr)
            .reduce((acc, s) => acc + (Number(s.totalVolume) || 0), 0)
        weeks.push({
            label: `${start.getMonth() + 1}/${start.getDate()}`,
            volume: Math.round(vol),
            isCurrent: w === 0,
        })
    }
    return weeks
}

export function getMonthSessionsMap(year, month) {
    const ym = `${year}-${String(month).padStart(2, '0')}`
    const list = storageRepo.getSessionsByMonth(ym)
    const map = {}
    list.forEach((s) => {
        if (!map[s.date]) map[s.date] = []
        map[s.date].push(s)
    })
    return map
}

export function getProfileSummary() {
    const sessions = getAllSessions()
    const uniqueDays = new Set(sessions.map((s) => s.date)).size
    const nowYm = formatDateStr(new Date()).slice(0, 7)
    const monthVolume = sessions
        .filter((s) => (s.date || '').startsWith(nowYm))
        .reduce((acc, s) => acc + (Number(s.totalVolume) || 0), 0)
    const totalSets = sessions.reduce((acc, s) => acc + (Number(s.completedSets) || 0), 0)
    const totalCardioMin = sessions.reduce((acc, s) => acc + (Number(s.totalCardioMin) || 0), 0)
    return {
        totalSessions: sessions.length,
        uniqueDays,
        monthVolume: Math.round(monthVolume),
        totalSets,
        totalCardioMin: Math.round(totalCardioMin),
    }
}
