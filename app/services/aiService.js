// MoveFit 跨平台国内 AI 引擎（纯本地直连 BYOK，支持阿里云百炼 DashScope + DeepSeek 官方）
// 特性：用户输入 1 个厂商 API Key 即可拉取并手动选择该厂商下全部模型；Key 仅存手机本地，不经第三方中转
import { storageRepo } from '../repositories/storageRepo.js'
import { findExerciseIdByName, getAllExercises, getExerciseById } from './exerciseService.js'

export const AI_PROVIDERS = {
    aliyun: {
        id: 'aliyun',
        name: '阿里云百炼（通义 Qwen4 / Qwen3.8）',
        shortName: '阿里云百炼',
        baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
        supportsVision: true,
        supportsText: true,
        keyPlaceholder: '输入阿里云百炼 API Key（sk-...）',
        guideText: '通义 Qwen4 / Qwen3.8 / Qwen3.7 全系原生多模态，1 个 Key 通吃拍照识餐、定制训练计划与 3D 肌群短板分析。',
        presetVisionModels: [
            { id: 'qwen4-max', label: 'qwen4-max（最新最强 · 原生多模态旗舰）' },
            { id: 'qwen3.8-max', label: 'qwen3.8-max（次旗舰 · 复杂中餐精准识别）' },
            { id: 'qwen3.7-plus', label: 'qwen3.7-plus（推荐 · 均衡主力高性价比）' },
            { id: 'qwen3.8-flash', label: 'qwen3.8-flash（轻快省钱 · 日常极速识餐）' },
        ],
        presetTextModels: [
            { id: 'qwen4-max', label: 'qwen4-max（最新最强 · 深度推理旗舰）' },
            { id: 'qwen3.8-max', label: 'qwen3.8-max（次旗舰 · 长程训练规划强）' },
            { id: 'qwen3.7-plus', label: 'qwen3.7-plus（均衡主力 · 稳定高性价比）' },
            { id: 'qwen3.8-flash', label: 'qwen3.8-flash（轻快省钱 · 秒出结果）' },
            { id: 'deepseek-v4-pro', label: 'deepseek-v4-pro（百炼托管 DeepSeek 旗舰）' },
        ],
    },
    deepseek: {
        id: 'deepseek',
        name: 'DeepSeek 官方（V4 旗舰 / V4.1-Flash）',
        shortName: 'DeepSeek',
        baseUrl: 'https://api.deepseek.com/v1',
        supportsVision: true,
        supportsText: true,
        keyPlaceholder: '输入 DeepSeek 官方 API Key（sk-...）',
        guideText: 'DeepSeek 最新 V4-Pro 与 V4.1-Flash 均已支持原生多模态与深度推理，1 个 Key 即可搞定拍照识餐、定制计划与短板诊断。',
        presetVisionModels: [
            { id: 'deepseek-v4-pro', label: 'deepseek-v4-pro（最新最强 · 旗舰多模态推理）' },
            { id: 'deepseek-flash', label: 'deepseek-flash（推荐 · V4.1-Flash 极速省钱）' },
        ],
        presetTextModels: [
            { id: 'deepseek-v4-pro', label: 'deepseek-v4-pro（最新最强 · 旗舰深度推理）' },
            { id: 'deepseek-flash', label: 'deepseek-flash（轻快高性价比 · V4.1-Flash）' },
        ],
    },
}

export function isLegacyOrNonChatModelId(modelId = '') {
    const id = String(modelId || '').toLowerCase()
    return /(embedding|rerank|tts|asr|audio|wanx|flux|paraformer|cosyvoice|sambert|wordart|facechain|ocr|mt-|qwen1\.|qwen-1\.|qwen2\.|qwen2-|qwen-turbo|qwen-long|qwen-vl-v1|qwen-vl-chat|qvq-72b|deepseek-v2|deepseek-v3($|-)|deepseek-r1|deepseek-chat|deepseek-reasoner|deepseek-coder|llama|baichuan|chatglm|yi-|mistral|distill|0\.5b|1\.5b|3b|7b|8b)/i.test(id)
}

export function isVisionModelId(modelId = '') {
    return /(qwen4|qwen3\.8|qwen3\.7|qwen3-vl|deepseek-v4|deepseek-flash|vl|vision|omni|multimodal)/i.test(String(modelId || ''))
}

export function getAiConfig() {
    return storageRepo.getAiConfig()
}

export function saveAiConfig(cfg) {
    return storageRepo.saveAiConfig(cfg)
}

export function getProviderModelsList(providerId, type = 'text') {
    const meta = AI_PROVIDERS[providerId]
    if (!meta) return []
    const cfg = getAiConfig()
    const cached = Array.isArray(cfg.providers?.[providerId]?.cachedModels)
        ? cfg.providers[providerId].cachedModels
        : []
    const presets = type === 'vision' ? meta.presetVisionModels : meta.presetTextModels
    const map = new Map()
    presets.forEach((p) => map.set(p.id, p.label))

    cached.forEach((id) => {
        if (!id || map.has(id) || isLegacyOrNonChatModelId(id)) return
        if (type === 'vision') {
            if (isVisionModelId(id)) map.set(id, `${id}（线上最新 · 多模态）`)
        } else {
            map.set(id, `${id}（线上最新）`)
        }
    })

    return Array.from(map.entries()).map(([id, label]) => ({ id, label }))
}

function httpRequest({ url, method = 'GET', headers = {}, data = undefined, timeout = 65000 }) {
    return new Promise((resolve, reject) => {
        uni.request({
            url,
            method,
            header: headers,
            data,
            timeout,
            dataType: 'json',
            success: (res) => {
                if (res.statusCode >= 200 && res.statusCode < 300) {
                    resolve(res.data)
                } else {
                    const errMsg = res.data?.error?.message || res.data?.message || `HTTP ${res.statusCode}`
                    reject(new Error(errMsg))
                }
            },
            fail: (err) => {
                reject(new Error(err?.errMsg || '网络请求失败，请检查网络连接或 API Key'))
            },
        })
    })
}

/**
 * 输入 API Key 后，拉取该厂商账号下的全部可用模型列表
 */
export async function fetchProviderModels(providerId, customApiKey = '') {
    const meta = AI_PROVIDERS[providerId]
    if (!meta) throw new Error('不支持的厂商')
    const cfg = getAiConfig()
    const apiKey = (customApiKey || cfg.providers?.[providerId]?.apiKey || '').trim()
    if (!apiKey) throw new Error(`请先输入 ${meta.shortName} 的 API Key`)

    const res = await httpRequest({
        url: `${meta.baseUrl}/models`,
        method: 'GET',
        headers: {
            Authorization: `Bearer ${apiKey}`,
        },
        timeout: 20000,
    })

    const rawIds = Array.isArray(res?.data)
        ? res.data.map((m) => String(m.id || '').trim()).filter((id) => id && !isLegacyOrNonChatModelId(id))
        : []
    rawIds.sort()
    cfg.providers[providerId].apiKey = apiKey
    cfg.providers[providerId].cachedModels = rawIds
    saveAiConfig(cfg)

    return {
        total: rawIds.length,
        visionModels: getProviderModelsList(providerId, 'vision'),
        textModels: getProviderModelsList(providerId, 'text'),
        rawIds,
    }
}

function extractJsonFromText(rawText) {
    let txt = String(rawText || '').trim()
    // 清除 DeepSeek-R1 等模型的 <think>...</think> 思维链段落
    txt = txt.replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
    // 优先提取 ```json ... ``` 代码块
    const fence = txt.match(/```(?:json)?\s*([\s\S]*?)```/i)
    if (fence && fence[1]) txt = fence[1].trim()
    const firstBrace = txt.indexOf('{')
    const lastBrace = txt.lastIndexOf('}')
    if (firstBrace >= 0 && lastBrace > firstBrace) {
        txt = txt.slice(firstBrace, lastBrace + 1)
    }
    return JSON.parse(txt)
}

async function callChatCompletion({ providerId, model, messages, maxTokens = 2200, temperature = 0.35 }) {
    const meta = AI_PROVIDERS[providerId]
    const cfg = getAiConfig()
    const apiKey = (cfg.providers?.[providerId]?.apiKey || '').trim()
    if (!meta || !apiKey) {
        throw new Error(`尚未配置 ${meta?.shortName || providerId} API Key，请先在「AI 模型设置」中填写`)
    }
    const body = {
        model,
        messages,
        max_tokens: maxTokens,
    }
    // deepseek-reasoner / qvq-max 不建议传 temperature，避免部分端点拒绝
    if (!/(reasoner|r1|qvq)/i.test(model)) {
        body.temperature = temperature
    }

    const res = await httpRequest({
        url: `${meta.baseUrl}/chat/completions`,
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
        },
        data: body,
        timeout: 90000,
    })

    const content = res?.choices?.[0]?.message?.content
    if (!content) throw new Error('模型未返回有效内容，请更换模型或重试')
    return Array.isArray(content)
        ? content.map((c) => c?.text || '').join('\n')
        : String(content)
}

export function getActiveVisionEndpoint() {
    const cfg = getAiConfig()
    const pref = cfg.activeVisionProvider || 'aliyun'
    if (pref === 'deepseek' && (cfg.providers?.deepseek?.apiKey || '').trim()) {
        return {
            providerId: 'deepseek',
            providerName: AI_PROVIDERS.deepseek.shortName,
            model: cfg.providers.deepseek.visionModel || 'deepseek-flash',
            ready: true,
        }
    }
    if ((cfg.providers?.aliyun?.apiKey || '').trim()) {
        return {
            providerId: 'aliyun',
            providerName: AI_PROVIDERS.aliyun.shortName,
            model: cfg.providers.aliyun.visionModel || 'qwen3.7-plus',
            ready: true,
        }
    }
    if ((cfg.providers?.deepseek?.apiKey || '').trim()) {
        return {
            providerId: 'deepseek',
            providerName: AI_PROVIDERS.deepseek.shortName,
            model: cfg.providers.deepseek.visionModel || 'deepseek-flash',
            ready: true,
        }
    }
    return {
        providerId: pref,
        providerName: AI_PROVIDERS[pref]?.shortName || '阿里云百炼',
        model: pref === 'deepseek' ? 'deepseek-flash' : 'qwen3.7-plus',
        ready: false,
    }
}

export function getActiveTextEndpoint() {
    const cfg = getAiConfig()
    const pref = cfg.activeTextProvider || 'aliyun'
    if (pref === 'deepseek' && (cfg.providers?.deepseek?.apiKey || '').trim()) {
        return {
            providerId: 'deepseek',
            providerName: AI_PROVIDERS.deepseek.shortName,
            model: cfg.providers.deepseek.textModel || 'deepseek-v4-pro',
            ready: true,
        }
    }
    if ((cfg.providers?.aliyun?.apiKey || '').trim()) {
        return {
            providerId: 'aliyun',
            providerName: AI_PROVIDERS.aliyun.shortName,
            model: cfg.providers.aliyun.textModel || 'qwen4-max',
            ready: true,
        }
    }
    if ((cfg.providers?.deepseek?.apiKey || '').trim()) {
        return {
            providerId: 'deepseek',
            providerName: AI_PROVIDERS.deepseek.shortName,
            model: cfg.providers.deepseek.textModel || 'deepseek-v4-pro',
            ready: true,
        }
    }
    return {
        providerId: pref,
        providerName: AI_PROVIDERS[pref]?.shortName || '阿里云百炼',
        model: pref === 'deepseek' ? 'deepseek-v4-pro' : 'qwen4-max',
        ready: false,
    }
}

/**
 * 功能 1：AI 拍照识别饮食（碳水 / 蛋白质 / 脂肪 / 热量 + 克重可调）
 */
export async function analyzeMealPhoto({ imageBase64, mimeType = 'image/jpeg', mealLabel = '午餐', extraHint = '' }) {
    const ep = getActiveVisionEndpoint()
    if (!ep.ready) {
        throw new Error('拍照识餐需要视觉模型，请先在「AI 模型设置」填入阿里云百炼（Qwen4 / Qwen3.7-Plus）或 DeepSeek（V4-Pro / Flash）API Key')
    }
    const cleanB64 = String(imageBase64 || '').replace(/^data:image\/[a-zA-Z+]+;base64,/, '')
    if (!cleanB64) throw new Error('图片读取失败，请重新拍照或从相册选择')

    const prompt = `你是一位严谨的中国注册运动营养师。请仔细识别这张「${mealLabel}」食物照片中的每一种食物及其近似分量（克），特别注意中餐食堂菜肴的烹调用油估算。${extraHint ? `用户补充说明：${extraHint}。` : ''}
必须严格只输出纯 JSON（不要任何解释文字），结构如下：
{
  "items": [
    { "name": "食物中文名", "grams": 150, "kcal": 240, "protein": 28.5, "carbs": 5.0, "fat": 6.2 }
  ],
  "cleanScore": 8,
  "comment": "30字以内干净饮食简评（是否高油高糖、蛋白是否够）",
  "suggestion": "一句实用优化建议"
}`

    const text = await callChatCompletion({
        providerId: ep.providerId,
        model: ep.model,
        maxTokens: 1200,
        messages: [
            {
                role: 'user',
                content: [
                    { type: 'image_url', image_url: { url: `data:${mimeType};base64,${cleanB64}` } },
                    { type: 'text', text: prompt },
                ],
            },
        ],
    })

    const parsed = extractJsonFromText(text)
    const rawItems = Array.isArray(parsed?.items) ? parsed.items : []
    if (rawItems.length === 0) throw new Error('未识别到明确食物，请换一张清晰照片重试')

    const items = rawItems.map((it) => {
        const grams = Math.max(10, Math.round(Number(it.grams) || 100))
        const kcal = Math.max(0, Math.round(Number(it.kcal) || 0))
        const protein = Math.max(0, Math.round((Number(it.protein) || 0) * 10) / 10)
        const carbs = Math.max(0, Math.round((Number(it.carbs) || 0) * 10) / 10)
        const fat = Math.max(0, Math.round((Number(it.fat) || 0) * 10) / 10)
        const ratio = 100 / grams
        return {
            name: String(it.name || '未知食物').slice(0, 30),
            grams,
            kcal,
            protein,
            carbs,
            fat,
            per100g: {
                kcal: Math.round(kcal * ratio * 10) / 10,
                protein: Math.round(protein * ratio * 100) / 100,
                carbs: Math.round(carbs * ratio * 100) / 100,
                fat: Math.round(fat * ratio * 100) / 100,
            },
        }
    })

    return {
        modelUsed: `${AI_PROVIDERS[ep.providerId].shortName} · ${ep.model}`,
        items,
        cleanScore: Math.max(1, Math.min(10, Math.round(Number(parsed.cleanScore) || 7))),
        comment: String(parsed.comment || '识别完成，可微调克重后保存。'),
        suggestion: String(parsed.suggestion || ''),
    }
}

/**
 * 构建精选动作池摘要喂给 AI，确保生成的训练计划 100% 匹配 MoveFit 真实动作库 ID
 */
function buildExerciseCatalogForAi() {
    const preferredNames = [
        // 胸
        '杠铃卧推', '上斜杠铃卧推', '上斜哑铃卧推', '哑铃卧推', '悍马机推胸', '上斜悍马机推胸', '器械推胸', '蝴蝶机飞鸟', '龙门架高位夹胸（练下胸）', '龙门架中位夹胸（练中胸）', '龙门架低位夹胸（练上胸）', '双杠臂屈伸', '史密斯机卧推', '上斜史密斯机卧推',
        // 背
        '引体向上', '引体向上（辅助）', '宽距高位下拉', 'MAG 宽握对握高位下拉', 'MAG 中窄距对握高位下拉', '对握高位下拉', '杠铃划船', '坐姿划船', '器械坐姿划船', '固定器械窄距坐姿划船', '胸托T杠划船（固定器械）', '单臂哑铃俯身划船', '绳索直臂下压', '龙门架麻绳直臂下压', '杠铃耸肩', '山羊挺身',
        // 肩
        '哑铃推肩', '固定器械坐姿推肩机', '悍马机坐姿推举', '阿诺德推肩', '侧平举', '龙门架单臂侧平举', '器械侧平举', '蝴蝶机反向飞鸟', '反向蝴蝶机对握后束飞鸟', '龙门架站姿绳索面拉', '哑铃俯身飞鸟',
        // 腿 & 臀
        '杠铃深蹲', '哈克机深蹲', '器械倒蹬', '45度倒蹬机腿举（标准）', '坐姿腿屈伸', '坐姿腿弯举', '腿弯举', '杠铃罗马尼亚硬拉', '哑铃保加利亚蹲', '杠铃臀推（Hip Thrust）', '固定器械坐姿髋外展（练臀中肌）', '坐姿髋内收', '固定器械站姿提踵机', '固定器械坐姿提踵机',
        // 手臂 & 核心
        'EZ曲杆杠铃弯举', 'EZ曲杆牧师凳弯举', '哑铃锤式弯举', '固定器械坐姿二头弯举机', '龙门架麻绳三头下压', '龙门架V杆三头下压', '绳索过头三头臂屈伸', 'EZ曲杆仰卧臂屈伸（碎颅者）', '龙门架跪姿绳索卷腹', '悬垂举腿', '跪姿健腹轮（腹肌轮）', '平板支撑（标准支撑）', '龙门架绳索伐木（Woodchopper）',
        // 有氧
        '跑步机爬坡走', '爬坡机 / 登山机（StairMaster）', '跑步机跑步', '椭圆机训练', '动感单车骑行', '划船机有氧',
    ]
    const all = getAllExercises()
    const picked = []
    const seen = new Set()
    preferredNames.forEach((n) => {
        const hit = all.find((e) => e.name === n) || all.find((e) => (e.name || '').includes(n))
        if (hit && !seen.has(hit.id)) {
            seen.add(hit.id)
            picked.push(`${hit.id}:${hit.name}[${hit.bodyPart}/${hit.equipment}]`)
        }
    })
    return picked.join('\n')
}

/**
 * 功能 2：AI 根据用户的身高、体重、目标与生活习惯定制专属训练计划与干净饮食方案
 */
export async function generatePersonalizedPlan({
    gender = 'male',
    age = 22,
    heightCm = 175,
    weightKg = 70,
    targetWeightKg = 68,
    goal = 'fat_loss',
    weeklyStrengthDays = 4,
    weeklyCardioTarget = 3,
    notes = '',
}) {
    const ep = getActiveTextEndpoint()
    if (!ep.ready) {
        throw new Error('请先在「AI 模型设置」填入阿里云百炼或 DeepSeek API Key')
    }

    const goalText = goal === 'muscle_gain' ? '增肌增重' : goal === 'recomp' ? '减脂塑形/同步增肌' : '科学减脂塑形（保肌刷脂）'
    const catalog = buildExerciseCatalogForAi()

    const prompt = `你是一位资深 NSCA 力量体能教练兼运动营养师。请根据以下用户档案，定制一套科学、可直接落地的「胸 / 背 / 肩 / 腿」四大分化训练计划（有氧融入力量日末尾，不单拆孤立有氧日）以及每日干净饮食定量目标。

【用户档案】
- 性别：${gender === 'female' ? '女' : '男'}，年龄：${age} 岁
- 身高：${heightCm} cm，当前体重：${weightKg} kg${targetWeightKg ? `，目标体重：${targetWeightKg} kg` : ''}
- 核心目标：${goalText}
- 每周力量天数：${weeklyStrengthDays} 天，每周有氧目标：${weeklyCardioTarget} 次
- 个人体质/习惯补充：${notes || '无特殊限制，商用健身房器械齐全'}

【可选真实动作库（请严格从以下 ID 中挑选，每个分化 5-6 个力量动作，并挑选 ${weeklyCardioTarget >= 2 ? '2' : '1'} 个非腿日末尾附带 1 个有氧动作）】
${catalog}

请严格只输出纯 JSON，不要任何多余文本：
{
  "summary": "60字以内专属体质分析与训练饮食总战略",
  "nutrition": {
    "kcal": 2100,
    "proteinPerKg": 1.9,
    "carbPerKg": 2.8,
    "fatPerKg": 0.75,
    "waterLiters": 2.8,
    "dietRules": ["规则1", "规则2", "规则3"]
  },
  "weeklySchedule": [
    { "day": "周一", "plan": "练胸日 + 爬坡有氧25m" },
    { "day": "周二", "plan": "练背日" },
    { "day": "周三", "plan": "休息恢复" },
    { "day": "周四", "plan": "练肩日 + 爬坡有氧25m" },
    { "day": "周五", "plan": "练腿日" },
    { "day": "周六", "plan": "弱项补强或有氧30m" },
    { "day": "周日", "plan": "休息恢复" }
  ],
  "templates": [
    {
      "id": "tpl_chest",
      "heroChar": "胸",
      "name": "练胸日",
      "subtitle": "简短副标题",
      "bodyPart": "胸",
      "includeCardio": true,
      "items": [
        { "exerciseId": "ex_001", "setsCount": 4, "weight": 50, "reps": 8, "restSec": 90 }
      ]
    },
    { "id": "tpl_back", "heroChar": "背", "name": "练背日", "subtitle": "...", "bodyPart": "背", "includeCardio": false, "items": [] },
    { "id": "tpl_shoulder", "heroChar": "肩", "name": "练肩日", "subtitle": "...", "bodyPart": "肩", "includeCardio": true, "items": [] },
    { "id": "tpl_legs", "heroChar": "腿", "name": "练腿日", "subtitle": "...", "bodyPart": "腿", "includeCardio": false, "items": [] }
  ]
}`

    const text = await callChatCompletion({
        providerId: ep.providerId,
        model: ep.model,
        maxTokens: 2800,
        messages: [{ role: 'user', content: prompt }],
    })

    const parsed = extractJsonFromText(text)
    if (!parsed || !Array.isArray(parsed.templates) || parsed.templates.length === 0) {
        throw new Error('AI 返回的方案格式不完整，请重试一次')
    }

    // 校验并规整模板中的每个动作 ID，100% 防止幻觉 ID
    const cleanTemplates = parsed.templates.map((tpl, idx) => {
        const fallbackIds = ['tpl_chest', 'tpl_back', 'tpl_shoulder', 'tpl_legs']
        const fallbackChars = ['胸', '背', '肩', '腿']
        const fallbackNames = ['练胸日', '练背日', '练肩日', '练腿日']
        const cleanItems = []
        ;(tpl.items || []).forEach((it) => {
            let ex = getExerciseById(it.exerciseId)
            if (!ex && it.name) {
                ex = getExerciseById(findExerciseIdByName(it.name, ''))
            }
            if (!ex) return
            const isTime = ex.metricType === 'time' || ex.bodyPart === '有氧'
            const cnt = isTime ? 1 : Math.max(2, Math.min(6, Math.round(Number(it.setsCount) || 4)))
            const w = Math.max(0, Math.round((Number(it.weight) || (isTime ? 12 : 20)) * 2) / 2)
            const r = Math.max(1, Math.round(Number(it.reps) || (isTime ? 25 : 10)))
            const sets = Array.from({ length: cnt }, () => ({ weight: w, reps: r }))
            cleanItems.push({
                exerciseId: ex.id,
                restSec: Math.max(45, Math.min(180, Math.round(Number(it.restSec) || 90))),
                sets,
                isIntegratedCardio: ex.bodyPart === '有氧',
            })
        })
        return {
            id: tpl.id || fallbackIds[idx] || `tpl_ai_${idx}`,
            heroChar: String(tpl.heroChar || fallbackChars[idx] || '训').slice(0, 1),
            name: String(tpl.name || fallbackNames[idx] || '定制训练'),
            subtitle: String(tpl.subtitle || 'AI 个性化定制分化'),
            bodyPart: String(tpl.bodyPart || fallbackChars[idx] || '胸'),
            includeCardio: Boolean(tpl.includeCardio || cleanItems.some((x) => x.isIntegratedCardio)),
            items: cleanItems,
        }
    }).filter((t) => t.items.length > 0)

    const nut = parsed.nutrition || {}
    return {
        modelUsed: `${AI_PROVIDERS[ep.providerId].shortName} · ${ep.model}`,
        summary: String(parsed.summary || '已根据你的身体数据定制完成。'),
        nutrition: {
            kcal: Math.max(1200, Math.min(4500, Math.round(Number(nut.kcal) || 2100))),
            proteinPerKg: Math.max(1.2, Math.min(2.6, Number(nut.proteinPerKg) || 1.8)),
            carbPerKg: Math.max(1.2, Math.min(6.0, Number(nut.carbPerKg) || 2.8)),
            fatPerKg: Math.max(0.5, Math.min(1.4, Number(nut.fatPerKg) || 0.75)),
            waterLiters: Number(nut.waterLiters) || 2.5,
            dietRules: Array.isArray(nut.dietRules) ? nut.dietRules.slice(0, 5) : [],
        },
        weeklySchedule: Array.isArray(parsed.weeklySchedule) ? parsed.weeklySchedule : [],
        templates: cleanTemplates,
    }
}

/**
 * 功能 3：AI 分析 360° 3D 肌肉热力图短板（找出欠练肌群、拮抗失衡与具体补强动作）
 */
export async function analyzeMuscleShortcomings({ modeLabel, report, weekOverview, profile }) {
    const ep = getActiveTextEndpoint()
    if (!ep.ready) {
        throw new Error('请先在「AI 模型设置」填入阿里云百炼或 DeepSeek API Key')
    }

    const zoneLines = (report?.zones || [])
        .map((z) => `- ${z.name}（${z.bodyPart}）：有效 ${z.sets} 组 / 推荐 ${z.targetSets} 组（达成 ${z.pct}%，状态：${z.levelLabel}）`)
        .join('\n')

    const prompt = `你是一位专业的健身形体评估与力量训练教练。以下是用户「${modeLabel}」的全身 21 个解剖肌群热力分布数据（练得越多越红，0 组表示完全未练到）：

【全身肌群训练覆盖】
${zoneLines}

【训练概况】
- 已点亮肌群：${report?.trainedCount || 0} / ${report?.totalZones || 21} 个
- 本周有氧完成：${weekOverview?.cardioCount || 0} / ${weekOverview?.cardioTarget || 3} 次（共 ${weekOverview?.totalCardioMin || 0} 分钟）
- 用户目标：${profile?.goal === 'muscle_gain' ? '增肌' : profile?.goal === 'recomp' ? '塑形' : '减脂塑形'}

请从**前后链平衡、推拉比例、被遗忘的小肌群（如肩后束/竖脊肌/臀中肌/小腿/核心腹斜）、有氧达标度**四个维度做精准诊断，严格只输出纯 JSON：
{
  "score": 78,
  "headline": "25字以内犀利总评",
  "strongAreas": ["优势1", "优势2"],
  "weakAreas": [
    { "muscle": "欠练肌群名称", "issue": "为什么缺失/有何体态或瓶颈风险（25字内）", "fixExercise": "推荐补强的标准中文动作名", "setsTip": "建议每周补 3-4 组" }
  ],
  "nextStep": "一句话下周立刻可执行的调整建议"
}`

    const text = await callChatCompletion({
        providerId: ep.providerId,
        model: ep.model,
        maxTokens: 1500,
        messages: [{ role: 'user', content: prompt }],
    })

    const parsed = extractJsonFromText(text)
    const weakAreas = (Array.isArray(parsed?.weakAreas) ? parsed.weakAreas : []).slice(0, 5).map((w) => {
        const exName = String(w.fixExercise || '').trim()
        const exId = exName ? findExerciseIdByName(exName, '') : ''
        return {
            muscle: String(w.muscle || ''),
            issue: String(w.issue || ''),
            fixExercise: exName,
            exerciseId: exId,
            setsTip: String(w.setsTip || ''),
        }
    })

    return {
        modelUsed: `${AI_PROVIDERS[ep.providerId].shortName} · ${ep.model}`,
        score: Math.max(0, Math.min(100, Math.round(Number(parsed?.score) || 70))),
        headline: String(parsed?.headline || '整体结构较清晰，仍有局部弱项可补强。'),
        strongAreas: Array.isArray(parsed?.strongAreas) ? parsed.strongAreas.slice(0, 4) : [],
        weakAreas,
        nextStep: String(parsed?.nextStep || ''),
    }
}
