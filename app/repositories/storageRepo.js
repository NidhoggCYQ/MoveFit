// 统一本地离线数据访问层（Repository 抽象）
// 三端通用（HarmonyOS NEXT / Android / iOS / H5）
// 安全红线：公共默认配置严禁内置任何个人隐私数据；用户 AI API Key 仅存本机，默认不随普通 JSON 备份导出
const PREFIX = 'movefit_v1_'

const KEYS = {
    SETTINGS: `${PREFIX}settings`,
    TEMPLATES: `${PREFIX}templates`,
    CUSTOM_EXERCISES: `${PREFIX}custom_exercises`,
    FAVORITES: `${PREFIX}favorites`,
    ACTIVE_WORKOUT: `${PREFIX}active_workout`,
    SESSION_INDEX: `${PREFIX}session_months`,
    WEIGHTS: `${PREFIX}weights`,
    BODY_PROFILE: `${PREFIX}body_profile`,
    DIET_INDEX: `${PREFIX}diet_months`,
    AI_CONFIG: `${PREFIX}ai_config`,
    AUTO_FINISH_NOTICE: `${PREFIX}autofinish_notice`,
    TEMPLATE_MIGRATION: `${PREFIX}tpl_schema_ver`,
    POC_BENCH: `${PREFIX}poc_bench`,
}

function readJson(key, fallback) {
    try {
        const raw = uni.getStorageSync(key)
        if (raw === '' || raw === null || raw === undefined) return fallback
        return typeof raw === 'string' ? JSON.parse(raw) : raw
    } catch (err) {
        console.error('[StorageRepo] 读取失败:', key, err)
        return fallback
    }
}

function writeJson(key, value) {
    uni.setStorageSync(key, JSON.stringify(value))
}

export const DEFAULT_SETTINGS = {
    unit: 'kg',
    defaultRestSec: 90,
    vibrateOnRestEnd: true,
    autoFinishIdleMin: 60, // 无操作超时自动结束（分钟），0 表示关闭
    maxWorkoutMin: 180,    // 单次训练总时长安全封顶（分钟）
    theme: 'dark-gold',
}

// 公共干净默认档案（所有公开安装包与 PWA 均为通用空态，不预置任何个人数据）
export const DEFAULT_BODY_PROFILE = {
    gender: 'male',
    age: 0,
    heightCm: 0,
    targetWeightKg: 0,
    goal: 'fat_loss',       // fat_loss | muscle_gain | recomp
    weeklyStrengthDays: 4,
    weeklyCardioTarget: 3,
    proteinPerKg: 1.8,
    carbPerKg: 2.8,
    fatPerKg: 0.75,
    customKcal: 0,          // >0 时优先使用用户/AI 指定的每日热量目标
    notes: '',
    aiPlanSummary: '',
}

export const DEFAULT_AI_CONFIG = {
    activeVisionProvider: 'aliyun',
    activeTextProvider: 'aliyun',
    providers: {
        aliyun: {
            apiKey: '',
            baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
            visionModel: 'qwen3.7-plus',
            textModel: 'qwen4-max',
            cachedModels: [],
        },
        deepseek: {
            apiKey: '',
            baseUrl: 'https://api.deepseek.com/v1',
            visionModel: 'deepseek-flash',
            textModel: 'deepseek-v4-pro',
            cachedModels: [],
        },
    },
}

export const storageRepo = {
    getSettings() {
        return { ...DEFAULT_SETTINGS, ...readJson(KEYS.SETTINGS, {}) }
    },
    saveSettings(settings) {
        writeJson(KEYS.SETTINGS, { ...DEFAULT_SETTINGS, ...settings })
    },

    getTemplateSchemaVer() {
        return Number(readJson(KEYS.TEMPLATE_MIGRATION, 0)) || 0
    },
    setTemplateSchemaVer(ver) {
        writeJson(KEYS.TEMPLATE_MIGRATION, Number(ver) || 0)
    },

    getTemplates() {
        return readJson(KEYS.TEMPLATES, [])
    },
    saveTemplates(list) {
        writeJson(KEYS.TEMPLATES, list)
    },

    getCustomExercises() {
        return readJson(KEYS.CUSTOM_EXERCISES, [])
    },
    saveCustomExercises(list) {
        writeJson(KEYS.CUSTOM_EXERCISES, list)
    },

    getFavorites() {
        return readJson(KEYS.FAVORITES, [])
    },
    saveFavorites(ids) {
        writeJson(KEYS.FAVORITES, ids)
    },

    getActiveWorkout() {
        return readJson(KEYS.ACTIVE_WORKOUT, null)
    },
    saveActiveWorkout(session) {
        if (!session) {
            uni.removeStorageSync(KEYS.ACTIVE_WORKOUT)
        } else {
            writeJson(KEYS.ACTIVE_WORKOUT, session)
        }
    },

    getAutoFinishNotice() {
        return readJson(KEYS.AUTO_FINISH_NOTICE, null)
    },
    setAutoFinishNotice(notice) {
        if (!notice) {
            uni.removeStorageSync(KEYS.AUTO_FINISH_NOTICE)
        } else {
            writeJson(KEYS.AUTO_FINISH_NOTICE, notice)
        }
    },

    // 训练历史按自然月分片存储，多年记录仍毫秒级读写
    getSessionsByMonth(ym) {
        return readJson(`${PREFIX}sessions_${ym}`, [])
    },
    saveSession(session) {
        const ym = (session.date || '').slice(0, 7) || '2026-12'
        const months = readJson(KEYS.SESSION_INDEX, [])
        if (!months.includes(ym)) {
            months.push(ym)
            months.sort()
            writeJson(KEYS.SESSION_INDEX, months)
        }
        const list = this.getSessionsByMonth(ym)
        const idx = list.findIndex((s) => s.id === session.id)
        if (idx >= 0) list[idx] = session
        else list.unshift(session)
        writeJson(`${PREFIX}sessions_${ym}`, list)
    },
    getAllSessions() {
        const months = readJson(KEYS.SESSION_INDEX, [])
        const all = []
        months.forEach((ym) => {
            all.push(...this.getSessionsByMonth(ym))
        })
        return all.sort((a, b) => (b.startAt || '').localeCompare(a.startAt || ''))
    },

    // ==================== 每日体重（精确到 0.01kg） ====================
    getWeights() {
        const list = readJson(KEYS.WEIGHTS, [])
        return Array.isArray(list) ? list.sort((a, b) => (a.date || '').localeCompare(b.date || '')) : []
    },
    saveWeights(list) {
        const clean = (Array.isArray(list) ? list : [])
            .filter((x) => x && /^\d{4}-\d{2}-\d{2}$/.test(x.date) && Number(x.weightKg) > 0)
            .map((x) => ({
                date: x.date,
                weightKg: Math.round(Number(x.weightKg) * 100) / 100,
                updatedAt: x.updatedAt || new Date().toISOString(),
            }))
            .sort((a, b) => a.date.localeCompare(b.date))
        writeJson(KEYS.WEIGHTS, clean)
        return clean
    },
    upsertWeight(date, weightKg) {
        const val = Math.round(Number(weightKg) * 100) / 100
        if (!Number.isFinite(val) || val <= 0 || val > 400) {
            throw new Error('请输入有效体重（kg）')
        }
        const list = this.getWeights()
        const idx = list.findIndex((x) => x.date === date)
        const item = { date, weightKg: val, updatedAt: new Date().toISOString() }
        if (idx >= 0) list[idx] = item
        else list.push(item)
        this.saveWeights(list)
        return item
    },

    // ==================== 个人身体档案与营养倍数目标 ====================
    getBodyProfile() {
        return { ...DEFAULT_BODY_PROFILE, ...readJson(KEYS.BODY_PROFILE, {}) }
    },
    saveBodyProfile(profile) {
        const merged = { ...DEFAULT_BODY_PROFILE, ...profile }
        writeJson(KEYS.BODY_PROFILE, merged)
        return merged
    },

    // ==================== 饮食打卡（按自然月分片） ====================
    getDietByMonth(ym) {
        return readJson(`${PREFIX}diet_${ym}`, [])
    },
    saveDietMeal(meal) {
        const ym = (meal.date || '').slice(0, 7) || '2026-12'
        const months = readJson(KEYS.DIET_INDEX, [])
        if (!months.includes(ym)) {
            months.push(ym)
            months.sort()
            writeJson(KEYS.DIET_INDEX, months)
        }
        const list = this.getDietByMonth(ym)
        const idx = list.findIndex((m) => m.id === meal.id)
        if (idx >= 0) list[idx] = meal
        else list.unshift(meal)
        writeJson(`${PREFIX}diet_${ym}`, list)
        return meal
    },
    deleteDietMeal(date, mealId) {
        const ym = (date || '').slice(0, 7)
        if (!ym) return
        const list = this.getDietByMonth(ym).filter((m) => m.id !== mealId)
        writeJson(`${PREFIX}diet_${ym}`, list)
    },
    getAllDietMeals() {
        const months = readJson(KEYS.DIET_INDEX, [])
        const all = []
        months.forEach((ym) => {
            all.push(...this.getDietByMonth(ym))
        })
        return all.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    },

    // ==================== 本地 AI 模型配置（仅存手机本地，不导出 Key） ====================
    getAiConfig() {
        const saved = readJson(KEYS.AI_CONFIG, null)
        if (!saved || typeof saved !== 'object') return JSON.parse(JSON.stringify(DEFAULT_AI_CONFIG))
        const legacyVisionMap = {
            'qwen-vl-plus': 'qwen3.7-plus',
            'qwen-vl-max': 'qwen4-max',
            'qwen2.5-vl-72b-instruct': 'qwen4-max',
            'qwen2.5-vl-32b-instruct': 'qwen3.7-plus',
            'qwen2.5-vl-7b-instruct': 'qwen3.8-flash',
            'qvq-max': 'qwen4-max',
        }
        const legacyTextMap = {
            'deepseek-v3': 'qwen4-max',
            'deepseek-r1': 'deepseek-v4-pro',
            'qwen-plus': 'qwen3.7-plus',
            'qwen-max': 'qwen4-max',
            'qwen-turbo': 'qwen3.8-flash',
            'qwen3-235b-a22b': 'qwen3.8-max',
            'deepseek-chat': 'deepseek-flash',
            'deepseek-reasoner': 'deepseek-v4-pro',
        }
        const rawAli = { ...DEFAULT_AI_CONFIG.providers.aliyun, ...(saved.providers?.aliyun || {}) }
        const rawDs = { ...DEFAULT_AI_CONFIG.providers.deepseek, ...(saved.providers?.deepseek || {}) }
        rawAli.visionModel = legacyVisionMap[rawAli.visionModel] || rawAli.visionModel || DEFAULT_AI_CONFIG.providers.aliyun.visionModel
        rawAli.textModel = legacyTextMap[rawAli.textModel] || rawAli.textModel || DEFAULT_AI_CONFIG.providers.aliyun.textModel
        rawDs.visionModel = legacyVisionMap[rawDs.visionModel] || rawDs.visionModel || DEFAULT_AI_CONFIG.providers.deepseek.visionModel
        rawDs.textModel = legacyTextMap[rawDs.textModel] || rawDs.textModel || DEFAULT_AI_CONFIG.providers.deepseek.textModel
        return {
            activeVisionProvider: saved.activeVisionProvider === 'deepseek' ? 'deepseek' : 'aliyun',
            activeTextProvider: saved.activeTextProvider === 'deepseek' ? 'deepseek' : 'aliyun',
            providers: {
                aliyun: rawAli,
                deepseek: rawDs,
            },
        }
    },
    saveAiConfig(cfg) {
        writeJson(KEYS.AI_CONFIG, cfg)
        return cfg
    },

    // ==================== 全量 JSON 备份导出 / 导入（兼容 v1 与 v0.4 扩展字段） ====================
    exportBackupJson() {
        return JSON.stringify({
            app: 'MoveFit',
            schemaVersion: 1,
            exportedAt: new Date().toISOString(),
            settings: this.getSettings(),
            templates: this.getTemplates(),
            customExercises: this.getCustomExercises(),
            favorites: this.getFavorites(),
            sessions: this.getAllSessions(),
            weights: this.getWeights(),
            bodyProfile: this.getBodyProfile(),
            dietMeals: this.getAllDietMeals(),
        }, null, 2)
    },
    importBackupJson(jsonText) {
        const data = JSON.parse(jsonText)
        if (!data || data.app !== 'MoveFit') {
            throw new Error('备份文件格式不匹配')
        }
        if (data.settings) this.saveSettings(data.settings)
        if (Array.isArray(data.templates)) {
            this.saveTemplates(data.templates)
            this.setTemplateSchemaVer(4)
        }
        if (Array.isArray(data.customExercises)) this.saveCustomExercises(data.customExercises)
        if (Array.isArray(data.favorites)) this.saveFavorites(data.favorites)
        if (Array.isArray(data.sessions)) {
            data.sessions.forEach((s) => this.saveSession(s))
        }
        if (Array.isArray(data.weights)) {
            const existing = this.getWeights()
            const map = new Map(existing.map((x) => [x.date, x]))
            data.weights.forEach((w) => {
                if (w && w.date && Number(w.weightKg) > 0) map.set(w.date, w)
            })
            this.saveWeights(Array.from(map.values()))
        }
        if (data.bodyProfile && typeof data.bodyProfile === 'object') {
            this.saveBodyProfile(data.bodyProfile)
        }
        if (Array.isArray(data.dietMeals)) {
            data.dietMeals.forEach((m) => {
                if (m && m.id && m.date) this.saveDietMeal(m)
            })
        }
        return true
    },

    // M1 POC 压测
    runBenchmark(count = 10000) {
        const mockSets = []
        for (let i = 0; i < count; i++) {
            mockSets.push({
                id: `s_${i}`,
                ex: i % 1002,
                w: 60 + (i % 40) * 2.5,
                r: 8 + (i % 5),
                ts: 1796000000000 + i * 1000,
            })
        }
        const t0 = Date.now()
        writeJson(KEYS.POC_BENCH, mockSets)
        const t1 = Date.now()
        const loaded = readJson(KEYS.POC_BENCH, [])
        const t2 = Date.now()
        const approxKB = Math.round(JSON.stringify(loaded).length / 1024)
        return { count: loaded.length, writeMs: t1 - t0, readMs: t2 - t1, approxKB }
    },
    checkPersistedBench() {
        const loaded = readJson(KEYS.POC_BENCH, [])
        return Array.isArray(loaded) ? loaded.length : 0
    },
}
