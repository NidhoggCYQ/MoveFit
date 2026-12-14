<template>
    <scroll-view scroll-y class="page">
        <!-- 顶部 4 视角周期切换（本周实绩 / 本月实绩 / 每周计划 / 每月计划） -->
        <view class="mode-bar">
            <view
                v-for="m in modes"
                :key="m.key"
                class="mode-pill"
                :class="{ active: activeMode === m.key }"
                @click="switchMode(m.key)"
            >
                <text class="mode-txt">{{ m.label }}</text>
            </view>
        </view>

        <!-- 360° 全身 3D 肌肉热力图主舞台 -->
        <view class="stage-card">
            <view class="stage-head">
                <view class="stage-head-left">
                    <text class="stage-title">{{ currentModeMeta.title }}</text>
                    <text class="stage-sub">已点亮 {{ report.trainedCount }} / {{ report.totalZones }} 块解剖肌群 · 共 {{ rawStats.totalSets }} 组</text>
                </view>
                <text class="fullscreen-btn" @click="openFullscreen3D">全屏 360° ⤢</text>
            </view>

            <!-- H5 / Android APK / iPhone PWA：页内直接嵌入 60fps 360° WebGL 3D 肌肉模型 -->
            <!-- #ifdef H5 -->
            <view class="iframe-wrap">
                <iframe
                    ref="iframeRef"
                    :src="embedViewerUrl"
                    class="stage-iframe"
                    frameborder="0"
                    @load="onIframeLoad"
                ></iframe>
            </view>
            <!-- #endif -->

            <!-- HarmonyOS NEXT：ArkWeb 全屏 3D 舞台入口 + 同步正背热力预览 -->
            <!-- #ifdef APP-HARMONY -->
            <view class="harmony-3d-box" @click="openFullscreen3D">
                <view class="harmony-preview-row">
                    <image :src="svgFront" class="harmony-svg" mode="aspectFit" />
                    <image :src="svgBack" class="harmony-svg" mode="aspectFit" />
                </view>
                <view class="harmony-3d-cta">
                    <text class="harmony-cta-title">🌐 点击进入 360° 全身 3D 解剖肌肉视图</text>
                    <text class="harmony-cta-sub">单指 360° 无死角旋转 · 双指缩放 · 点击任意肌肉查训练程度</text>
                </view>
            </view>
            <!-- #endif -->

            <!-- 热力图例：未练无色 -> 越练越红 -->
            <view class="legend-row">
                <text class="legend-cap">未练（无色）</text>
                <view class="legend-bar"></view>
                <text class="legend-cap hot">越练越红</text>
            </view>
        </view>

        <!-- AI 肌群短板智能诊断卡 -->
        <view class="card ai-card">
            <view class="card-head">
                <view class="head-left">
                    <view class="gold-bar"></view>
                    <text class="card-title">AI 肌群短板与薄弱点分析</text>
                </view>
                <text class="ai-cfg-link" @click="goAiSettings">{{ aiReady ? activeModelShort : '去配 Key ›' }}</text>
            </view>
            <text class="ai-desc">
                基于上方「{{ currentModeMeta.label }}」全身 21 个肌群的红度分布，让 AI 找出被忽略的肌群与前后链失衡风险，并推荐补强动作。
            </text>
            <button class="btn-ai" :loading="aiLoading" :disabled="aiLoading" @click="runAiAnalysis">
                {{ aiLoading ? 'AI 教练正在诊断全身肌群...' : '🧠 让 AI 分析我还缺哪些训练' }}
            </button>

            <view v-if="aiError" class="ai-error">
                <text class="ai-error-txt">{{ aiError }}</text>
                <text class="ai-error-link" @click="goAiSettings">去设置阿里云百炼 / DeepSeek Key ›</text>
            </view>

            <view v-if="aiResult" class="ai-result">
                <view class="ai-score-row">
                    <view class="ai-score-circle">
                        <text class="ai-score-val">{{ aiResult.score }}</text>
                        <text class="ai-score-lbl">均衡分</text>
                    </view>
                    <view class="ai-score-copy">
                        <text class="ai-headline">{{ aiResult.headline }}</text>
                        <text class="ai-model-tag">由 {{ aiResult.modelUsed }} 生成</text>
                    </view>
                </view>

                <view v-if="aiResult.strongAreas.length" class="ai-block">
                    <text class="ai-block-title good">✓ 当前练得扎实的优势部位</text>
                    <text v-for="(s, i) in aiResult.strongAreas" :key="i" class="ai-bullet">• {{ s }}</text>
                </view>

                <view v-if="aiResult.weakAreas.length" class="ai-block">
                    <text class="ai-block-title warn">⚠ 缺失 / 欠练短板与补强建议</text>
                    <view v-for="(w, i) in aiResult.weakAreas" :key="i" class="weak-item">
                        <view class="weak-top">
                            <text class="weak-muscle">{{ w.muscle }}</text>
                            <text class="weak-sets">{{ w.setsTip }}</text>
                        </view>
                        <text class="weak-issue">{{ w.issue }}</text>
                        <view class="weak-foot">
                            <text class="weak-ex">推荐补强：{{ w.fixExercise }}</text>
                            <text v-if="w.exerciseId" class="weak-add-btn" @click="addFixToToday(w)">+ 加入今日计划</text>
                        </view>
                    </view>
                </view>

                <view v-if="aiResult.nextStep" class="ai-next-box">
                    <text class="ai-next-lbl">下周调整建议</text>
                    <text class="ai-next-txt">{{ aiResult.nextStep }}</text>
                </view>
            </view>
        </view>

        <!-- 全身 21 解剖肌群热力明细 -->
        <view class="card">
            <view class="card-head">
                <view class="head-left">
                    <view class="gold-bar"></view>
                    <text class="card-title">全身 21 块肌群刺激程度</text>
                </view>
                <text class="zone-stat-pill">未练 {{ report.untrainedZones.length }} 块</text>
            </view>

            <view v-for="z in sortedZones" :key="z.key" class="zone-row" :class="{ cold: z.sets <= 0 }">
                <view class="zone-left">
                    <view class="zone-dot" :style="{ backgroundColor: heatColor(z.heat) }"></view>
                    <text class="zone-name">{{ z.name }}</text>
                </view>
                <view class="zone-track">
                    <view class="zone-fill" :style="{ width: z.pct + '%', backgroundColor: heatColor(z.heat) }"></view>
                </view>
                <text class="zone-val">{{ z.sets > 0 ? `${z.sets}组` : '未练' }}</text>
            </view>
        </view>

        <view class="foot-credit">
            <text class="credit-txt">3D 解剖模型致谢：Heatsy Body Model / Z-Anatomy / BodyParts3D（CC BY-SA 4.0）</text>
        </view>
    </scroll-view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { storageRepo } from '../../repositories/storageRepo.js'
import {
    getMuscleHeatmapStats,
    getPlanMuscleHeatmapStats,
    getThisWeekOverview,
    addExerciseToTodayPlan,
} from '../../services/workoutService.js'
import { build3DMuscleReport } from '../../utils/muscle3dMap.js'
import { buildMuscleSvgDataUri } from '../../utils/muscleSvg.js'
import { analyzeMuscleShortcomings, getActiveTextEndpoint } from '../../services/aiService.js'

const modes = [
    { key: 'week_actual', label: '本周实绩', title: '本周实际已练肌群', period: 'week', isPlan: false },
    { key: 'month_actual', label: '本月实绩', title: '本月累计已练肌群', period: 'month', isPlan: false },
    { key: 'week_plan', label: '每周计划', title: '每周计划覆盖肌群', period: 'week', isPlan: true },
    { key: 'month_plan', label: '每月计划', title: '每月计划累计覆盖', period: 'month', isPlan: true },
]

const activeMode = ref('week_actual')
const rawStats = ref({ totalSets: 0, totalCardioMin: 0, sessionCount: 0, intensityMap: {}, muscleSets: {} })
const report = ref(build3DMuscleReport({}, 'week'))
const iframeRef = ref(null)
const embedViewerUrl = ref('/static/muscle3d/viewer.html')

const aiReady = ref(false)
const activeModelShort = ref('')
const aiLoading = ref(false)
const aiError = ref('')
const aiResult = ref(null)

const currentModeMeta = computed(() => modes.find((m) => m.key === activeMode.value) || modes[0])
const sortedZones = computed(() => [...(report.value.zones || [])].sort((a, b) => b.heat - a.heat))
const svgFront = computed(() => buildMuscleSvgDataUri('FRONT', rawStats.value.intensityMap || {}, true))
const svgBack = computed(() => buildMuscleSvgDataUri('BACK', rawStats.value.intensityMap || {}, true))

function heatColor(h) {
    if (!h || h <= 0.01) return '#3F4756'
    if (h < 0.35) return '#C94A38'
    if (h < 0.7) return '#EF302E'
    return '#FF1830'
}

function refreshData() {
    const m = currentModeMeta.value
    const st = m.isPlan ? getPlanMuscleHeatmapStats(m.period) : getMuscleHeatmapStats(m.period)
    rawStats.value = st
    report.value = build3DMuscleReport(st.muscleSets || {}, m.period)
    const ep = getActiveTextEndpoint()
    aiReady.value = ep.ready
    activeModelShort.value = ep.model || ''
    pushHeatToIframe()
}

function pushHeatToIframe() {
    // #ifdef H5
    try {
        const el = iframeRef.value
        if (el && el.contentWindow) {
            el.contentWindow.postMessage({
                type: 'SET_HEAT',
                payload: {
                    compactHeat: report.value.compactHeat,
                    zones: report.value.zones,
                },
            }, '*')
        }
    } catch (_e) {}
    // #endif
}

function onIframeLoad() {
    pushHeatToIframe()
}

function switchMode(key) {
    if (activeMode.value === key) return
    activeMode.value = key
    aiResult.value = null
    aiError.value = ''
    refreshData()
}

function openFullscreen3D() {
    uni.navigateTo({ url: `/pages/muscle3d/stage?mode=${activeMode.value}` })
}

function goAiSettings() {
    uni.navigateTo({ url: '/pages/ai/settings' })
}

async function runAiAnalysis() {
    aiError.value = ''
    aiLoading.value = true
    try {
        const weekOverview = getThisWeekOverview()
        const profile = storageRepo.getBodyProfile()
        aiResult.value = await analyzeMuscleShortcomings({
            modeLabel: currentModeMeta.value.title,
            report: report.value,
            weekOverview,
            profile,
        })
    } catch (err) {
        aiError.value = err?.message || 'AI 分析失败，请检查网络或模型配置'
    } finally {
        aiLoading.value = false
    }
}

function addFixToToday(w) {
    if (!w.exerciseId) return
    addExerciseToTodayPlan(w.exerciseId)
    uni.showToast({ title: `已加入今日计划：${w.fixExercise}`, icon: 'none' })
}

onLoad((options) => {
    if (options?.mode && modes.some((m) => m.key === options.mode)) {
        activeMode.value = options.mode
    }
    const payload = {
        standalone: false,
        compactHeat: build3DMuscleReport(getMuscleHeatmapStats('week').muscleSets || {}, 'week').compactHeat,
    }
    embedViewerUrl.value = `/static/muscle3d/viewer.html#payload=${encodeURIComponent(JSON.stringify(payload))}`
})

onShow(() => {
    refreshData()
})
</script>

<style lang="scss" scoped>
.page {
    min-height: 100vh;
    background-color: $mf-bg;
    padding: 20rpx 24rpx 44rpx;
}

.mode-bar {
    display: flex;
    gap: 8rpx;
    padding: 6rpx;
    background-color: $mf-surface;
    border: 2rpx solid $mf-border;
    border-radius: $mf-radius-pill;
    margin-bottom: 20rpx;
}
.mode-pill {
    flex: 1;
    text-align: center;
    padding: 12rpx 6rpx;
    border-radius: $mf-radius-pill;
}
.mode-pill.active {
    background: $mf-grad-gold-shine;
}
.mode-txt {
    font-size: 22rpx;
    font-weight: 700;
    color: $mf-text-muted;
}
.mode-pill.active .mode-txt {
    color: $mf-text-on-gold;
    font-weight: 800;
}

.stage-card {
    background: $mf-grad-hero;
    border: 2rpx solid $mf-border-luxe;
    border-radius: $mf-radius-xl;
    padding: 22rpx;
    margin-bottom: 22rpx;
    box-shadow: $mf-glow-card;
}
.stage-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 14rpx;
}
.stage-head-left {
    display: flex;
    flex-direction: column;
}
.stage-title {
    font-size: 32rpx;
    font-weight: 800;
    color: $mf-text;
}
.stage-sub {
    font-size: 21rpx;
    color: $mf-text-secondary;
    margin-top: 4rpx;
}
.fullscreen-btn {
    font-size: 22rpx;
    font-weight: 800;
    color: $mf-gold-bright;
    background-color: $mf-gold-soft;
    border: 2rpx solid $mf-border;
    padding: 8rpx 18rpx;
    border-radius: $mf-radius-pill;
}

.iframe-wrap {
    width: 100%;
    height: 760rpx;
    border-radius: 26rpx;
    overflow: hidden;
    border: 2rpx solid $mf-border;
    background-color: #07090D;
}
.stage-iframe {
    width: 100%;
    height: 100%;
    display: block;
    border: none;
}

.harmony-3d-box {
    border-radius: 26rpx;
    border: 2rpx solid $mf-border;
    background-color: #0B0E17;
    padding: 20rpx;
}
.harmony-preview-row {
    display: flex;
    justify-content: center;
    gap: 24rpx;
    margin-bottom: 18rpx;
}
.harmony-svg {
    width: 240rpx;
    height: 440rpx;
}
.harmony-3d-cta {
    background: $mf-grad-gold-shine;
    border-radius: 20rpx;
    padding: 18rpx 20rpx;
    text-align: center;
}
.harmony-cta-title {
    display: block;
    font-size: 28rpx;
    font-weight: 800;
    color: $mf-text-on-gold;
}
.harmony-cta-sub {
    display: block;
    font-size: 20rpx;
    color: #2A2008;
    margin-top: 4rpx;
}

.legend-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14rpx;
    margin-top: 14rpx;
}
.legend-cap {
    font-size: 20rpx;
    color: $mf-text-muted;
}
.legend-cap.hot {
    color: #FF6B78;
    font-weight: 700;
}
.legend-bar {
    width: 220rpx;
    height: 12rpx;
    border-radius: 99rpx;
    background: linear-gradient(90deg, #3F4756 0%, #C94A38 35%, #EF302E 70%, #FF1830 100%);
}

.card {
    background: $mf-grad-card-luxe;
    border: 2rpx solid $mf-border-subtle;
    border-radius: $mf-radius-lg;
    padding: 24rpx;
    margin-bottom: 22rpx;
}
.ai-card {
    border-color: $mf-border;
}
.card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 14rpx;
}
.head-left {
    display: flex;
    align-items: center;
    gap: 10rpx;
}
.gold-bar {
    width: 8rpx;
    height: 28rpx;
    border-radius: 6rpx;
    background: $mf-grad-gold-shine;
}
.card-title {
    font-size: 29rpx;
    font-weight: 800;
    color: $mf-text;
}
.ai-cfg-link {
    font-size: 21rpx;
    color: $mf-gold-bright;
    font-weight: 700;
}
.ai-desc {
    display: block;
    font-size: 22rpx;
    color: $mf-text-secondary;
    line-height: 1.5;
    margin-bottom: 16rpx;
}
.btn-ai {
    width: 100%;
    height: 82rpx;
    line-height: 82rpx;
    border-radius: $mf-radius-pill;
    background: $mf-grad-gold-shine;
    color: $mf-text-on-gold;
    font-size: 27rpx;
    font-weight: 800;
    border: none;
}
.btn-ai::after { border: none; }

.ai-error {
    margin-top: 14rpx;
    padding: 14rpx;
    border-radius: $mf-radius-sm;
    background-color: $mf-danger-bg;
}
.ai-error-txt {
    display: block;
    font-size: 22rpx;
    color: $mf-danger-text;
}
.ai-error-link {
    display: inline-block;
    margin-top: 8rpx;
    font-size: 22rpx;
    color: $mf-gold-bright;
    font-weight: 700;
}

.ai-result {
    margin-top: 18rpx;
    padding-top: 18rpx;
    border-top: 2rpx solid $mf-border-subtle;
}
.ai-score-row {
    display: flex;
    align-items: center;
    gap: 18rpx;
    margin-bottom: 16rpx;
}
.ai-score-circle {
    width: 104rpx;
    height: 104rpx;
    border-radius: 50%;
    border: 3rpx solid $mf-gold-bright;
    background-color: $mf-gold-soft;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}
.ai-score-val {
    font-size: 38rpx;
    font-weight: 800;
    color: $mf-gold-bright;
    line-height: 1.05;
}
.ai-score-lbl {
    font-size: 18rpx;
    color: $mf-text-secondary;
}
.ai-score-copy {
    flex: 1;
    min-width: 0;
}
.ai-headline {
    display: block;
    font-size: 26rpx;
    font-weight: 800;
    color: $mf-text;
    line-height: 1.4;
}
.ai-model-tag {
    display: block;
    font-size: 19rpx;
    color: $mf-text-muted;
    margin-top: 6rpx;
}

.ai-block {
    margin-top: 14rpx;
}
.ai-block-title {
    display: block;
    font-size: 24rpx;
    font-weight: 800;
    margin-bottom: 8rpx;
}
.ai-block-title.good { color: $mf-success-text; }
.ai-block-title.warn { color: #FCA5A5; }
.ai-bullet {
    display: block;
    font-size: 22rpx;
    color: $mf-text-secondary;
    line-height: 1.55;
}
.weak-item {
    padding: 14rpx;
    border-radius: $mf-radius-sm;
    background-color: $mf-surface;
    border: 2rpx solid rgba(239, 68, 68, 0.25);
    margin-bottom: 10rpx;
}
.weak-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
}
.weak-muscle {
    font-size: 24rpx;
    font-weight: 800;
    color: #FCA5A5;
}
.weak-sets {
    font-size: 20rpx;
    color: $mf-gold-bright;
}
.weak-issue {
    display: block;
    font-size: 21rpx;
    color: $mf-text-secondary;
    margin-top: 6rpx;
    line-height: 1.45;
}
.weak-foot {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 10rpx;
}
.weak-ex {
    font-size: 21rpx;
    color: $mf-text;
    font-weight: 700;
}
.weak-add-btn {
    font-size: 20rpx;
    font-weight: 800;
    color: $mf-text-on-gold;
    background: $mf-grad-gold-shine;
    padding: 5rpx 14rpx;
    border-radius: $mf-radius-pill;
}

.ai-next-box {
    margin-top: 14rpx;
    padding: 14rpx;
    border-radius: $mf-radius-sm;
    background-color: $mf-gold-soft;
    border: 2rpx solid $mf-border;
}
.ai-next-lbl {
    display: block;
    font-size: 20rpx;
    font-weight: 800;
    color: $mf-gold-bright;
    margin-bottom: 4rpx;
}
.ai-next-txt {
    display: block;
    font-size: 22rpx;
    color: $mf-text;
    line-height: 1.5;
}

.zone-stat-pill {
    font-size: 20rpx;
    color: $mf-text-muted;
}
.zone-row {
    display: flex;
    align-items: center;
    gap: 12rpx;
    margin-bottom: 12rpx;
}
.zone-row.cold .zone-name,
.zone-row.cold .zone-val {
    color: $mf-text-subtle;
}
.zone-left {
    width: 240rpx;
    display: flex;
    align-items: center;
    gap: 10rpx;
    flex-shrink: 0;
}
.zone-dot {
    width: 14rpx;
    height: 14rpx;
    border-radius: 50%;
    flex-shrink: 0;
}
.zone-name {
    font-size: 22rpx;
    color: $mf-text-secondary;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.zone-track {
    flex: 1;
    height: 12rpx;
    border-radius: 99rpx;
    background-color: $mf-surface-elevated;
    overflow: hidden;
}
.zone-fill {
    height: 100%;
    border-radius: 99rpx;
}
.zone-val {
    width: 82rpx;
    text-align: right;
    font-size: 21rpx;
    color: $mf-text;
    font-variant-numeric: tabular-nums;
}

.foot-credit {
    padding: 10rpx 12rpx 20rpx;
    text-align: center;
}
.credit-txt {
    font-size: 19rpx;
    color: $mf-text-subtle;
}
</style>
