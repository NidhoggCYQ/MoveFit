<template>
    <scroll-view scroll-y class="page">
        <!-- 顶部旗舰黑金品牌栏 -->
        <view class="header">
            <view class="brand-row">
                <view class="logo-wrap">
                    <image src="/static/logo.png" class="brand-logo" mode="aspectFill" />
                </view>
                <view class="brand-text">
                    <view class="brand-name-row">
                        <text class="brand-title">MoveFit</text>
                        <text class="brand-pro">PRO</text>
                    </view>
                    <text class="brand-date">{{ todayLabel }} · 1002 全量离线动作</text>
                </view>
            </view>
            <view class="profile-chip" @click="goMine">
                <text class="profile-num">{{ profile.uniqueDays }}</text>
                <text class="profile-unit">天</text>
            </view>
        </view>

        <!-- 未完成训练呼吸脉冲续练条 -->
        <view v-if="activeWorkout" class="resume-banner" @click="resumeWorkout">
            <view class="resume-left">
                <view class="pulse-dot"></view>
                <view class="resume-copy">
                    <text class="resume-tag">训练进行中 · 防忘点完成保护已开启</text>
                    <text class="resume-title">{{ activeWorkout.title }}</text>
                </view>
            </view>
            <text class="resume-cta">继续开练 ›</text>
        </view>

        <!-- 本周打卡战绩能量卡（力量天数 + 每周 3 次有氧进度双轨） -->
        <view class="card week-card">
            <view class="card-head">
                <view class="head-left">
                    <view class="gold-bar"></view>
                    <text class="card-title">本周训练 &amp; 有氧</text>
                </view>
                <view class="week-badges">
                    <text class="cardio-pill" :class="{ reached: weekInfo.cardioCount >= weekInfo.cardioTarget }">
                        🔥 有氧 {{ weekInfo.cardioCount }}/{{ weekInfo.cardioTarget }}次
                    </text>
                    <text class="week-count">
                        <text class="week-num">{{ weekInfo.trainedCount }}</text>
                        <text class="week-den"> / {{ weekInfo.targetDays }}天</text>
                    </text>
                </view>
            </view>
            <view class="week-days">
                <view v-for="d in weekInfo.days" :key="d.date" class="day-col">
                    <text class="day-label" :class="{ today: d.isToday }">{{ d.label }}</text>
                    <view class="day-circle" :class="{ done: d.done, today: d.isToday && !d.done }">
                        <text v-if="d.done" class="day-check">✓</text>
                        <view v-else-if="d.isToday" class="today-core"></view>
                        <text v-if="d.hasCardio" class="day-fire">🔥</text>
                    </view>
                </view>
            </view>
            <view class="week-bar-track">
                <view class="week-bar-fill" :style="{ width: Math.min(100, (weekInfo.trainedCount / Math.max(1, weekInfo.targetDays)) * 100) + '%' }"></view>
            </view>
        </view>

        <!-- 首页每日体重记录（精确到 0.01kg）+ 干净饮食与 AI 快捷入口 -->
        <view class="card body-card">
            <view class="weight-top">
                <view class="weight-left" @click="openWeightModal">
                    <view class="weight-title-row">
                        <text class="weight-label">每日体重</text>
                        <text v-if="weightInfo.todayWeightKg" class="weight-today-tag">今日已记</text>
                        <text v-else class="weight-todo-tag">待记录</text>
                    </view>
                    <view class="weight-val-row">
                        <text class="weight-val">{{ weightInfo.latestWeightKg ? formatKg2(weightInfo.latestWeightKg) : '--.--' }}</text>
                        <text class="weight-unit">kg</text>
                        <text
                            v-if="weightInfo.deltaPrev !== null"
                            class="weight-delta"
                            :class="{ down: weightInfo.deltaPrev <= 0, up: weightInfo.deltaPrev > 0 }"
                        >
                            {{ weightInfo.deltaPrev > 0 ? `+${weightInfo.deltaPrev.toFixed(2)}` : weightInfo.deltaPrev.toFixed(2) }}
                        </text>
                    </view>
                    <text class="weight-hint">
                        {{ weightInfo.latestWeightKg
                            ? (weightInfo.targetWeightKg ? `目标 ${formatKg2(weightInfo.targetWeightKg)} kg · 联动每日营养` : `已记录 ${weightInfo.count} 天 · 联动饮食蛋白/碳水目标`)
                            : '点击录入今日空腹体重（精确到 0.01 kg）' }}
                    </text>
                </view>
                <button class="btn-log-weight" @click="openWeightModal">
                    {{ weightInfo.todayWeightKg ? '更新体重' : '+ 记体重' }}
                </button>
            </view>

            <!-- 今日干净饮食宏量进度条 + AI 拍照识餐 & AI 定制计划 -->
            <view class="diet-strip">
                <view class="diet-macros" @click="goDiet('log')">
                    <view class="macro-cell">
                        <text class="macro-val">{{ dietSummary.consumed.kcal }}<text class="macro-den">/{{ dietSummary.target.kcal }}</text></text>
                        <text class="macro-lbl">热量 kcal</text>
                    </view>
                    <view class="macro-cell">
                        <text class="macro-val gold">{{ dietSummary.consumed.protein }}<text class="macro-den">/{{ dietSummary.target.proteinG }}g</text></text>
                        <text class="macro-lbl">蛋白质</text>
                    </view>
                    <view class="macro-cell">
                        <text class="macro-val carb">{{ dietSummary.consumed.carbs }}<text class="macro-den">/{{ dietSummary.target.carbsG }}g</text></text>
                        <text class="macro-lbl">碳水</text>
                    </view>
                </view>
                <view class="diet-actions">
                    <button class="diet-btn primary" @click="goDiet('log')">📷 AI 拍照识餐</button>
                    <button class="diet-btn outline" @click="goDiet('plan')">🧠 AI 定制计划</button>
                </view>
            </view>
        </view>

        <!-- 四大核心分化大字卡片：胸 / 背 / 肩 / 腿 -->
        <view class="section-head">
            <view class="head-left">
                <view class="gold-bar"></view>
                <text class="section-title">四大分化主训</text>
            </view>
            <text class="section-link" @click="createNewTemplate">+ 新建模板</text>
        </view>
        <view class="split-grid">
            <view
                v-for="tpl in coreTemplates"
                :key="tpl.id"
                class="split-card"
                :class="{ active: todayPlan.id === tpl.id }"
                @click="selectTemplate(tpl)"
            >
                <text class="split-watermark">{{ tpl.heroChar }}</text>
                <view class="split-top">
                    <view class="split-big-badge" :style="{ borderColor: partAccent(tpl.bodyPart) }">
                        <text class="split-big-char" :style="{ color: partAccent(tpl.bodyPart) }">{{ tpl.heroChar }}</text>
                    </view>
                    <view class="split-tags">
                        <text v-if="tplHasCardio(tpl)" class="split-cardio-tag">+有氧</text>
                        <text class="split-cnt">{{ tpl.items.length }}项</text>
                    </view>
                </view>
                <text class="split-name">{{ tpl.name }}</text>
                <text class="split-sub">{{ tpl.subtitle || '点击设为今日主训' }}</text>
                <view class="split-foot">
                    <text class="split-time">约 {{ tpl.estMinutes || 50 }}m</text>
                    <text class="split-go" @click.stop="startTemplateNow(tpl)">开练 ›</text>
                </view>
            </view>
        </view>

        <!-- 自定义扩展模板（如有） -->
        <scroll-view v-if="extraTemplates.length" scroll-x class="extra-scroll" :show-scrollbar="false">
            <view class="extra-row">
                <view
                    v-for="tpl in extraTemplates"
                    :key="tpl.id"
                    class="extra-chip"
                    :class="{ active: todayPlan.id === tpl.id }"
                    @click="selectTemplate(tpl)"
                >
                    <text class="extra-char">{{ tpl.heroChar }}</text>
                    <text class="extra-name">{{ tpl.name }}</text>
                    <text class="extra-go" @click.stop="startTemplateNow(tpl)">开练</text>
                </view>
            </view>
        </scroll-view>

        <!-- 今日训练旗舰英雄卡（含每日有氧融入开关） -->
        <view class="hero-card">
            <view class="hero-top">
                <view class="hero-pill-row">
                    <text class="hero-badge" :style="{ backgroundColor: partAccent(todayPlan.bodyPart) }">{{ todayPlan.heroChar || todayPlan.bodyPart || '训' }}</text>
                    <text class="hero-tag">今日主训计划</text>
                </view>
                <text class="hero-edit" @click="editTodayPlan">编辑动作 ›</text>
            </view>
            <text class="hero-title">{{ todayPlan.name || '今日训练' }}</text>
            <text class="hero-sub">
                {{ todayPlan.subtitle || '点击动作可预览 3D 动图与发力肌群' }} · {{ todayPlan.items.length }} 项 · 约 {{ todayPlan.estMinutes || 50 }} 分钟
            </text>

            <!-- 动作缩略图阵列 -->
            <view class="hero-thumbs">
                <view
                    v-for="(item, idx) in previewItems"
                    :key="item.exerciseId + '_' + idx"
                    class="thumb-chip"
                    @click="openExerciseDetail(item.exerciseId)"
                >
                    <view class="thumb-img-box">
                        <image v-if="item.thumb" :src="item.thumb" class="thumb-img" mode="aspectFit" />
                        <text v-if="item.metricType === 'time' || item.bodyPart === '有氧'" class="thumb-cardio-tag">有氧</text>
                    </view>
                    <text class="thumb-name">{{ item.name }}</text>
                </view>
                <view v-if="todayPlan.items.length > 4" class="thumb-more" @click="editTodayPlan">
                    <text class="thumb-more-num">+{{ todayPlan.items.length - 4 }}</text>
                    <text class="thumb-more-txt">更多</text>
                </view>
            </view>

            <!-- 有氧融入每日训练开关条 -->
            <view class="cardio-integrate-bar">
                <view class="ci-top">
                    <view class="ci-copy">
                        <text class="ci-title">🔥 练后融入有氧（本周 {{ weekInfo.cardioCount }}/{{ weekInfo.cardioTarget }} 次）</text>
                        <text class="ci-sub">{{ todayHasCardio ? `已融入 ${todayCardioMin} 分钟有氧收尾，可下方切换器械` : '开启后自动追加到本次力量末尾（推荐每周 3 次）' }}</text>
                    </view>
                    <switch :checked="todayHasCardio" color="#FF6B35" @change="onToggleTodayCardio" />
                </view>
                <scroll-view v-if="todayHasCardio" scroll-x class="ci-presets" :show-scrollbar="false">
                    <view class="ci-preset-row">
                        <text
                            v-for="(p, idx) in cardioPresets"
                            :key="p.id"
                            class="ci-chip"
                            :class="{ active: selectedCardioIdx === idx }"
                            @click="selectCardioPreset(idx)"
                        >{{ p.label }} {{ p.reps }}m</text>
                    </view>
                </scroll-view>
            </view>

            <button class="btn-start" @click="handleStartToday">
                {{ activeWorkout ? '⚡ 继续当前训练' : `⚡ 开始${todayPlan.name || '今日训练'}` }}
            </button>
        </view>

        <!-- 360° 全身 3D 肌肉热力图入口舞台 -->
        <view class="section-head mt-lg">
            <view class="head-left">
                <view class="gold-bar"></view>
                <text class="section-title">360° 全身 3D 肌肉热力图</text>
            </view>
            <text class="section-link" @click="goMuscle3D('week_actual')">360° 无死角查看 ›</text>
        </view>
        <view class="card heat-card" @click="goMuscle3D('week_actual')">
            <view class="heat-stage">
                <image :src="heatSvgFront" class="heat-img" mode="aspectFit" />
                <image :src="heatSvgBack" class="heat-img" mode="aspectFit" />
            </view>
            <view class="heat-info">
                <view class="heat-kpi-row">
                    <view class="heat-kpi">
                        <text class="heat-kpi-val">{{ weekHeat.totalSets }}</text>
                        <text class="heat-kpi-lbl">本周完成组</text>
                    </view>
                    <view class="heat-kpi">
                        <text class="heat-kpi-val">{{ weekHeat.sessionCount }}</text>
                        <text class="heat-kpi-lbl">训练次数</text>
                    </view>
                </view>
                <view class="heat-legend">
                    <text class="legend-txt">未练</text>
                    <view class="dot d0"></view>
                    <view class="dot d1"></view>
                    <view class="dot d2"></view>
                    <view class="dot d3"></view>
                    <text class="legend-txt red">越练越红</text>
                </view>
                <text class="heat-hint">支持周/月实绩与每周/每月计划切换，360° 旋转看肌肉红度 + AI 短板诊断</text>
                <view class="heat-3d-btn-row">
                    <text class="heat-3d-pill" @click.stop="goMuscle3D('week_actual')">🌐 360° 实绩</text>
                    <text class="heat-3d-pill plan" @click.stop="goMuscle3D('week_plan')">📋 周/月计划预览</text>
                </view>
            </view>
        </view>

        <view class="bottom-spacer"></view>

        <!-- 每日体重录入弹窗（精确到 0.01 kg） -->
        <view v-if="weightModalOpen" class="modal-mask" @click="weightModalOpen = false">
            <view class="modal-box" @click.stop>
                <text class="modal-title">记录今日体重（kg）</text>
                <text class="modal-sub">建议晨起空腹称量，支持精确到 0.01 kg，自动联动每日蛋白质与碳水目标</text>
                <view class="weight-input-wrap">
                    <input
                        v-model="weightInput"
                        type="digit"
                        class="weight-input"
                        placeholder="例如：75.50"
                        placeholder-style="color:#787368"
                        focus
                    />
                    <text class="weight-input-unit">kg</text>
                </view>
                <view class="quick-step-row">
                    <text class="q-step" @click="stepWeightInput(-0.5)">-0.50</text>
                    <text class="q-step" @click="stepWeightInput(-0.1)">-0.10</text>
                    <text class="q-step" @click="stepWeightInput(0.1)">+0.10</text>
                    <text class="q-step" @click="stepWeightInput(0.5)">+0.50</text>
                </view>
                <view class="modal-btns">
                    <button class="m-btn cancel" @click="weightModalOpen = false">取消</button>
                    <button class="m-btn confirm" @click="saveTodayWeight">保存今日体重</button>
                </view>
            </view>
        </view>
    </scroll-view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { PART_COLORS, getExerciseById } from '../../services/exerciseService.js'
import {
    CARDIO_PRESETS,
    getTemplates,
    getTodayPlan,
    applyTemplateToToday,
    toggleTodayPlanCardio,
    hasCardioItem,
    getPlanCardioMinutes,
    getActiveWorkout,
    startWorkoutFromPlan,
    checkAndAutoFinishWorkout,
    consumeAutoFinishNotice,
    getThisWeekOverview,
    getMuscleHeatmapStats,
    getProfileSummary,
} from '../../services/workoutService.js'
import {
    formatKg2,
    getWeightSummary,
    recordWeight,
    getDayDietSummary,
} from '../../services/nutritionService.js'
import { buildMuscleSvgDataUri } from '../../utils/muscleSvg.js'

const cardioPresets = CARDIO_PRESETS
const selectedCardioIdx = ref(0)
const todayPlan = ref({ id: '', heroChar: '胸', name: '', subtitle: '', bodyPart: '胸', estMinutes: 50, items: [] })
const templates = ref([])
const activeWorkout = ref(null)
const weekInfo = ref({ days: [], trainedCount: 0, targetDays: 4, cardioCount: 0, cardioTarget: 3, totalCardioMin: 0 })
const weekHeat = ref({ totalSets: 0, totalCardioMin: 0, sessionCount: 0, intensityMap: {} })
const profile = ref({ uniqueDays: 0, totalSets: 0, monthVolume: 0, totalCardioMin: 0 })
const weightInfo = ref({ latestWeightKg: null, todayWeightKg: null, deltaPrev: null, targetWeightKg: 0, count: 0 })
const dietSummary = ref({ consumed: { kcal: 0, protein: 0, carbs: 0, fat: 0 }, target: { kcal: 2100, proteinG: 140, carbsG: 220, fatG: 60 } })

const weightModalOpen = ref(false)
const weightInput = ref('')

const todayLabel = computed(() => {
    const d = new Date()
    const w = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()]
    return `${d.getMonth() + 1}月${d.getDate()}日 · ${w}`
})

const coreTemplates = computed(() => {
    const ids = ['tpl_chest', 'tpl_back', 'tpl_shoulder', 'tpl_legs']
    const core = ids.map((id) => templates.value.find((t) => t.id === id)).filter(Boolean)
    return core.length >= 4 ? core : templates.value.slice(0, 4)
})

const extraTemplates = computed(() => {
    const coreSet = new Set(coreTemplates.value.map((t) => t.id))
    return templates.value.filter((t) => !coreSet.has(t.id))
})

const todayHasCardio = computed(() => hasCardioItem(todayPlan.value))
const todayCardioMin = computed(() => getPlanCardioMinutes(todayPlan.value))

const previewItems = computed(() => {
    return (todayPlan.value.items || []).slice(0, 4).map((it) => {
        const ex = getExerciseById(it.exerciseId)
        return {
            exerciseId: it.exerciseId,
            name: ex ? ex.name : '动作',
            bodyPart: ex ? ex.bodyPart : '',
            thumb: ex?.media?.thumb || '',
            metricType: ex?.metricType || 'weight_reps',
        }
    })
})

const heatSvgFront = computed(() => buildMuscleSvgDataUri('FRONT', weekHeat.value.intensityMap || {}, true))
const heatSvgBack = computed(() => buildMuscleSvgDataUri('BACK', weekHeat.value.intensityMap || {}, true))

function partAccent(part) {
    return PART_COLORS[part] || '#D4AF37'
}

function tplHasCardio(tpl) {
    return hasCardioItem(tpl)
}

function loadAll() {
    checkAndAutoFinishWorkout()
    const notice = consumeAutoFinishNotice()
    if (notice && notice.message) {
        uni.showModal({
            title: notice.type === 'saved' ? '已自动结算上次训练' : '已自动清理超时训练',
            content: notice.message,
            showCancel: false,
            confirmText: '知道了',
            confirmColor: '#9E7B1F',
        })
    }
    templates.value = getTemplates()
    todayPlan.value = getTodayPlan()
    activeWorkout.value = getActiveWorkout()
    weekInfo.value = getThisWeekOverview()
    weekHeat.value = getMuscleHeatmapStats('week')
    profile.value = getProfileSummary()
    weightInfo.value = getWeightSummary()
    dietSummary.value = getDayDietSummary()
}

onShow(() => {
    loadAll()
})

function openWeightModal() {
    weightInput.value = weightInfo.value.todayWeightKg
        ? weightInfo.value.todayWeightKg.toFixed(2)
        : (weightInfo.value.latestWeightKg ? weightInfo.value.latestWeightKg.toFixed(2) : '')
    weightModalOpen.value = true
}

function stepWeightInput(delta) {
    const base = Number(weightInput.value) || weightInfo.value.latestWeightKg || 70
    const next = Math.max(30, Math.min(250, Math.round((base + delta) * 100) / 100))
    weightInput.value = next.toFixed(2)
}

function saveTodayWeight() {
    const val = Number(weightInput.value)
    if (!Number.isFinite(val) || val < 25 || val > 300) {
        uni.showToast({ title: '请输入 25~300 kg 之间的体重', icon: 'none' })
        return
    }
    recordWeight(val)
    weightModalOpen.value = false
    weightInfo.value = getWeightSummary()
    dietSummary.value = getDayDietSummary()
    uni.showToast({ title: `已记录今日体重 ${val.toFixed(2)} kg`, icon: 'success' })
}

function onToggleTodayCardio(e) {
    const checked = Boolean(e?.detail?.value)
    todayPlan.value = toggleTodayPlanCardio(checked, selectedCardioIdx.value)
    templates.value = getTemplates()
}

function selectCardioPreset(idx) {
    selectedCardioIdx.value = idx
    todayPlan.value = toggleTodayPlanCardio(true, idx)
    templates.value = getTemplates()
}

function handleStartToday() {
    if (activeWorkout.value) {
        uni.navigateTo({ url: '/pages/workout/active' })
        return
    }
    if (!todayPlan.value.items || todayPlan.value.items.length === 0) {
        uni.showToast({ title: '请先往今日计划添加动作', icon: 'none' })
        editTodayPlan()
        return
    }
    startWorkoutFromPlan(todayPlan.value)
    uni.navigateTo({ url: '/pages/workout/active' })
}

function resumeWorkout() {
    uni.navigateTo({ url: '/pages/workout/active' })
}

function selectTemplate(tpl) {
    todayPlan.value = applyTemplateToToday(tpl.id)
    uni.showToast({ title: `已切换今日主训：${tpl.name}`, icon: 'none' })
}

function startTemplateNow(tpl) {
    if (activeWorkout.value) {
        uni.showModal({
            title: '当前有未完成训练',
            content: `是否先继续「${activeWorkout.value.title}」，还是用「${tpl.name}」覆盖开练？`,
            confirmText: '覆盖开练',
            cancelText: '继续原训练',
            success: (res) => {
                if (res.confirm) {
                    applyTemplateToToday(tpl.id)
                    startWorkoutFromPlan(tpl)
                    uni.navigateTo({ url: '/pages/workout/active' })
                } else {
                    uni.navigateTo({ url: '/pages/workout/active' })
                }
            },
        })
        return
    }
    applyTemplateToToday(tpl.id)
    startWorkoutFromPlan(tpl)
    uni.navigateTo({ url: '/pages/workout/active' })
}

function editTodayPlan() {
    uni.navigateTo({ url: '/pages/plan/edit?mode=today' })
}

function createNewTemplate() {
    uni.navigateTo({ url: '/pages/plan/edit?mode=new' })
}

function openExerciseDetail(id) {
    uni.navigateTo({ url: `/pages/exercise/detail?id=${encodeURIComponent(id)}` })
}

function goMuscle3D(mode = 'week_actual') {
    uni.navigateTo({ url: `/pages/muscle3d/index?mode=${mode}` })
}

function goDiet(tab = 'log') {
    uni.navigateTo({ url: `/pages/diet/index?tab=${tab}` })
}

function goMine() {
    uni.switchTab({ url: '/pages/mine/index' })
}
</script>

<style lang="scss" scoped>
.page {
    min-height: 100vh;
    background-color: $mf-bg;
    padding: 20rpx 26rpx 0;
}

.header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 22rpx;
}
.brand-row {
    display: flex;
    align-items: center;
    gap: 16rpx;
}
.logo-wrap {
    width: 80rpx;
    height: 80rpx;
    border-radius: 22rpx;
    border: 2rpx solid $mf-border-luxe;
    overflow: hidden;
    box-shadow: $mf-glow-gold;
    background-color: #080A0F;
}
.brand-logo { width: 100%; height: 100%; display: block; }
.brand-text { display: flex; flex-direction: column; }
.brand-name-row { display: flex; align-items: center; gap: 10rpx; }
.brand-title { font-size: 38rpx; font-weight: 800; color: $mf-text; }
.brand-pro {
    font-size: 18rpx; font-weight: 800; color: $mf-text-on-gold;
    background: $mf-grad-gold-shine; padding: 3rpx 12rpx; border-radius: 8rpx;
}
.brand-date { font-size: 21rpx; color: $mf-text-muted; margin-top: 4rpx; }
.profile-chip {
    display: flex; align-items: baseline; gap: 4rpx;
    padding: 10rpx 20rpx; border-radius: $mf-radius-pill;
    background: $mf-grad-card-luxe; border: 2rpx solid $mf-border;
}
.profile-num { font-size: 30rpx; font-weight: 800; color: $mf-gold-bright; font-variant-numeric: tabular-nums; }
.profile-unit { font-size: 20rpx; color: $mf-text-muted; }

.resume-banner {
    display: flex; align-items: center; justify-content: space-between;
    background: linear-gradient(115deg, rgba(212, 175, 55, 0.22), rgba(34, 197, 94, 0.14));
    border: 2rpx solid $mf-border-luxe; border-radius: $mf-radius-md;
    padding: 16rpx 22rpx; margin-bottom: 20rpx; box-shadow: $mf-glow-gold;
}
.resume-left { display: flex; align-items: center; gap: 14rpx; }
.pulse-dot { width: 16rpx; height: 16rpx; border-radius: 50%; background-color: $mf-success; box-shadow: 0 0 12rpx rgba(34, 197, 94, 0.8); }
.resume-copy { display: flex; flex-direction: column; }
.resume-tag { font-size: 18rpx; color: $mf-success-text; font-weight: 700; }
.resume-title { font-size: 26rpx; color: $mf-text; font-weight: 800; }
.resume-cta {
    font-size: 23rpx; color: $mf-text-on-gold; background: $mf-grad-gold-shine;
    padding: 10rpx 20rpx; border-radius: $mf-radius-pill; font-weight: 800;
}

.card {
    background: $mf-grad-card-luxe;
    border: 2rpx solid $mf-border-subtle;
    border-radius: $mf-radius-lg;
    padding: 22rpx;
    margin-bottom: 22rpx;
    box-shadow: $mf-glow-card;
}
.card-head {
    display: flex; align-items: center; justify-content: space-between; margin-bottom: 18rpx;
}
.head-left { display: flex; align-items: center; gap: 10rpx; }
.gold-bar { width: 8rpx; height: 26rpx; border-radius: 6rpx; background: $mf-grad-gold-shine; }
.card-title { font-size: 27rpx; font-weight: 700; color: $mf-text; }
.week-badges { display: flex; align-items: center; gap: 12rpx; }
.cardio-pill {
    font-size: 20rpx; font-weight: 800; color: $mf-cardio-bright;
    background-color: $mf-cardio-bg; padding: 4rpx 14rpx; border-radius: $mf-radius-pill;
}
.cardio-pill.reached {
    color: $mf-success-text; background-color: $mf-success-bg;
}
.week-num { font-size: 32rpx; font-weight: 800; color: $mf-gold-bright; font-variant-numeric: tabular-nums; }
.week-den { font-size: 21rpx; color: $mf-text-muted; }
.week-days { display: flex; justify-content: space-between; margin-bottom: 16rpx; }
.day-col { display: flex; flex-direction: column; align-items: center; gap: 8rpx; }
.day-label { font-size: 20rpx; color: $mf-text-muted; }
.day-label.today { color: $mf-gold-bright; font-weight: 800; }
.day-circle {
    position: relative; width: 52rpx; height: 52rpx; border-radius: 50%;
    background-color: $mf-surface-elevated; border: 2rpx solid $mf-border-subtle;
    display: flex; align-items: center; justify-content: center;
}
.day-circle.done { background-color: $mf-success; border-color: $mf-success; }
.day-circle.today { border: 3rpx solid $mf-gold-bright; background-color: $mf-gold-soft; }
.today-core { width: 12rpx; height: 12rpx; border-radius: 50%; background-color: $mf-gold-bright; }
.day-check { color: #091B10; font-size: 24rpx; font-weight: 800; }
.day-fire { position: absolute; right: -8rpx; top: -8rpx; font-size: 18rpx; }
.week-bar-track { height: 8rpx; background-color: $mf-surface-elevated; border-radius: $mf-radius-pill; overflow: hidden; }
.week-bar-fill { height: 100%; background: $mf-grad-gold-shine; border-radius: $mf-radius-pill; }

/* 体重 + 干净饮食联动卡 */
.body-card { border-color: $mf-border; }
.weight-top { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; }
.weight-left { flex: 1; min-width: 0; }
.weight-title-row { display: flex; align-items: center; gap: 10rpx; }
.weight-label { font-size: 23rpx; font-weight: 700; color: $mf-text-secondary; }
.weight-today-tag {
    font-size: 18rpx; font-weight: 700; color: $mf-success-text;
    background-color: $mf-success-bg; padding: 2rpx 10rpx; border-radius: 99rpx;
}
.weight-todo-tag {
    font-size: 18rpx; font-weight: 700; color: $mf-gold-bright;
    background-color: $mf-gold-soft; padding: 2rpx 10rpx; border-radius: 99rpx;
}
.weight-val-row { display: flex; align-items: baseline; gap: 8rpx; margin-top: 6rpx; }
.weight-val { font-size: 52rpx; font-weight: 800; color: $mf-gold-bright; line-height: 1.05; font-variant-numeric: tabular-nums; }
.weight-unit { font-size: 22rpx; color: $mf-text-muted; font-weight: 700; }
.weight-delta {
    font-size: 20rpx; font-weight: 800; padding: 2rpx 10rpx; border-radius: 99rpx;
    font-variant-numeric: tabular-nums;
}
.weight-delta.down { color: $mf-success-text; background-color: $mf-success-bg; }
.weight-delta.up { color: #FDBA74; background-color: rgba(245, 158, 11, 0.16); }
.weight-hint { display: block; font-size: 20rpx; color: $mf-text-muted; margin-top: 6rpx; }
.btn-log-weight {
    flex-shrink: 0; margin: 0; padding: 0 24rpx; height: 68rpx; line-height: 68rpx;
    border-radius: $mf-radius-pill; background: $mf-grad-gold-shine;
    color: $mf-text-on-gold; font-size: 23rpx; font-weight: 800; border: none;
}
.btn-log-weight::after { border: none; }

.diet-strip {
    margin-top: 18rpx; padding-top: 16rpx; border-top: 2rpx solid $mf-border-subtle;
}
.diet-macros {
    display: flex; justify-content: space-between; margin-bottom: 14rpx;
}
.macro-cell { flex: 1; text-align: center; }
.macro-val { display: block; font-size: 28rpx; font-weight: 800; color: $mf-text; font-variant-numeric: tabular-nums; }
.macro-val.gold { color: $mf-gold-bright; }
.macro-val.carb { color: #38BDF8; }
.macro-den { font-size: 19rpx; color: $mf-text-muted; font-weight: 600; }
.macro-lbl { display: block; font-size: 19rpx; color: $mf-text-muted; margin-top: 3rpx; }
.diet-actions { display: flex; gap: 12rpx; }
.diet-btn {
    flex: 1; margin: 0; height: 66rpx; line-height: 66rpx;
    border-radius: $mf-radius-pill; font-size: 23rpx; font-weight: 800; border: none;
}
.diet-btn::after { border: none; }
.diet-btn.primary { background: $mf-grad-gold-shine; color: $mf-text-on-gold; }
.diet-btn.outline { background-color: $mf-gold-soft; color: $mf-gold-bright; border: 2rpx solid $mf-border; }

.section-head {
    display: flex; align-items: center; justify-content: space-between; margin-bottom: 14rpx;
}
.mt-lg { margin-top: 24rpx; }
.section-title { font-size: 30rpx; font-weight: 800; color: $mf-text; }
.section-link { font-size: 22rpx; color: $mf-gold-bright; font-weight: 700; }

/* 2x2 大字分化卡片：胸 / 背 / 肩 / 腿 */
.split-grid {
    display: flex; flex-wrap: wrap; justify-content: space-between; gap: 16rpx;
    margin-bottom: 22rpx;
}
.split-card {
    position: relative; overflow: hidden;
    width: calc(50% - 8rpx);
    background: $mf-grad-card-luxe;
    border: 2rpx solid $mf-border-subtle;
    border-radius: $mf-radius-lg;
    padding: 20rpx;
    display: flex; flex-direction: column;
    box-shadow: $mf-glow-card;
}
.split-card.active {
    border-color: $mf-border-luxe;
    background: $mf-grad-hero;
    box-shadow: $mf-glow-gold;
}
.split-watermark {
    position: absolute; right: -8rpx; bottom: -18rpx;
    font-size: 150rpx; font-weight: 900; line-height: 1;
    color: rgba(243, 217, 126, 0.08);
    pointer-events: none;
}
.split-top { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12rpx; }
.split-big-badge {
    width: 82rpx; height: 82rpx; border-radius: 22rpx;
    border: 3rpx solid $mf-gold;
    background: rgba(212, 175, 55, 0.12);
    display: flex; align-items: center; justify-content: center;
}
.split-big-char { font-size: 46rpx; font-weight: 900; line-height: 1; }
.split-tags { display: flex; flex-direction: column; align-items: flex-end; gap: 6rpx; }
.split-cardio-tag {
    font-size: 17rpx; font-weight: 800; color: #FFFFFF;
    background: $mf-grad-cardio; padding: 2rpx 10rpx; border-radius: 99rpx;
}
.split-cnt { font-size: 19rpx; color: $mf-text-muted; }
.split-name { font-size: 30rpx; font-weight: 800; color: $mf-text; }
.split-sub {
    font-size: 20rpx; color: $mf-text-muted; margin-top: 6rpx; margin-bottom: 16rpx;
    line-height: 1.35; min-height: 54rpx;
}
.split-foot {
    margin-top: auto; display: flex; justify-content: space-between; align-items: center;
    padding-top: 10rpx; border-top: 1px solid $mf-border-subtle;
}
.split-time { font-size: 19rpx; color: $mf-text-subtle; }
.split-go { font-size: 22rpx; font-weight: 800; color: $mf-gold-bright; }

.extra-scroll { white-space: nowrap; margin-bottom: 20rpx; }
.extra-row { display: flex; gap: 12rpx; }
.extra-chip {
    display: flex; align-items: center; gap: 10rpx;
    padding: 12rpx 18rpx; border-radius: $mf-radius-pill;
    background-color: $mf-surface; border: 2rpx solid $mf-border-subtle;
    flex-shrink: 0;
}
.extra-chip.active { border-color: $mf-border-luxe; background-color: $mf-gold-soft; }
.extra-char { font-size: 24rpx; font-weight: 800; color: $mf-gold-bright; }
.extra-name { font-size: 22rpx; font-weight: 700; color: $mf-text; }
.extra-go { font-size: 20rpx; color: $mf-gold-bright; font-weight: 800; }

.hero-card {
    background: $mf-grad-hero; border: 2rpx solid $mf-border-luxe;
    border-radius: $mf-radius-xl; padding: 26rpx; margin-bottom: 24rpx; box-shadow: $mf-glow-card;
}
.hero-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12rpx; }
.hero-pill-row { display: flex; align-items: center; gap: 12rpx; }
.hero-badge {
    font-size: 22rpx; font-weight: 900; color: $mf-text-on-gold;
    padding: 4rpx 18rpx; border-radius: $mf-radius-pill;
}
.hero-tag { font-size: 22rpx; color: $mf-gold-bright; font-weight: 700; }
.hero-edit {
    font-size: 22rpx; color: $mf-text-secondary; padding: 6rpx 16rpx;
    border-radius: $mf-radius-pill; background-color: rgba(255, 255, 255, 0.06);
}
.hero-title { display: block; font-size: 44rpx; font-weight: 800; color: $mf-text; line-height: 1.2; }
.hero-sub { display: block; font-size: 22rpx; color: $mf-text-secondary; margin-top: 6rpx; margin-bottom: 20rpx; }
.hero-thumbs { display: flex; gap: 12rpx; margin-bottom: 20rpx; }
.thumb-chip { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 6rpx; }
.thumb-img-box {
    position: relative; width: 100%; height: 112rpx; background-color: #FFFFFF;
    border: 2rpx solid $mf-border; border-radius: 18rpx; overflow: hidden;
    display: flex; align-items: center; justify-content: center;
}
.thumb-img { width: 100rpx; height: 100rpx; }
.thumb-cardio-tag {
    position: absolute; right: 4rpx; bottom: 4rpx; font-size: 16rpx; font-weight: 800;
    color: #FFFFFF; background: $mf-grad-cardio; padding: 2rpx 8rpx; border-radius: 6rpx;
}
.thumb-name {
    font-size: 19rpx; color: $mf-text-secondary; max-width: 132rpx;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.thumb-more {
    width: 96rpx; height: 112rpx; border-radius: 18rpx;
    background-color: $mf-gold-soft; border: 2rpx solid $mf-border;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
}
.thumb-more-num { font-size: 26rpx; font-weight: 800; color: $mf-gold-bright; }
.thumb-more-txt { font-size: 18rpx; color: $mf-text-muted; }

.cardio-integrate-bar {
    padding: 16rpx 18rpx; border-radius: 20rpx; margin-bottom: 20rpx;
    background-color: rgba(255, 107, 53, 0.08);
    border: 2rpx solid rgba(255, 107, 53, 0.28);
}
.ci-top { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.ci-copy { flex: 1; min-width: 0; }
.ci-title { display: block; font-size: 23rpx; font-weight: 800; color: $mf-cardio-bright; }
.ci-sub { display: block; font-size: 19rpx; color: $mf-text-secondary; margin-top: 4rpx; }
.ci-presets { white-space: nowrap; margin-top: 12rpx; }
.ci-preset-row { display: flex; gap: 10rpx; }
.ci-chip {
    font-size: 20rpx; font-weight: 700; color: $mf-text-secondary;
    background-color: $mf-surface; border: 2rpx solid $mf-border-subtle;
    padding: 6rpx 16rpx; border-radius: $mf-radius-pill; flex-shrink: 0;
}
.ci-chip.active {
    color: #FFFFFF; background: $mf-grad-cardio; border-color: transparent;
}

.btn-start {
    width: 100%; height: 90rpx; line-height: 90rpx; border-radius: $mf-radius-pill;
    background: $mf-grad-gold-shine; color: $mf-text-on-gold;
    font-size: 30rpx; font-weight: 800; border: none; box-shadow: $mf-glow-gold;
}
.btn-start::after { border: none; }

.heat-card { display: flex; align-items: center; gap: 22rpx; border-color: $mf-border; }
.heat-stage {
    display: flex; gap: 6rpx; padding: 12rpx 10rpx;
    background-color: $mf-anatomy-bg; border: 2rpx solid $mf-border;
    border-radius: 22rpx; flex-shrink: 0;
}
.heat-img { width: 106rpx; height: 224rpx; }
.heat-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 12rpx; }
.heat-kpi-row { display: flex; gap: 20rpx; }
.heat-kpi { display: flex; flex-direction: column; }
.heat-kpi-val { font-size: 42rpx; font-weight: 800; color: $mf-gold-bright; line-height: 1.1; font-variant-numeric: tabular-nums; }
.heat-kpi-lbl { font-size: 20rpx; color: $mf-text-muted; margin-top: 3rpx; }
.heat-legend { display: flex; align-items: center; gap: 8rpx; }
.legend-txt { font-size: 19rpx; color: $mf-text-muted; }
.legend-txt.red { color: #FF6B78; font-weight: 700; }
.dot { width: 20rpx; height: 11rpx; border-radius: 4rpx; }
.d0 { background-color: #3F4756; }
.d1 { background-color: #C94A38; }
.d2 { background-color: #EF302E; }
.d3 { background-color: #FF1830; }
.heat-hint { font-size: 20rpx; color: $mf-text-secondary; line-height: 1.45; }
.heat-3d-btn-row { display: flex; gap: 10rpx; margin-top: 4rpx; }
.heat-3d-pill {
    font-size: 20rpx; font-weight: 800; color: $mf-text-on-gold;
    background: $mf-grad-gold-shine; padding: 7rpx 14rpx; border-radius: $mf-radius-pill;
}
.heat-3d-pill.plan {
    color: $mf-gold-bright; background-color: $mf-gold-soft; border: 2rpx solid $mf-border;
}

.modal-mask {
    position: fixed; z-index: 50; inset: 0;
    background-color: rgba(5, 7, 11, 0.80);
    display: flex; align-items: center; justify-content: center; padding: 32rpx;
}
.modal-box {
    width: 100%; max-width: 640rpx; padding: 28rpx;
    background: $mf-grad-card-luxe; border: 2rpx solid $mf-border-luxe;
    border-radius: $mf-radius-xl; box-shadow: $mf-glow-card;
}
.modal-title { display: block; font-size: 34rpx; font-weight: 800; color: $mf-text; }
.modal-sub { display: block; font-size: 22rpx; color: $mf-text-secondary; margin-top: 8rpx; line-height: 1.5; }
.weight-input-wrap {
    display: flex; align-items: center; gap: 12rpx;
    margin-top: 22rpx; padding: 14rpx 20rpx;
    border-radius: $mf-radius-md; background-color: $mf-bg; border: 2rpx solid $mf-border;
}
.weight-input { flex: 1; font-size: 46rpx; font-weight: 800; color: $mf-gold-bright; height: 70rpx; }
.weight-input-unit { font-size: 28rpx; font-weight: 700; color: $mf-text-muted; }
.quick-step-row { display: flex; gap: 10rpx; margin-top: 14rpx; }
.q-step {
    flex: 1; text-align: center; padding: 10rpx 0; border-radius: $mf-radius-pill;
    background-color: $mf-surface-elevated; color: $mf-text-secondary; font-size: 22rpx; font-weight: 700;
}
.modal-btns { display: flex; gap: 14rpx; margin-top: 24rpx; }
.m-btn { flex: 1; margin: 0; height: 76rpx; line-height: 76rpx; border-radius: $mf-radius-pill; font-size: 25rpx; font-weight: 800; border: none; }
.m-btn::after { border: none; }
.m-btn.cancel { background-color: $mf-surface-elevated; color: $mf-text-secondary; }
.m-btn.confirm { background: $mf-grad-gold-shine; color: $mf-text-on-gold; }

.bottom-spacer { height: 44rpx; }
</style>
