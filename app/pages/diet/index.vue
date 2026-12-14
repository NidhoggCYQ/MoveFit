<template>
    <scroll-view scroll-y class="page">
        <!-- 顶部双功能 Tab：AI 拍照识餐 & 干净饮食 | AI 定制训练与饮食计划 -->
        <view class="tab-bar">
            <view class="tab-item" :class="{ active: activeTab === 'log' }" @click="activeTab = 'log'">
                <text class="tab-txt">📷 AI 识餐 &amp; 干净饮食</text>
            </view>
            <view class="tab-item" :class="{ active: activeTab === 'plan' }" @click="activeTab = 'plan'">
                <text class="tab-txt">🧠 AI 定制训练计划</text>
            </view>
        </view>

        <!-- ==================== TAB 1：今日干净饮食 + AI 拍照识餐 ==================== -->
        <template v-if="activeTab === 'log'">
            <!-- 今日宏量营养仪表盘（联动每日体重倍数） -->
            <view class="card hero-diet-card">
                <view class="card-head">
                    <view class="head-left">
                        <view class="gold-bar"></view>
                        <text class="card-title">今日干净饮食目标</text>
                    </view>
                    <text class="cfg-link" @click="goAiSettings">⚙ AI 模型设置 ›</text>
                </view>
                <text class="weight-link-tip">
                    {{ target.hasWeight
                        ? `当前体重 ${target.weightKg.toFixed(2)} kg · 蛋白 ×${target.proteinPerKg}g/kg · 碳水 ×${target.carbPerKg}g/kg`
                        : '尚未在首页记录体重，当前按 70 kg 估算（去首页记体重可自动联动）' }}
                </text>

                <view class="kcal-row">
                    <view class="kcal-big">
                        <text class="kcal-num">{{ daySummary.consumed.kcal }}</text>
                        <text class="kcal-slash"> / {{ target.kcal }} kcal</text>
                    </view>
                    <text class="kcal-rem" :class="{ over: daySummary.remainingKcal < 0 }">
                        {{ daySummary.remainingKcal >= 0 ? `还可吃 ${daySummary.remainingKcal} kcal` : `已超出 ${Math.abs(daySummary.remainingKcal)} kcal` }}
                    </text>
                </view>
                <view class="bar-track big">
                    <view class="bar-fill gold" :style="{ width: pct(daySummary.consumed.kcal, target.kcal) + '%' }"></view>
                </view>

                <view class="macro-bars">
                    <view class="m-bar-item">
                        <view class="m-bar-head">
                            <text class="m-lbl">蛋白质</text>
                            <text class="m-val">{{ daySummary.consumed.protein }} / {{ target.proteinG }}g</text>
                        </view>
                        <view class="bar-track"><view class="bar-fill pro" :style="{ width: pct(daySummary.consumed.protein, target.proteinG) + '%' }"></view></view>
                    </view>
                    <view class="m-bar-item">
                        <view class="m-bar-head">
                            <text class="m-lbl">碳水</text>
                            <text class="m-val">{{ daySummary.consumed.carbs }} / {{ target.carbsG }}g</text>
                        </view>
                        <view class="bar-track"><view class="bar-fill carb" :style="{ width: pct(daySummary.consumed.carbs, target.carbsG) + '%' }"></view></view>
                    </view>
                    <view class="m-bar-item">
                        <view class="m-bar-head">
                            <text class="m-lbl">脂肪</text>
                            <text class="m-val">{{ daySummary.consumed.fat }} / {{ target.fatG }}g</text>
                        </view>
                        <view class="bar-track"><view class="bar-fill fat" :style="{ width: pct(daySummary.consumed.fat, target.fatG) + '%' }"></view></view>
                    </view>
                </view>
            </view>

            <!-- 餐次选择 + AI 拍照识餐 & 速记入口 -->
            <view class="card">
                <view class="meal-type-row">
                    <view
                        v-for="m in mealTypes"
                        :key="m.key"
                        class="meal-pill"
                        :class="{ active: selectedMealType === m.key }"
                        @click="selectedMealType = m.key"
                    >
                        <text class="meal-pill-txt">{{ m.emoji }} {{ m.label }}</text>
                    </view>
                </view>

                <input
                    v-model="photoHint"
                    class="hint-input"
                    placeholder="可选补充（如：少油鸡胸肉、半碗米饭、无糖豆浆）"
                    placeholder-style="color:#787368"
                />

                <view class="scan-btn-row">
                    <button class="btn-scan" :loading="scanning" :disabled="scanning" @click="handleScanMeal">
                        {{ scanning ? 'AI 正在识别食物与克重...' : '📷 拍照 / 选图 AI 识餐' }}
                    </button>
                    <button class="btn-quick" @click="quickOpen = !quickOpen">
                        {{ quickOpen ? '收起速记' : '⚡ 食材速记' }}
                    </button>
                </view>
                <text class="endpoint-note">
                    视觉模型：{{ visionEp.ready ? `${visionEp.providerName || 'AI'} · ${visionEp.model}` : '未配置（点击右上角「AI 模型设置」填入阿里云百炼或 DeepSeek Key）' }}
                </text>

                <!-- AI 识餐待确认与克重微调区 -->
                <view v-if="draftItems.length > 0" class="draft-box">
                    <view class="draft-head">
                        <text class="draft-title">识别结果（可微调克重后保存）</text>
                        <text class="draft-clear" @click="clearDraft">清空</text>
                    </view>
                    <image v-if="draftPreviewUrl" :src="draftPreviewUrl" class="draft-photo" mode="aspectFill" />
                    <view v-if="draftComment" class="draft-comment">
                        <text class="draft-score" v-if="draftCleanScore">干净度 {{ draftCleanScore }}/10</text>
                        <text class="draft-comment-txt">{{ draftComment }}{{ draftSuggestion ? ` · ${draftSuggestion}` : '' }}</text>
                    </view>

                    <view v-for="(it, idx) in draftItems" :key="idx" class="draft-item">
                        <view class="di-top">
                            <text class="di-name">{{ it.name }}</text>
                            <text class="di-del" @click="removeDraftItem(idx)">✕</text>
                        </view>
                        <view class="di-mid">
                            <view class="gram-ctrl">
                                <text class="g-btn" @click="stepDraftGrams(idx, -20)">-20g</text>
                                <text class="g-val">{{ it.grams }}g</text>
                                <text class="g-btn" @click="stepDraftGrams(idx, 20)">+20g</text>
                            </view>
                            <text class="di-macros">{{ it.kcal }}kcal · 蛋{{ it.protein }} · 碳{{ it.carbs }} · 脂{{ it.fat }}</text>
                        </view>
                    </view>

                    <view class="draft-sum-row">
                        <text class="draft-sum-txt">
                            本餐合计：{{ draftTotals.totalKcal }} kcal（蛋 {{ draftTotals.totalProtein }}g · 碳 {{ draftTotals.totalCarbs }}g · 脂 {{ draftTotals.totalFat }}g）
                        </text>
                    </view>
                    <button class="btn-save-meal" @click="commitDraftMeal">✓ 记入今日「{{ currentMealLabel }}」</button>
                </view>

                <!-- 离线 48 种常见健身餐/食堂食材速记库 -->
                <view v-if="quickOpen" class="quick-box">
                    <scroll-view scroll-x class="q-cat-scroll" :show-scrollbar="false">
                        <view class="q-cat-row">
                            <text
                                v-for="c in foodCats"
                                :key="c"
                                class="q-cat"
                                :class="{ active: activeFoodCat === c }"
                                @click="activeFoodCat = c"
                            >{{ c }}</text>
                        </view>
                    </scroll-view>
                    <view class="q-food-grid">
                        <view
                            v-for="f in filteredQuickFoods"
                            :key="f.id"
                            class="q-food-card"
                            @click="addQuickFoodToDraft(f)"
                        >
                            <text class="qf-name">{{ f.name }}</text>
                            <text class="qf-meta">默认 {{ f.defaultGrams }}g · 蛋{{ Math.round(f.per100g.protein * f.defaultGrams / 100) }}g · 碳{{ Math.round(f.per100g.carbs * f.defaultGrams / 100) }}g</text>
                        </view>
                    </view>
                </view>
            </view>

            <!-- 今日已记餐食明细 -->
            <view class="card">
                <view class="card-head">
                    <view class="head-left">
                        <view class="gold-bar"></view>
                        <text class="card-title">今日餐食记录（{{ daySummary.meals.length }} 餐）</text>
                    </view>
                </view>
                <view v-if="daySummary.meals.length === 0" class="empty-txt">
                    今天还没有饮食记录，拍张餐食照片或点「食材速记」3 秒记录吧！
                </view>
                <view v-for="meal in daySummary.meals" :key="meal.id" class="meal-log-item">
                    <view class="ml-head">
                        <text class="ml-type">{{ mealLabelOf(meal.mealType) }}</text>
                        <text class="ml-kcal">{{ meal.totalKcal }} kcal</text>
                        <text class="ml-del" @click="deleteMeal(meal)">删除</text>
                    </view>
                    <text class="ml-macros">蛋白质 {{ meal.totalProtein }}g · 碳水 {{ meal.totalCarbs }}g · 脂肪 {{ meal.totalFat }}g</text>
                    <text class="ml-foods">{{ (meal.items || []).map(x => `${x.name}(${x.grams}g)`).join('、') }}</text>
                    <text v-if="meal.comment" class="ml-comment">💡 {{ meal.comment }}</text>
                </view>
            </view>
        </template>

        <!-- ==================== TAB 2：AI 定制专属训练与饮食计划 ==================== -->
        <template v-else>
            <view class="card">
                <view class="card-head">
                    <view class="head-left">
                        <view class="gold-bar"></view>
                        <text class="card-title">填写你的身体与训练画像</text>
                    </view>
                    <text class="cfg-link" @click="goAiSettings">{{ textEp.ready ? textEp.model : '去配 Key ›' }}</text>
                </view>
                <text class="plan-intro">
                    AI 将结合你的身高、体重与目标，为你量身计算每日蛋白质/碳水/脂肪与热量，并直接匹配 MoveFit 1002 动作库生成「胸 / 背 / 肩 / 腿 + 融入有氧」专属计划。
                </text>

                <view class="form-grid">
                    <view class="f-col">
                        <text class="f-lbl">性别</text>
                        <view class="seg-mini">
                            <text class="sm-btn" :class="{ active: form.gender === 'male' }" @click="form.gender = 'male'">男</text>
                            <text class="sm-btn" :class="{ active: form.gender === 'female' }" @click="form.gender = 'female'">女</text>
                        </view>
                    </view>
                    <view class="f-col">
                        <text class="f-lbl">年龄（岁）</text>
                        <input v-model="form.age" type="number" class="f-input" placeholder="如 22" placeholder-style="color:#787368" />
                    </view>
                    <view class="f-col">
                        <text class="f-lbl">身高（cm）</text>
                        <input v-model="form.heightCm" type="digit" class="f-input" placeholder="如 178" placeholder-style="color:#787368" />
                    </view>
                    <view class="f-col">
                        <text class="f-lbl">当前体重（kg）</text>
                        <input v-model="form.weightKg" type="digit" class="f-input" placeholder="如 75.00" placeholder-style="color:#787368" />
                    </view>
                    <view class="f-col">
                        <text class="f-lbl">目标体重（kg）</text>
                        <input v-model="form.targetWeightKg" type="digit" class="f-input" placeholder="选填，如 70" placeholder-style="color:#787368" />
                    </view>
                    <view class="f-col">
                        <text class="f-lbl">每周力量 / 有氧</text>
                        <view class="dual-mini">
                            <input v-model="form.weeklyStrengthDays" type="number" class="f-input small" placeholder="4" />
                            <text class="dual-sep">力 /</text>
                            <input v-model="form.weeklyCardioTarget" type="number" class="f-input small" placeholder="3" />
                            <text class="dual-sep">氧</text>
                        </view>
                    </view>
                </view>

                <text class="f-lbl mt">核心训练目标</text>
                <view class="goal-row">
                    <text class="g-pill" :class="{ active: form.goal === 'fat_loss' }" @click="form.goal = 'fat_loss'">🔥 减脂塑形</text>
                    <text class="g-pill" :class="{ active: form.goal === 'muscle_gain' }" @click="form.goal = 'muscle_gain'">💪 增肌增重</text>
                    <text class="g-pill" :class="{ active: form.goal === 'recomp' }" @click="form.goal = 'recomp'">⚡ 维持/体态雕琢</text>
                </view>

                <text class="f-lbl mt">体质与饮食习惯补充（写得越细，方案越贴身）</text>
                <textarea
                    v-model="form.notes"
                    class="f-textarea"
                    placeholder="例如：学生党吃食堂、平时久坐肚子有肉、以前爱喝饮料、膝盖/腰部有无旧伤、每周哪几天方便去健身房..."
                    placeholder-style="color:#787368"
                />

                <view class="plan-btn-row">
                    <button class="btn-save-profile" @click="saveProfileOnly">仅保存档案</button>
                    <button class="btn-gen-plan" :loading="generatingPlan" :disabled="generatingPlan" @click="handleGeneratePlan">
                        {{ generatingPlan ? 'AI 教练正在生成专属方案...' : '🧠 AI 生成专属训练与饮食方案' }}
                    </button>
                </view>
            </view>

            <!-- AI 生成的专属方案预览与一键应用 -->
            <view v-if="aiPlan" class="card plan-result-card">
                <view class="card-head">
                    <view class="head-left">
                        <view class="gold-bar"></view>
                        <text class="card-title">你的专属定制方案</text>
                    </view>
                    <text class="model-tag">{{ aiPlan.modelUsed }}</text>
                </view>
                <text class="plan-summary">{{ aiPlan.summary }}</text>

                <view class="nut-box">
                    <text class="nut-head">🥗 每日干净饮食定量目标</text>
                    <view class="nut-grid">
                        <view class="nut-cell"><text class="nut-v">{{ aiPlan.nutrition.kcal }}</text><text class="nut-l">热量 kcal</text></view>
                        <view class="nut-cell"><text class="nut-v gold">{{ Math.round(Number(form.weightKg || 70) * aiPlan.nutrition.proteinPerKg) }}g</text><text class="nut-l">蛋白 ×{{ aiPlan.nutrition.proteinPerKg }}</text></view>
                        <view class="nut-cell"><text class="nut-v carb">{{ Math.round(Number(form.weightKg || 70) * aiPlan.nutrition.carbPerKg) }}g</text><text class="nut-l">碳水 ×{{ aiPlan.nutrition.carbPerKg }}</text></view>
                        <view class="nut-cell"><text class="nut-v">{{ Math.round(Number(form.weightKg || 70) * aiPlan.nutrition.fatPerKg) }}g</text><text class="nut-l">脂肪 ×{{ aiPlan.nutrition.fatPerKg }}</text></view>
                    </view>
                    <text v-for="(r, i) in aiPlan.nutrition.dietRules" :key="i" class="diet-rule">• {{ r }}</text>
                </view>

                <view v-if="aiPlan.weeklySchedule.length" class="sched-box">
                    <text class="nut-head">📅 推荐一周训练排期</text>
                    <view v-for="(d, i) in aiPlan.weeklySchedule" :key="i" class="sched-row">
                        <text class="sched-day">{{ d.day }}</text>
                        <text class="sched-txt">{{ d.plan }}</text>
                    </view>
                </view>

                <view class="tpl-preview-box">
                    <text class="nut-head">🏋️ 四大分化动作清单（已匹配 MoveFit 动作库）</text>
                    <view v-for="t in aiPlan.templates" :key="t.id" class="tp-card">
                        <text class="tp-title">【{{ t.heroChar }}】{{ t.name }}（{{ t.items.length }} 项）</text>
                        <text class="tp-items">{{ t.items.map(it => exName(it.exerciseId)).join(' · ') }}</text>
                    </view>
                </view>

                <button class="btn-apply-plan" @click="applyAiPlanToMoveFit">✓ 一键应用到我的 MoveFit（覆盖首页模板与饮食目标）</button>
            </view>
        </template>

        <view class="bottom-spacer"></view>
    </scroll-view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { storageRepo } from '../../repositories/storageRepo.js'
import { getExerciseById } from '../../services/exerciseService.js'
import { replaceAllCoreTemplates } from '../../services/workoutService.js'
import {
    MEAL_TYPES,
    QUICK_FOOD_DB,
    getWeightSummary,
    recordWeight,
    getDayDietSummary,
    scaleFoodItem,
    sumMealItems,
    addDietMeal,
    removeDietMeal,
} from '../../services/nutritionService.js'
import {
    getActiveVisionEndpoint,
    getActiveTextEndpoint,
    analyzeMealPhoto,
    generatePersonalizedPlan,
} from '../../services/aiService.js'
import { pickAndCompressFoodPhoto } from '../../utils/imageHelper.js'

const activeTab = ref('log')
const mealTypes = MEAL_TYPES
const selectedMealType = ref('lunch')
const photoHint = ref('')
const scanning = ref(false)
const quickOpen = ref(false)
const foodCats = ['优质蛋白', '优质碳水', '蔬菜纤维', '优质脂肪', '干净饮品']
const activeFoodCat = ref('优质蛋白')

const daySummary = ref(getDayDietSummary())
const visionEp = ref(getActiveVisionEndpoint())
const textEp = ref(getActiveTextEndpoint())

// 待保存餐食草稿（来自 AI 识图或速记）
const draftItems = ref([])
const draftPreviewUrl = ref('')
const draftComment = ref('')
const draftSuggestion = ref('')
const draftCleanScore = ref(0)

// AI 定制计划表单
const form = ref({
    gender: 'male',
    age: '22',
    heightCm: '',
    weightKg: '',
    targetWeightKg: '',
    goal: 'fat_loss',
    weeklyStrengthDays: '4',
    weeklyCardioTarget: '3',
    notes: '',
})
const generatingPlan = ref(false)
const aiPlan = ref(null)

const target = computed(() => daySummary.value.target)
const currentMealLabel = computed(() => mealTypes.find((m) => m.key === selectedMealType.value)?.label || '午餐')
const filteredQuickFoods = computed(() => QUICK_FOOD_DB.filter((f) => f.cat === activeFoodCat.value))
const draftTotals = computed(() => sumMealItems(draftItems.value))

function pct(v, max) {
    return max > 0 ? Math.min(100, Math.round((Number(v) / Number(max)) * 100)) : 0
}
function mealLabelOf(key) {
    const m = mealTypes.find((x) => x.key === key)
    return m ? `${m.emoji} ${m.label}` : '餐食'
}
function exName(id) {
    return getExerciseById(id)?.name || id
}

function refreshAll() {
    daySummary.value = getDayDietSummary()
    visionEp.value = getActiveVisionEndpoint()
    textEp.value = getActiveTextEndpoint()
    const p = storageRepo.getBodyProfile()
    const ws = getWeightSummary()
    form.value = {
        gender: p.gender || 'male',
        age: p.age ? String(p.age) : '22',
        heightCm: p.heightCm ? String(p.heightCm) : '',
        weightKg: ws.latestWeightKg ? ws.latestWeightKg.toFixed(2) : '',
        targetWeightKg: p.targetWeightKg ? String(p.targetWeightKg) : '',
        goal: p.goal || 'fat_loss',
        weeklyStrengthDays: String(p.weeklyStrengthDays || 4),
        weeklyCardioTarget: String(p.weeklyCardioTarget || 3),
        notes: p.notes || '',
    }
}

onLoad((options) => {
    if (options?.tab === 'plan') activeTab.value = 'plan'
    const h = new Date().getHours()
    selectedMealType.value = h < 10 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snack'
})

onShow(() => {
    refreshAll()
})

function goAiSettings() {
    uni.navigateTo({ url: '/pages/ai/settings' })
}

async function handleScanMeal() {
    if (!visionEp.value.ready) {
        uni.showModal({
            title: '请先配置视觉 AI Key',
            content: 'AI 拍照识餐支持阿里云百炼（Qwen4-Max / Qwen3.7-Plus）与 DeepSeek（V4-Pro / Flash）。是否现在去填入你的 API Key？',
            confirmText: '去配置',
            success: (r) => { if (r.confirm) goAiSettings() },
        })
        return
    }
    scanning.value = true
    try {
        const photo = await pickAndCompressFoodPhoto()
        draftPreviewUrl.value = photo.previewUrl
        const res = await analyzeMealPhoto({
            imageBase64: photo.base64,
            mimeType: photo.mimeType,
            mealLabel: currentMealLabel.value,
            extraHint: photoHint.value.trim(),
        })
        draftItems.value = res.items
        draftComment.value = res.comment
        draftSuggestion.value = res.suggestion
        draftCleanScore.value = res.cleanScore
        uni.showToast({ title: `已识别 ${res.items.length} 种食物`, icon: 'success' })
    } catch (err) {
        if (String(err?.message) !== 'CANCELLED') {
            uni.showModal({
                title: 'AI 识餐失败',
                content: err?.message || '请检查网络与 API Key 后重试',
                showCancel: false,
            })
        }
    } finally {
        scanning.value = false
    }
}

function addQuickFoodToDraft(food) {
    draftItems.value.push(scaleFoodItem(food, food.defaultGrams))
    uni.showToast({ title: `已添加 ${food.name}`, icon: 'none', duration: 900 })
}

function stepDraftGrams(idx, delta) {
    const it = draftItems.value[idx]
    if (!it) return
    const nextG = Math.max(10, Math.round((Number(it.grams) || 100) + delta))
    draftItems.value[idx] = scaleFoodItem(it, nextG)
}

function removeDraftItem(idx) {
    draftItems.value.splice(idx, 1)
}

function clearDraft() {
    draftItems.value = []
    draftPreviewUrl.value = ''
    draftComment.value = ''
    draftSuggestion.value = ''
    draftCleanScore.value = 0
}

function commitDraftMeal() {
    if (draftItems.value.length === 0) return
    addDietMeal({
        mealType: selectedMealType.value,
        items: draftItems.value,
        comment: draftComment.value,
        source: draftPreviewUrl.value ? 'ai_photo' : 'quick',
    })
    clearDraft()
    photoHint.value = ''
    daySummary.value = getDayDietSummary()
    uni.showToast({ title: '已记录到今日饮食', icon: 'success' })
}

function deleteMeal(meal) {
    uni.showModal({
        title: '删除餐食记录',
        content: `确定删除这条 ${meal.totalKcal} kcal 记录吗？`,
        confirmColor: '#EF4444',
        success: (r) => {
            if (r.confirm) {
                removeDietMeal(meal.date, meal.id)
                daySummary.value = getDayDietSummary()
            }
        },
    })
}

function saveProfileOnly() {
    const h = Number(form.value.heightCm) || 0
    const w = Number(form.value.weightKg) || 0
    if (w >= 25 && w <= 300) recordWeight(w)
    storageRepo.saveBodyProfile({
        ...storageRepo.getBodyProfile(),
        gender: form.value.gender,
        age: Number(form.value.age) || 22,
        heightCm: h,
        targetWeightKg: Number(form.value.targetWeightKg) || 0,
        goal: form.value.goal,
        weeklyStrengthDays: Math.max(1, Math.min(7, Number(form.value.weeklyStrengthDays) || 4)),
        weeklyCardioTarget: Math.max(0, Math.min(7, Number(form.value.weeklyCardioTarget) || 3)),
        notes: form.value.notes.trim(),
    })
    daySummary.value = getDayDietSummary()
    uni.showToast({ title: '身体档案已保存', icon: 'success' })
}

async function handleGeneratePlan() {
    const h = Number(form.value.heightCm)
    const w = Number(form.value.weightKg)
    if (!h || h < 120 || h > 230 || !w || w < 30 || w > 250) {
        uni.showToast({ title: '请先填写正确的身高(cm)和体重(kg)', icon: 'none' })
        return
    }
    if (!textEp.value.ready) {
        uni.showModal({
            title: '请先配置 AI 模型 Key',
            content: '生成专属训练与饮食计划需配置阿里云百炼或 DeepSeek 官方 API Key，是否现在去设置？',
            confirmText: '去设置',
            success: (r) => { if (r.confirm) goAiSettings() },
        })
        return
    }
    saveProfileOnly()
    generatingPlan.value = true
    try {
        aiPlan.value = await generatePersonalizedPlan({
            gender: form.value.gender,
            age: Number(form.value.age) || 22,
            heightCm: h,
            weightKg: w,
            targetWeightKg: Number(form.value.targetWeightKg) || 0,
            goal: form.value.goal,
            weeklyStrengthDays: Number(form.value.weeklyStrengthDays) || 4,
            weeklyCardioTarget: Number(form.value.weeklyCardioTarget) || 3,
            notes: form.value.notes.trim(),
        })
        uni.showToast({ title: '专属方案已生成！', icon: 'success' })
    } catch (err) {
        uni.showModal({
            title: 'AI 生成失败',
            content: err?.message || '请稍后重试或切换模型',
            showCancel: false,
        })
    } finally {
        generatingPlan.value = false
    }
}

function applyAiPlanToMoveFit() {
    if (!aiPlan.value) return
    const nut = aiPlan.value.nutrition
    storageRepo.saveBodyProfile({
        ...storageRepo.getBodyProfile(),
        customKcal: nut.kcal,
        proteinPerKg: nut.proteinPerKg,
        carbPerKg: nut.carbPerKg,
        fatPerKg: nut.fatPerKg,
        aiPlanSummary: aiPlan.value.summary,
    })
    if (aiPlan.value.templates && aiPlan.value.templates.length > 0) {
        replaceAllCoreTemplates(aiPlan.value.templates)
    }
    daySummary.value = getDayDietSummary()
    uni.showModal({
        title: '专属方案已生效！',
        content: '首页「胸 / 背 / 肩 / 腿」主训模板与每日蛋白质/碳水/热量目标均已同步更新为你刚刚生成的专属方案。',
        showCancel: false,
        confirmText: '回首页查看',
        success: () => uni.switchTab({ url: '/pages/home/index' }),
    })
}
</script>

<style lang="scss" scoped>
.page { min-height: 100vh; background-color: $mf-bg; padding: 20rpx 26rpx 40rpx; }
.tab-bar {
    display: flex; gap: 8rpx; padding: 6rpx; border-radius: $mf-radius-pill;
    background-color: $mf-surface; border: 2rpx solid $mf-border; margin-bottom: 20rpx;
}
.tab-item { flex: 1; text-align: center; padding: 14rpx 8rpx; border-radius: $mf-radius-pill; }
.tab-item.active { background: $mf-grad-gold-shine; }
.tab-txt { font-size: 24rpx; font-weight: 700; color: $mf-text-secondary; }
.tab-item.active .tab-txt { color: $mf-text-on-gold; font-weight: 800; }

.card {
    background: $mf-grad-card-luxe; border: 2rpx solid $mf-border-subtle;
    border-radius: $mf-radius-lg; padding: 24rpx; margin-bottom: 22rpx;
}
.hero-diet-card { background: $mf-grad-hero; border-color: $mf-border-luxe; }
.card-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12rpx; }
.head-left { display: flex; align-items: center; gap: 10rpx; }
.gold-bar { width: 8rpx; height: 26rpx; border-radius: 6rpx; background: $mf-grad-gold-shine; }
.card-title { font-size: 29rpx; font-weight: 800; color: $mf-text; }
.cfg-link { font-size: 21rpx; color: $mf-gold-bright; font-weight: 700; }
.weight-link-tip { display: block; font-size: 20rpx; color: $mf-text-secondary; margin-bottom: 14rpx; }

.kcal-row { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 10rpx; }
.kcal-num { font-size: 46rpx; font-weight: 800; color: $mf-gold-bright; font-variant-numeric: tabular-nums; }
.kcal-slash { font-size: 22rpx; color: $mf-text-muted; }
.kcal-rem { font-size: 21rpx; color: $mf-success-text; font-weight: 700; }
.kcal-rem.over { color: $mf-danger-text; }
.bar-track { height: 10rpx; border-radius: 99rpx; background-color: $mf-surface-elevated; overflow: hidden; }
.bar-track.big { height: 14rpx; margin-bottom: 18rpx; }
.bar-fill { height: 100%; border-radius: 99rpx; }
.bar-fill.gold { background: $mf-grad-gold-shine; }
.bar-fill.pro { background-color: #22C55E; }
.bar-fill.carb { background-color: #38BDF8; }
.bar-fill.fat { background-color: #F59E0B; }

.macro-bars { display: flex; gap: 14rpx; }
.m-bar-item { flex: 1; }
.m-bar-head { display: flex; justify-content: space-between; margin-bottom: 6rpx; }
.m-lbl { font-size: 19rpx; color: $mf-text-muted; }
.m-val { font-size: 19rpx; color: $mf-text; font-weight: 700; font-variant-numeric: tabular-nums; }

.meal-type-row { display: flex; gap: 10rpx; margin-bottom: 14rpx; }
.meal-pill {
    flex: 1; text-align: center; padding: 12rpx 4rpx; border-radius: $mf-radius-pill;
    background-color: $mf-bg; border: 2rpx solid $mf-border-subtle;
}
.meal-pill.active { border-color: $mf-border-luxe; background-color: $mf-gold-soft; }
.meal-pill-txt { font-size: 21rpx; font-weight: 700; color: $mf-text-secondary; }
.meal-pill.active .meal-pill-txt { color: $mf-gold-bright; font-weight: 800; }

.hint-input {
    width: 100%; height: 68rpx; padding: 0 18rpx; border-radius: $mf-radius-sm;
    background-color: $mf-bg; border: 2rpx solid $mf-border-subtle;
    color: $mf-text; font-size: 22rpx; margin-bottom: 14rpx;
}
.scan-btn-row { display: flex; gap: 12rpx; }
.btn-scan {
    flex: 1.5; margin: 0; height: 78rpx; line-height: 78rpx; border-radius: $mf-radius-pill;
    background: $mf-grad-gold-shine; color: $mf-text-on-gold; font-size: 25rpx; font-weight: 800; border: none;
}
.btn-scan::after { border: none; }
.btn-quick {
    flex: 1; margin: 0; height: 78rpx; line-height: 78rpx; border-radius: $mf-radius-pill;
    background-color: $mf-gold-soft; border: 2rpx solid $mf-border;
    color: $mf-gold-bright; font-size: 24rpx; font-weight: 800;
}
.btn-quick::after { border: none; }
.endpoint-note { display: block; font-size: 19rpx; color: $mf-text-muted; margin-top: 10rpx; }

.draft-box {
    margin-top: 20rpx; padding-top: 18rpx; border-top: 2rpx solid $mf-border;
}
.draft-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12rpx; }
.draft-title { font-size: 25rpx; font-weight: 800; color: $mf-gold-bright; }
.draft-clear { font-size: 21rpx; color: $mf-text-muted; }
.draft-photo { width: 100%; height: 280rpx; border-radius: 18rpx; margin-bottom: 12rpx; }
.draft-comment {
    padding: 12rpx 14rpx; border-radius: $mf-radius-sm; background-color: $mf-gold-soft;
    margin-bottom: 12rpx;
}
.draft-score {
    display: inline-block; font-size: 19rpx; font-weight: 800; color: $mf-text-on-gold;
    background: $mf-grad-gold-shine; padding: 2rpx 10rpx; border-radius: 99rpx; margin-right: 10rpx;
}
.draft-comment-txt { font-size: 21rpx; color: $mf-text; line-height: 1.45; }

.draft-item {
    padding: 14rpx; border-radius: $mf-radius-sm; background-color: $mf-bg;
    border: 2rpx solid $mf-border-subtle; margin-bottom: 10rpx;
}
.di-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8rpx; }
.di-name { font-size: 24rpx; font-weight: 800; color: $mf-text; }
.di-del { font-size: 22rpx; color: $mf-text-muted; padding: 0 8rpx; }
.di-mid { display: flex; align-items: center; justify-content: space-between; gap: 10rpx; flex-wrap: wrap; }
.gram-ctrl { display: flex; align-items: center; gap: 8rpx; }
.g-btn {
    font-size: 20rpx; font-weight: 700; color: $mf-gold-bright;
    background-color: $mf-gold-soft; padding: 4rpx 12rpx; border-radius: 99rpx;
}
.g-val { font-size: 22rpx; font-weight: 800; color: $mf-text; min-width: 72rpx; text-align: center; }
.di-macros { font-size: 20rpx; color: $mf-text-secondary; }
.draft-sum-row { margin: 12rpx 0; }
.draft-sum-txt { font-size: 22rpx; font-weight: 700; color: $mf-gold-bright; }
.btn-save-meal {
    width: 100%; height: 78rpx; line-height: 78rpx; border-radius: $mf-radius-pill;
    background-color: $mf-success; color: #082012; font-size: 26rpx; font-weight: 800; border: none;
}
.btn-save-meal::after { border: none; }

.quick-box { margin-top: 18rpx; padding-top: 16rpx; border-top: 2rpx solid $mf-border-subtle; }
.q-cat-scroll { white-space: nowrap; margin-bottom: 12rpx; }
.q-cat-row { display: flex; gap: 10rpx; }
.q-cat {
    font-size: 21rpx; font-weight: 700; color: $mf-text-secondary;
    background-color: $mf-bg; border: 2rpx solid $mf-border-subtle;
    padding: 8rpx 18rpx; border-radius: $mf-radius-pill; flex-shrink: 0;
}
.q-cat.active { background: $mf-grad-gold-shine; color: $mf-text-on-gold; border-color: transparent; font-weight: 800; }
.q-food-grid { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10rpx; }
.q-food-card {
    width: calc(50% - 5rpx); padding: 14rpx; border-radius: $mf-radius-sm;
    background-color: $mf-bg; border: 2rpx solid $mf-border-subtle;
}
.qf-name { display: block; font-size: 22rpx; font-weight: 700; color: $mf-text; }
.qf-meta { display: block; font-size: 18rpx; color: $mf-text-muted; margin-top: 4rpx; }

.empty-txt { font-size: 22rpx; color: $mf-text-muted; padding: 18rpx 0; text-align: center; }
.meal-log-item {
    padding: 16rpx 0; border-bottom: 2rpx solid $mf-border-subtle;
}
.meal-log-item:last-child { border-bottom: none; padding-bottom: 0; }
.ml-head { display: flex; align-items: center; justify-content: space-between; }
.ml-type { font-size: 25rpx; font-weight: 800; color: $mf-text; }
.ml-kcal { font-size: 25rpx; font-weight: 800; color: $mf-gold-bright; }
.ml-del { font-size: 20rpx; color: $mf-danger-text; }
.ml-macros { display: block; font-size: 20rpx; color: $mf-success-text; margin-top: 6rpx; }
.ml-foods { display: block; font-size: 21rpx; color: $mf-text-secondary; margin-top: 4rpx; line-height: 1.45; }
.ml-comment { display: block; font-size: 20rpx; color: $mf-text-muted; margin-top: 4rpx; }

/* TAB 2：AI 定制训练计划 */
.plan-intro { display: block; font-size: 22rpx; color: $mf-text-secondary; line-height: 1.5; margin-bottom: 18rpx; }
.form-grid { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 14rpx; }
.f-col { width: calc(50% - 7rpx); }
.f-lbl { display: block; font-size: 21rpx; font-weight: 700; color: $mf-text-secondary; margin-bottom: 8rpx; }
.f-lbl.mt { margin-top: 18rpx; }
.f-input {
    width: 100%; height: 68rpx; padding: 0 16rpx; border-radius: $mf-radius-sm;
    background-color: $mf-bg; border: 2rpx solid $mf-border-subtle; color: $mf-text; font-size: 25rpx; font-weight: 700;
}
.seg-mini { display: flex; gap: 8rpx; }
.sm-btn {
    flex: 1; text-align: center; height: 68rpx; line-height: 68rpx; border-radius: $mf-radius-sm;
    background-color: $mf-bg; border: 2rpx solid $mf-border-subtle; color: $mf-text-secondary; font-size: 24rpx; font-weight: 700;
}
.sm-btn.active { background: $mf-grad-gold-shine; color: $mf-text-on-gold; border-color: transparent; font-weight: 800; }
.dual-mini { display: flex; align-items: center; gap: 6rpx; }
.f-input.small { width: 84rpx; text-align: center; padding: 0 6rpx; }
.dual-sep { font-size: 20rpx; color: $mf-text-muted; }

.goal-row { display: flex; gap: 10rpx; }
.g-pill {
    flex: 1; text-align: center; padding: 14rpx 6rpx; border-radius: $mf-radius-pill;
    background-color: $mf-bg; border: 2rpx solid $mf-border-subtle; color: $mf-text-secondary; font-size: 21rpx; font-weight: 700;
}
.g-pill.active { background: $mf-grad-gold-shine; color: $mf-text-on-gold; border-color: transparent; font-weight: 800; }

.f-textarea {
    width: 100%; height: 150rpx; padding: 14rpx 16rpx; border-radius: $mf-radius-sm;
    background-color: $mf-bg; border: 2rpx solid $mf-border-subtle; color: $mf-text; font-size: 23rpx; line-height: 1.5;
}
.plan-btn-row { display: flex; gap: 12rpx; margin-top: 20rpx; }
.btn-save-profile {
    margin: 0; padding: 0 24rpx; height: 80rpx; line-height: 80rpx; border-radius: $mf-radius-pill;
    background-color: $mf-surface-elevated; color: $mf-text-secondary; font-size: 23rpx; font-weight: 700; border: none;
}
.btn-save-profile::after { border: none; }
.btn-gen-plan {
    flex: 1; margin: 0; height: 80rpx; line-height: 80rpx; border-radius: $mf-radius-pill;
    background: $mf-grad-gold-shine; color: $mf-text-on-gold; font-size: 24rpx; font-weight: 800; border: none;
}
.btn-gen-plan::after { border: none; }

.plan-result-card { border-color: $mf-border-luxe; }
.model-tag { font-size: 19rpx; color: $mf-gold-bright; }
.plan-summary { display: block; font-size: 23rpx; color: $mf-text; line-height: 1.55; margin-bottom: 16rpx; }
.nut-box, .sched-box, .tpl-preview-box {
    padding: 16rpx; border-radius: $mf-radius-md; background-color: $mf-bg;
    border: 2rpx solid $mf-border-subtle; margin-bottom: 14rpx;
}
.nut-head { display: block; font-size: 24rpx; font-weight: 800; color: $mf-gold-bright; margin-bottom: 12rpx; }
.nut-grid { display: flex; justify-content: space-between; margin-bottom: 10rpx; }
.nut-cell { flex: 1; text-align: center; }
.nut-v { display: block; font-size: 30rpx; font-weight: 800; color: $mf-text; }
.nut-v.gold { color: $mf-gold-bright; }
.nut-v.carb { color: #38BDF8; }
.nut-l { display: block; font-size: 18rpx; color: $mf-text-muted; margin-top: 3rpx; }
.diet-rule { display: block; font-size: 21rpx; color: $mf-text-secondary; line-height: 1.5; }
.sched-row { display: flex; gap: 14rpx; padding: 6rpx 0; font-size: 22rpx; }
.sched-day { width: 64rpx; font-weight: 800; color: $mf-gold-bright; }
.sched-txt { flex: 1; color: $mf-text-secondary; }
.tp-card { padding: 10rpx 0; border-bottom: 1px solid $mf-border-subtle; }
.tp-card:last-child { border-bottom: none; padding-bottom: 0; }
.tp-title { display: block; font-size: 23rpx; font-weight: 800; color: $mf-text; }
.tp-items { display: block; font-size: 20rpx; color: $mf-text-muted; margin-top: 4rpx; line-height: 1.45; }

.btn-apply-plan {
    width: 100%; height: 84rpx; line-height: 84rpx; border-radius: $mf-radius-pill;
    background-color: $mf-success; color: #082012; font-size: 26rpx; font-weight: 800; border: none;
}
.btn-apply-plan::after { border: none; }
.bottom-spacer { height: 40rpx; }
</style>
