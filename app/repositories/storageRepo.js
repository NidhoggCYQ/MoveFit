// 统一本地离线数据访问层（Repository 抽象）
// 三端通用（HarmonyOS NEXT / Android / iOS / H5），后续可按需无缝切换至原生 SQLite
const PREFIX = 'movefit_v1_'

const KEYS = {
    SETTINGS: `${PREFIX}settings`,
    TEMPLATES: `${PREFIX}templates`,
    CUSTOM_EXERCISES: `${PREFIX}custom_exercises`,
    FAVORITES: `${PREFIX}favorites`,
    ACTIVE_WORKOUT: `${PREFIX}active_workout`,
    SESSION_INDEX: `${PREFIX}session_months`,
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

export const storageRepo = {
    getSettings() {
        return readJson(KEYS.SETTINGS, {
            unit: 'kg',
            defaultRestSec: 90,
            vibrateOnRestEnd: true,
            theme: 'dark-gold',
        })
    },
    saveSettings(settings) {
        writeJson(KEYS.SETTINGS, settings)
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

    // 训练历史按自然月分片存储，避免单 Key 体积过大，多年记录仍毫秒级读写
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

    // 全量 JSON 备份导出 / 导入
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
        }, null, 2)
    },
    importBackupJson(jsonText) {
        const data = JSON.parse(jsonText)
        if (!data || data.app !== 'MoveFit') {
            throw new Error('备份文件格式不匹配')
        }
        if (data.settings) this.saveSettings(data.settings)
        if (Array.isArray(data.templates)) this.saveTemplates(data.templates)
        if (Array.isArray(data.customExercises)) this.saveCustomExercises(data.customExercises)
        if (Array.isArray(data.favorites)) this.saveFavorites(data.favorites)
        if (Array.isArray(data.sessions)) {
            data.sessions.forEach((s) => this.saveSession(s))
        }
        return true
    },

    // M1 POC 压测：模拟 10,000 条训练组写入与读取耗时
    runBenchmark(count = 10000) {
        const mockSets = []
        for (let i = 0; i < count; i++) {
            mockSets.push({
                id: `s_${i}`,
                ex: i % 607,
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
        return {
            count: loaded.length,
            writeMs: t1 - t0,
            readMs: t2 - t1,
            approxKB,
        }
    },
    checkPersistedBench() {
        const loaded = readJson(KEYS.POC_BENCH, [])
        return Array.isArray(loaded) ? loaded.length : 0
    },
}
