// MoveFit M3 训练计划、模板、实时训练打卡（含力量/自重/有氧时长）、历史日历与 8 部位统计热力图核心服务
// 纯 JS 零 DOM 依赖，HarmonyOS NEXT / Android / iOS / H5 全端通用
import { storageRepo } from '../repositories/storageRepo.js'
import { BODY_PARTS, findExerciseIdByName, getExerciseById } from './exerciseService.js'

const TODAY_PLAN_KEY = 'movefit_v1_today_plan'

// 动态构建内置 5 大经典训练模板（含推/拉/腿 + 手臂核心 + 有氧燃脂：跑步机爬坡/爬坡机）
function buildDefaultTemplates() {
    return [
        {
            id: 'tpl_push',
            name: '推日 · 胸肩轰炸',
            subtitle: '胸大肌与三角肌前中束',
            bodyPart: '胸',
            estMinutes: 50,
            items: [
                { exerciseId: 'ex_001', restSec: 90, sets: [{ weight: 60, reps: 8 }, { weight: 60, reps: 8 }, { weight: 60, reps: 8 }, { weight: 60, reps: 8 }] },
                { exerciseId: 'ex_010', restSec: 90, sets: [{ weight: 22.5, reps: 10 }, { weight: 22.5, reps: 10 }, { weight: 22.5, reps: 10 }, { weight: 22.5, reps: 10 }] },
                { exerciseId: 'ex_040', restSec: 75, sets: [{ weight: 15, reps: 12 }, { weight: 15, reps: 12 }, { weight: 15, reps: 12 }] },
                { exerciseId: 'ex_497', restSec: 90, sets: [{ weight: 17.5, reps: 10 }, { weight: 17.5, reps: 10 }, { weight: 17.5, reps: 10 }] },
                { exerciseId: 'ex_502', restSec: 60, sets: [{ weight: 10, reps: 15 }, { weight: 10, reps: 15 }, { weight: 10, reps: 15 }] },
            ],
        },
        {
            id: 'tpl_pull',
            name: '拉日 · 倒三角背阔',
            subtitle: '背阔肌与上背厚度',
            bodyPart: '背',
            estMinutes: 50,
            items: [
                { exerciseId: 'ex_272', restSec: 90, sets: [{ weight: 0, reps: 8 }, { weight: 0, reps: 8 }, { weight: 0, reps: 8 }, { weight: 0, reps: 8 }] },
                { exerciseId: 'ex_144', restSec: 90, sets: [{ weight: 60, reps: 8 }, { weight: 60, reps: 8 }, { weight: 60, reps: 8 }, { weight: 60, reps: 8 }] },
                { exerciseId: 'ex_178', restSec: 75, sets: [{ weight: 50, reps: 10 }, { weight: 50, reps: 10 }, { weight: 50, reps: 10 }] },
                { exerciseId: 'ex_181', restSec: 75, sets: [{ weight: 45, reps: 12 }, { weight: 45, reps: 12 }, { weight: 45, reps: 12 }] },
            ],
        },
        {
            id: 'tpl_legs',
            name: '腿日 · 下肢力量基石',
            subtitle: '股四、腘绳肌与臀部',
            bodyPart: '腿',
            estMinutes: 55,
            items: [
                { exerciseId: 'ex_311', restSec: 120, sets: [{ weight: 80, reps: 6 }, { weight: 80, reps: 6 }, { weight: 80, reps: 6 }, { weight: 80, reps: 6 }] },
                { exerciseId: 'ex_317', restSec: 90, sets: [{ weight: 70, reps: 8 }, { weight: 70, reps: 8 }, { weight: 70, reps: 8 }, { weight: 70, reps: 8 }] },
                { exerciseId: 'ex_337', restSec: 75, sets: [{ weight: 15, reps: 10 }, { weight: 15, reps: 10 }, { weight: 15, reps: 10 }] },
            ],
        },
        {
            id: 'tpl_arms_core',
            name: '手臂 & 核心雕琢',
            subtitle: '二头、三头泵感 + 腹肌收尾',
            bodyPart: '手臂',
            estMinutes: 45,
            items: [
                { exerciseId: findExerciseIdByName('杠铃弯举', 'ex_001'), restSec: 75, sets: [{ weight: 30, reps: 10 }, { weight: 30, reps: 10 }, { weight: 30, reps: 10 }, { weight: 30, reps: 10 }] },
                { exerciseId: findExerciseIdByName('龙门架麻绳三头下压', 'ex_001'), restSec: 60, sets: [{ weight: 25, reps: 12 }, { weight: 25, reps: 12 }, { weight: 25, reps: 12 }, { weight: 25, reps: 12 }] },
                { exerciseId: findExerciseIdByName('哑铃锤式弯举', 'ex_001'), restSec: 60, sets: [{ weight: 12.5, reps: 12 }, { weight: 12.5, reps: 12 }, { weight: 12.5, reps: 12 }] },
                { exerciseId: findExerciseIdByName('龙门架跪姿绳索卷腹', 'ex_001'), restSec: 60, sets: [{ weight: 30, reps: 15 }, { weight: 30, reps: 15 }, { weight: 30, reps: 15 }] },
            ],
        },
        {
            id: 'tpl_cardio',
            name: '高效有氧燃脂',
            subtitle: '跑步机爬坡 + 爬坡机登山冲刺',
            bodyPart: '有氧',
            estMinutes: 45,
            items: [
                { exerciseId: findExerciseIdByName('跑步机爬坡走', 'ex_001'), restSec: 60, sets: [{ weight: 12, reps: 25 }] },
                { exerciseId: findExerciseIdByName('爬坡机 / 登山机（StairMaster）', 'ex_001'), restSec: 60, sets: [{ weight: 6, reps: 15 }] },
                { exerciseId: findExerciseIdByName('跑步机跑步', 'ex_001'), restSec: 60, sets: [{ weight: 8, reps: 10 }] },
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
    const mm = String(Math.floor(s / 60)).padStart(2, '0')
    const ss = String(s % 60).padStart(2, '0')
    return `${mm}:${ss}`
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

// 格式化单组文案（兼容 力量 weight_reps / 自重 reps / 有氧时长 time）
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

// ==================== 模板与今日训练 ====================

export function getTemplates() {
    const defaults = buildDefaultTemplates()
    let list = storageRepo.getTemplates()
    if (!Array.isArray(list) || list.length === 0) {
        list = clone(defaults)
        storageRepo.saveTemplates(list)
        return list
    }
    // 老版本升级兼容：若用户尚未有 M3 新增的「手臂核心」和「有氧燃脂」模板，自动温和追加在末尾
    let appended = false
    for (const extraId of ['tpl_arms_core', 'tpl_cardio']) {
        if (!list.some((t) => t.id === extraId)) {
            const def = defaults.find((d) => d.id === extraId)
            if (def) {
                list.push(clone(def))
                appended = true
            }
        }
    }
    if (appended) storageRepo.saveTemplates(list)
    return list
}

export function saveTemplate(tpl) {
    const list = getTemplates()
    const idx = list.findIndex((t) => t.id === tpl.id)
    const clean = {
        ...tpl,
        id: tpl.id || `tpl_${Date.now()}`,
        estMinutes: Math.max(15, (tpl.items || []).reduce((acc, it) => acc + (it.sets?.length || 3) * 3, 0)),
    }
    if (idx >= 0) list[idx] = clean
    else list.push(clean)
    storageRepo.saveTemplates(list)
    return clean
}

export function deleteTemplate(templateId) {
    const list = getTemplates().filter((t) => t.id !== templateId)
    storageRepo.saveTemplates(list)
}

export function getTodayPlan() {
    try {
        const raw = uni.getStorageSync(TODAY_PLAN_KEY)
        if (raw) {
            const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
            if (parsed && Array.isArray(parsed.items)) return parsed
        }
    } catch (e) {}
    const first = clone(getTemplates()[0])
    setTodayPlan(first)
    return first
}

export function setTodayPlan(plan) {
    uni.setStorageSync(TODAY_PLAN_KEY, JSON.stringify(plan))
    return plan
}

export function applyTemplateToToday(templateId) {
    const tpl = getTemplates().find((t) => t.id === templateId)
    if (!tpl) return getTodayPlan()
    return setTodayPlan(clone(tpl))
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
            const defSlope = last ? last.weight : (ex.bodyPart === '有氧' ? 8 : 0)
            const defMin = last ? last.reps : (ex.bodyPart === '有氧' ? 20 : 1)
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
        plan.estMinutes = Math.max(15, plan.items.reduce((acc, it) => acc + (it.sets?.length || 3) * 3, 0))
        setTodayPlan(plan)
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

// ==================== 实时训练会话（支持杀进程恢复） ====================

export function getActiveWorkout() {
    return storageRepo.getActiveWorkout()
}

export function startWorkoutFromPlan(plan = null) {
    const src = clone(plan || getTodayPlan())
    const settings = storageRepo.getSettings()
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
                reps: prev ? prev.reps : (Number(st.reps) || (mType === 'time' ? 20 : 10)),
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
        id: `wk_${Date.now()}`,
        date: formatDateStr(new Date()),
        startAt: new Date().toISOString(),
        startTs: Date.now(),
        templateId: src.id || '',
        title: src.name || '今日训练',
        bodyPart: src.bodyPart || (exercises[0]?.bodyPart || '胸'),
        status: 'active',
        exercises,
    }
    storageRepo.saveActiveWorkout(session)
    return session
}

export function saveActiveWorkout(session) {
    storageRepo.saveActiveWorkout(session)
}

export function discardActiveWorkout() {
    storageRepo.saveActiveWorkout(null)
}

export function finishActiveWorkout(session) {
    if (!session) return null
    const endTs = Date.now()
    const durationSec = Math.max(1, Math.floor((endTs - (session.startTs || endTs)) / 1000))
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
            partCounter[exItem.bodyPart] = (partCounter[exItem.bodyPart] || 0) + exDone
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
        status: 'done',
    }
    storageRepo.saveSession(finished)
    storageRepo.saveActiveWorkout(null)
    return finished
}

// ==================== 首页本周打卡 & 8 部位统计热力图 ====================

export function getThisWeekOverview() {
    const now = new Date()
    const dayOfWeek = now.getDay() === 0 ? 7 : now.getDay()
    const monday = new Date(now)
    monday.setDate(now.getDate() - (dayOfWeek - 1))
    monday.setHours(0, 0, 0, 0)

    const sessions = getAllSessions()
    const trainedDates = new Set(sessions.map((s) => s.date))
    const labels = ['一', '二', '三', '四', '五', '六', '日']
    const days = []
    let trainedCount = 0

    for (let i = 0; i < 7; i++) {
        const d = new Date(monday)
        d.setDate(monday.getDate() + i)
        const ds = formatDateStr(d)
        const done = trainedDates.has(ds)
        if (done) trainedCount++
        days.push({
            label: labels[i],
            date: ds,
            done,
            isToday: i === dayOfWeek - 1,
        })
    }

    return { days, trainedCount, targetDays: 5 }
}

/**
 * 聚合本周 / 本月肌群热力图（返回 89 块肌肉 ID -> 0..10 强度 + 8 大部位组数分布）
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
