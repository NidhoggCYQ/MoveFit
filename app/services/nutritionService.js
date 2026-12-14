// MoveFit 每日体重记录（精确到 0.01kg）、干净饮食宏量目标计算、餐食打卡与常见健身食材速记库
import { storageRepo } from '../repositories/storageRepo.js'
import { formatDateStr } from './workoutService.js'

export const MEAL_TYPES = [
    { key: 'breakfast', label: '早餐', emoji: '🌅' },
    { key: 'lunch', label: '午餐', emoji: '☀️' },
    { key: 'dinner', label: '晚餐', emoji: '🌙' },
    { key: 'snack', label: '加餐/蛋白粉', emoji: '⚡' },
]

// 48 种国内健身房/大学食堂常见干净食材速记库（每份默认常见克重，支持一键录入与微调克重）
export const QUICK_FOOD_DB = [
    // 优质蛋白
    { id: 'f_egg', cat: '优质蛋白', name: '水煮全蛋（1个约55g）', defaultGrams: 55, per100g: { kcal: 144, protein: 12.6, carbs: 1.1, fat: 9.8 } },
    { id: 'f_eggwhite', cat: '优质蛋白', name: '鸡蛋白（1个约35g）', defaultGrams: 35, per100g: { kcal: 52, protein: 11.0, carbs: 0.7, fat: 0.2 } },
    { id: 'f_chicken_breast', cat: '优质蛋白', name: '水煮/煎鸡胸肉（熟）', defaultGrams: 150, per100g: { kcal: 165, protein: 31.0, carbs: 0, fat: 3.6 } },
    { id: 'f_chicken_thigh', cat: '优质蛋白', name: '去皮鸡腿肉（熟）', defaultGrams: 150, per100g: { kcal: 175, protein: 26.0, carbs: 0, fat: 7.5 } },
    { id: 'f_beef_lean', cat: '优质蛋白', name: '卤牛肉 / 瘦牛腱（熟）', defaultGrams: 120, per100g: { kcal: 178, protein: 28.5, carbs: 1.2, fat: 6.2 } },
    { id: 'f_beef_steak', cat: '优质蛋白', name: '嫩煎牛排（瘦）', defaultGrams: 150, per100g: { kcal: 192, protein: 26.8, carbs: 0, fat: 9.0 } },
    { id: 'f_shrimp', cat: '优质蛋白', name: '白灼虾 / 虾仁（熟）', defaultGrams: 120, per100g: { kcal: 99, protein: 21.0, carbs: 0.9, fat: 0.8 } },
    { id: 'f_basa', cat: '优质蛋白', name: '清蒸巴沙鱼 / 龙利鱼', defaultGrams: 150, per100g: { kcal: 92, protein: 17.5, carbs: 0, fat: 2.2 } },
    { id: 'f_salmon', cat: '优质蛋白', name: '煎三文鱼', defaultGrams: 120, per100g: { kcal: 206, protein: 22.0, carbs: 0, fat: 12.5 } },
    { id: 'f_pork_tender', cat: '优质蛋白', name: '猪里脊肉（瘦·熟）', defaultGrams: 120, per100g: { kcal: 155, protein: 26.0, carbs: 0, fat: 5.2 } },
    { id: 'f_tofu', cat: '优质蛋白', name: '北豆腐 / 煎豆腐', defaultGrams: 150, per100g: { kcal: 98, protein: 10.2, carbs: 2.8, fat: 4.8 } },
    { id: 'f_whey', cat: '优质蛋白', name: '乳清蛋白粉（1勺30g）', defaultGrams: 30, per100g: { kcal: 390, protein: 78.0, carbs: 8.0, fat: 4.5 } },
    { id: 'f_milk_skim', cat: '优质蛋白', name: '脱脂/低脂纯牛奶（250ml）', defaultGrams: 250, per100g: { kcal: 42, protein: 3.3, carbs: 4.9, fat: 1.0 } },
    { id: 'f_milk_whole', cat: '优质蛋白', name: '纯牛奶（250ml）', defaultGrams: 250, per100g: { kcal: 64, protein: 3.2, carbs: 4.8, fat: 3.6 } },
    { id: 'f_soymilk', cat: '优质蛋白', name: '无糖豆浆（300ml）', defaultGrams: 300, per100g: { kcal: 31, protein: 3.0, carbs: 1.5, fat: 1.5 } },
    { id: 'f_yogurt', cat: '优质蛋白', name: '无糖希腊酸奶', defaultGrams: 150, per100g: { kcal: 72, protein: 9.0, carbs: 4.0, fat: 2.0 } },

    // 优质碳水
    { id: 'f_rice', cat: '优质碳水', name: '蒸白米饭（食堂1份约200g）', defaultGrams: 200, per100g: { kcal: 116, protein: 2.6, carbs: 25.9, fat: 0.3 } },
    { id: 'f_rice_half', cat: '优质碳水', name: '半份白米饭（约120g）', defaultGrams: 120, per100g: { kcal: 116, protein: 2.6, carbs: 25.9, fat: 0.3 } },
    { id: 'f_brown_rice', cat: '优质碳水', name: '糙米/杂粮饭（熟）', defaultGrams: 180, per100g: { kcal: 111, protein: 2.6, carbs: 23.0, fat: 0.9 } },
    { id: 'f_oats', cat: '优质碳水', name: '纯燕麦片（干重）', defaultGrams: 50, per100g: { kcal: 377, protein: 13.5, carbs: 66.0, fat: 6.7 } },
    { id: 'f_sweet_potato', cat: '优质碳水', name: '蒸红薯 / 紫薯', defaultGrams: 200, per100g: { kcal: 86, protein: 1.6, carbs: 20.1, fat: 0.2 } },
    { id: 'f_corn', cat: '优质碳水', name: '水煮甜玉米（1根可食约160g）', defaultGrams: 160, per100g: { kcal: 106, protein: 3.4, carbs: 22.8, fat: 1.2 } },
    { id: 'f_ww_bread', cat: '优质碳水', name: '全麦吐司（2片约80g）', defaultGrams: 80, per100g: { kcal: 247, protein: 10.5, carbs: 43.0, fat: 3.4 } },
    { id: 'f_mantou', cat: '优质碳水', name: '杂粮馒头（1个约100g）', defaultGrams: 100, per100g: { kcal: 223, protein: 7.2, carbs: 46.0, fat: 1.1 } },
    { id: 'f_noodles', cat: '优质碳水', name: '清汤面/荞麦面（熟）', defaultGrams: 200, per100g: { kcal: 112, protein: 4.2, carbs: 23.0, fat: 0.4 } },
    { id: 'f_banana', cat: '优质碳水', name: '香蕉（练前1根约120g）', defaultGrams: 120, per100g: { kcal: 89, protein: 1.1, carbs: 22.8, fat: 0.3 } },
    { id: 'f_apple', cat: '优质碳水', name: '苹果（1个约200g）', defaultGrams: 200, per100g: { kcal: 52, protein: 0.3, carbs: 13.8, fat: 0.2 } },
    { id: 'f_potato', cat: '优质碳水', name: '蒸土豆 / 土豆泥（无油）', defaultGrams: 200, per100g: { kcal: 77, protein: 2.0, carbs: 17.5, fat: 0.1 } },

    // 蔬菜纤维
    { id: 'f_broccoli', cat: '蔬菜纤维', name: '白灼西兰花', defaultGrams: 150, per100g: { kcal: 34, protein: 2.8, carbs: 6.6, fat: 0.4 } },
    { id: 'f_greens', cat: '蔬菜纤维', name: '清炒绿叶菜（生菜/油麦/菠菜）', defaultGrams: 180, per100g: { kcal: 42, protein: 2.0, carbs: 3.8, fat: 2.4 } },
    { id: 'f_cucumber', cat: '蔬菜纤维', name: '黄瓜 / 圣女果', defaultGrams: 150, per100g: { kcal: 18, protein: 0.8, carbs: 3.6, fat: 0.2 } },
    { id: 'f_tomato_egg', cat: '蔬菜纤维', name: '食堂番茄炒蛋（少油）', defaultGrams: 180, per100g: { kcal: 96, protein: 5.5, carbs: 5.2, fat: 6.0 } },

    // 优质脂肪 & 饮品
    { id: 'f_nuts', cat: '优质脂肪', name: '原味综合坚果（一小把20g）', defaultGrams: 20, per100g: { kcal: 607, protein: 20.0, carbs: 18.0, fat: 53.0 } },
    { id: 'f_avocado', cat: '优质脂肪', name: '牛油果（半个约70g）', defaultGrams: 70, per100g: { kcal: 160, protein: 2.0, carbs: 8.5, fat: 14.7 } },
    { id: 'f_americano', cat: '干净饮品', name: '冰美式 / 黑咖啡（0卡）', defaultGrams: 350, per100g: { kcal: 2, protein: 0.1, carbs: 0.2, fat: 0 } },
    { id: 'f_zero_tea', cat: '干净饮品', name: '无糖乌龙茶 / 气泡水（0卡）', defaultGrams: 500, per100g: { kcal: 0, protein: 0, carbs: 0, fat: 0 } },
]

export function formatKg2(v) {
    const n = Number(v)
    if (!Number.isFinite(n) || n <= 0) return '—'
    return n.toFixed(2)
}

export function getWeightSummary() {
    const list = storageRepo.getWeights()
    const today = formatDateStr(new Date())
    const todayRec = list.find((x) => x.date === today) || null
    const latest = list.length > 0 ? list[list.length - 1] : null
    const prev = list.length > 1 ? list[list.length - 2] : null
    const first = list.length > 0 ? list[0] : null
    const deltaPrev = latest && prev ? Math.round((latest.weightKg - prev.weightKg) * 100) / 100 : null
    const deltaStart = latest && first && list.length > 1 ? Math.round((latest.weightKg - first.weightKg) * 100) / 100 : null
    const profile = storageRepo.getBodyProfile()
    const targetKg = Number(profile.targetWeightKg) || 0
    const toTarget = latest && targetKg > 0 ? Math.round((latest.weightKg - targetKg) * 100) / 100 : null
    return {
        today,
        todayWeightKg: todayRec ? todayRec.weightKg : null,
        latestWeightKg: latest ? latest.weightKg : null,
        latestDate: latest ? latest.date : '',
        startWeightKg: first ? first.weightKg : null,
        targetWeightKg: targetKg,
        deltaPrev,
        deltaStart,
        toTarget,
        count: list.length,
        recent14: list.slice(-14),
        all: list,
    }
}

export function recordWeight(weightKg, date = null) {
    const d = date || formatDateStr(new Date())
    return storageRepo.upsertWeight(d, weightKg)
}

/**
 * 结合当日最新体重 × 营养倍数，动态计算每日蛋白/碳水/脂肪/总热量目标
 */
export function getDailyNutritionTarget() {
    const profile = storageRepo.getBodyProfile()
    const ws = getWeightSummary()
    const hasWeight = Boolean(ws.latestWeightKg && ws.latestWeightKg > 0)
    const weightKg = hasWeight ? ws.latestWeightKg : 70
    const heightCm = Number(profile.heightCm) || 0
    const age = Number(profile.age) || 22
    const gender = profile.gender || 'male'
    const goal = profile.goal || 'fat_loss'

    const bmi = heightCm > 0 ? Math.round((weightKg / Math.pow(heightCm / 100, 2)) * 10) / 10 : 0
    const bmr = heightCm > 0
        ? Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + (gender === 'female' ? -161 : 5))
        : Math.round(weightKg * 22)

    const pMult = Number(profile.proteinPerKg) || (goal === 'fat_loss' ? 1.9 : 1.8)
    const fMult = Number(profile.fatPerKg) || 0.75
    const cMult = Number(profile.carbPerKg) || (goal === 'muscle_gain' ? 4.0 : goal === 'recomp' ? 3.2 : 2.8)

    const proteinG = Math.round(weightKg * pMult)
    const fatG = Math.round(weightKg * fMult)
    let kcal = Number(profile.customKcal) || 0
    let carbsG = Math.round(weightKg * cMult)

    if (kcal > 0) {
        // 若指定了固定总热量（如 AI 定制 2150 kcal），碳水按剩余热量精确倒推，并随体重变化联动
        carbsG = Math.max(80, Math.round((kcal - proteinG * 4 - fatG * 9) / 4))
    } else {
        kcal = proteinG * 4 + carbsG * 4 + fatG * 9
    }

    return {
        hasWeight,
        hasHeight: heightCm > 0,
        weightKg,
        heightCm,
        bmi,
        bmr,
        goal,
        kcal,
        proteinG,
        carbsG,
        fatG,
        proteinPerKg: pMult,
        carbPerKg: cMult,
        fatPerKg: fMult,
    }
}

export function scaleFoodItem(food, grams) {
    const g = Math.max(1, Math.round(Number(grams) || food.defaultGrams || 100))
    const factor = g / 100
    const p = food.per100g || food
    return {
        name: food.name,
        grams: g,
        per100g: {
            kcal: Number(p.kcal) || 0,
            protein: Number(p.protein) || 0,
            carbs: Number(p.carbs) || 0,
            fat: Number(p.fat) || 0,
        },
        kcal: Math.round((Number(p.kcal) || 0) * factor),
        protein: Math.round((Number(p.protein) || 0) * factor * 10) / 10,
        carbs: Math.round((Number(p.carbs) || 0) * factor * 10) / 10,
        fat: Math.round((Number(p.fat) || 0) * factor * 10) / 10,
    }
}

export function sumMealItems(items = []) {
    let kcal = 0
    let protein = 0
    let carbs = 0
    let fat = 0
    items.forEach((it) => {
        kcal += Number(it.kcal) || 0
        protein += Number(it.protein) || 0
        carbs += Number(it.carbs) || 0
        fat += Number(it.fat) || 0
    })
    return {
        totalKcal: Math.round(kcal),
        totalProtein: Math.round(protein * 10) / 10,
        totalCarbs: Math.round(carbs * 10) / 10,
        totalFat: Math.round(fat * 10) / 10,
    }
}

export function getDayDietSummary(date = null) {
    const ds = date || formatDateStr(new Date())
    const ym = ds.slice(0, 7)
    const meals = storageRepo.getDietByMonth(ym).filter((m) => m.date === ds)
    let kcal = 0
    let protein = 0
    let carbs = 0
    let fat = 0
    meals.forEach((m) => {
        kcal += Number(m.totalKcal) || 0
        protein += Number(m.totalProtein) || 0
        carbs += Number(m.totalCarbs) || 0
        fat += Number(m.totalFat) || 0
    })
    const target = getDailyNutritionTarget()
    return {
        date: ds,
        meals,
        consumed: {
            kcal: Math.round(kcal),
            protein: Math.round(protein * 10) / 10,
            carbs: Math.round(carbs * 10) / 10,
            fat: Math.round(fat * 10) / 10,
        },
        target,
        remainingKcal: Math.round(target.kcal - kcal),
    }
}

export function addDietMeal({ date, mealType = 'lunch', items = [], comment = '', source = 'manual' }) {
    const ds = date || formatDateStr(new Date())
    const sums = sumMealItems(items)
    const meal = {
        id: `meal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        date: ds,
        mealType,
        items,
        ...sums,
        comment: comment || '',
        source,
        createdAt: new Date().toISOString(),
    }
    return storageRepo.saveDietMeal(meal)
}

export function removeDietMeal(date, mealId) {
    storageRepo.deleteDietMeal(date, mealId)
}
