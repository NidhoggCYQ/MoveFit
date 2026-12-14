// MoveFit 全量 8 大部位动作库核心服务（三端通用：HarmonyOS NEXT / Android / iOS / H5）
import builtinData from '../data/exercises.json'
import { storageRepo } from '../repositories/storageRepo.js'

export const BODY_PARTS = ['胸', '背', '腿', '肩', '手臂', '核心', '臀部', '有氧']

export const PART_COLORS = {
    胸: '#E8C967',
    背: '#E07A5F',
    腿: '#F59E0B',
    肩: '#22C55E',
    手臂: '#38BDF8',
    核心: '#A78BFA',
    臀部: '#F472B6',
    有氧: '#FF6B35',
}

export const EQUIPMENT_ORDER = [
    '有氧器械', '杠铃', '哑铃', '壶铃', '绳索', '悍马机', '史密斯机', '器械', 'TRX&弹力带', '自重', '其他'
]

const builtinList = Array.isArray(builtinData?.exercises) ? builtinData.exercises : []

/**
 * 获取全量动作（内置 8 部位全量动作 + 用户自定义）
 */
export function getAllExercises() {
    const customs = storageRepo.getCustomExercises()
    return [...customs, ...builtinList]
}

/**
 * 按 ID 查单个动作
 */
export function getExerciseById(id) {
    return getAllExercises().find((e) => e.id === id) || null
}

/**
 * 按中文名称查找动作 ID（便于内置模板安全绑定）
 */
export function findExerciseIdByName(name, fallbackId = 'ex_001') {
    const hit = builtinList.find((e) => e.name === name) || builtinList.find((e) => (e.name || '').includes(name))
    return hit ? hit.id : fallbackId
}

/**
 * 统计各部位数量
 */
export function getPartCounts() {
    const all = getAllExercises()
    const map = {}
    BODY_PARTS.forEach((p) => { map[p] = 0 })
    all.forEach((e) => {
        if (map[e.bodyPart] !== undefined) map[e.bodyPart]++
    })
    return map
}

/**
 * 按部位 + 器械 + 关键字/拼音首字母检索，并按器械分组返回
 */
export function queryExercises({ bodyPart = '胸', equipment = '全部', keyword = '', onlyFavorites = false } = {}) {
    const kw = (keyword || '').trim().toLowerCase()
    const favSet = new Set(storageRepo.getFavorites())
    let list = getAllExercises()

    if (onlyFavorites) {
        list = list.filter((e) => favSet.has(e.id))
    } else if (!kw && bodyPart) {
        // 无搜索词时按左侧部位过滤；输入搜索词时跨全库全局检索
        list = list.filter((e) => e.bodyPart === bodyPart)
    }

    if (equipment && equipment !== '全部') {
        if (equipment === '置顶') {
            list = list.filter((e) => favSet.has(e.id))
        } else {
            list = list.filter((e) => e.equipment === equipment)
        }
    }

    if (kw) {
        list = list.filter((e) => {
            const name = (e.name || '').toLowerCase()
            const nameEn = (e.nameEn || '').toLowerCase()
            const py = (e.pinyin || '').toLowerCase()
            const eq = (e.equipment || '').toLowerCase()
            const bp = (e.bodyPart || '').toLowerCase()
            const aliases = Array.isArray(e.aliases) ? e.aliases.join(' ').toLowerCase() : ''
            return name.includes(kw) || aliases.includes(kw) || py.includes(kw) || nameEn.includes(kw) || eq.includes(kw) || bp.includes(kw)
        })
    }

    // 按标准器械顺序分组
    const groupsMap = new Map()
    EQUIPMENT_ORDER.forEach((eq) => groupsMap.set(eq, []))
    list.forEach((e) => {
        const key = groupsMap.has(e.equipment) ? e.equipment : '其他'
        groupsMap.get(key).push({
            ...e,
            isFavorite: favSet.has(e.id),
        })
    })

    const groups = []
    groupsMap.forEach((items, eqName) => {
        if (items.length > 0) {
            groups.push({ equipment: eqName, items })
        }
    })
    return { total: list.length, groups }
}

/**
 * 切换收藏/置顶状态
 */
export function toggleFavorite(exerciseId) {
    const favs = storageRepo.getFavorites()
    const idx = favs.indexOf(exerciseId)
    if (idx >= 0) favs.splice(idx, 1)
    else favs.unshift(exerciseId)
    storageRepo.saveFavorites(favs)
    return idx < 0
}

/**
 * 新增自定义动作
 */
export function addCustomExercise({ name, bodyPart = '胸', equipment = '哑铃', primaryMuscles = [], secondaryMuscles = [], bodyMuscleIds = { primary: [], secondary: [] }, tips = [], metricType = 'weight_reps', mediaThumb = '', mediaAnim = '' }) {
    const customs = storageRepo.getCustomExercises()
    const item = {
        id: `custom_${Date.now()}`,
        seq: 0,
        name: name.trim(),
        nameEn: '',
        pinyin: name.trim().toLowerCase(),
        bodyPart,
        equipment,
        primaryMuscles: primaryMuscles.length ? primaryMuscles : [`${bodyPart}肌群`],
        secondaryMuscles,
        bodyMuscleIds,
        tips: tips.length ? tips : ['保持核心收紧，控制动作离心节奏。'],
        mistakes: [],
        metricType,
        isCustom: true,
        media: {
            thumb: mediaThumb,
            anim: mediaAnim,
            matchType: mediaAnim ? 'custom' : 'none',
        },
    }
    customs.unshift(item)
    storageRepo.saveCustomExercises(customs)
    return item
}
