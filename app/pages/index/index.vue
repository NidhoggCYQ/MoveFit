<template>
    <scroll-view scroll-y class="page">
        <!-- 顶部黑金品牌头 -->
        <view class="header">
            <view class="brand-row">
                <view class="brand-badge">M</view>
                <view class="brand-text">
                    <text class="brand-title">MoveFit</text>
                    <text class="brand-sub">M1 真机 POC 验证台 · {{ platformInfo }}</text>
                </view>
            </view>
            <view class="pill-gold">黑金三端基座</view>
        </view>

        <!-- POC 1：360×360 动态 WebP vs GIF 实播对比 -->
        <view class="card">
            <view class="card-head">
                <text class="card-title">1. 3D 动图播放对比（360×360）</text>
                <text class="badge-tag">省 65% 体积</text>
            </view>
            <text class="card-desc">请观察下方左右两张图在真机上是否都在流畅循环播放：</text>
            <view class="media-grid">
                <view class="media-box">
                    <view class="media-frame">
                        <image
                            class="media-img"
                            :src="currentAnimWebp"
                            mode="aspectFit"
                            @load="webpStatus = '✅ 已加载'"
                            @error="webpStatus = '❌ 加载失败'"
                        />
                    </view>
                    <text class="media-name">动态 WebP · {{ currentAnimName }}</text>
                    <text class="media-status">{{ webpStatus }}</text>
                </view>
                <view class="media-box">
                    <view class="media-frame">
                        <image
                            class="media-img"
                            src="/static/poc/bench_press.gif"
                            mode="aspectFit"
                            @load="gifStatus = '✅ 已加载'"
                            @error="gifStatus = '❌ 加载失败'"
                        />
                    </view>
                    <text class="media-name">原始 GIF（330.4 KB）</text>
                    <text class="media-status">{{ gifStatus }}</text>
                </view>
            </view>
        </view>

        <!-- POC 2：70+ 肌群高亮 SVG（三端零 DOM 方案） -->
        <view class="card">
            <view class="card-head">
                <text class="card-title">2. 肌群高亮图（三端 SVG 方案）</text>
                <view class="seg">
                    <text
                        class="seg-item"
                        :class="{ active: muscleView === 'FRONT' }"
                        @click="muscleView = 'FRONT'"
                    >正面</text>
                    <text
                        class="seg-item"
                        :class="{ active: muscleView === 'BACK' }"
                        @click="muscleView = 'BACK'"
                    >背面</text>
                </view>
            </view>
            <view class="muscle-row">
                <view class="muscle-stage">
                    <image
                        class="muscle-img"
                        :src="muscleUri"
                        mode="aspectFit"
                        @load="svgStatus = '✅ SVG 渲染成功'"
                        @error="svgStatus = '❌ SVG 不支持（需切 Canvas）'"
                    />
                </view>
                <view class="muscle-meta">
                    <text class="meta-line">状态：{{ svgStatus }}</text>
                    <text class="meta-line">模式：{{ muscleMode === 'bench' ? '杠铃卧推发力' : '本周训练热力图' }}</text>
                    <view class="heat-bar">
                        <view class="heat-dot h1"></view>
                        <view class="heat-dot h2"></view>
                        <view class="heat-dot h3"></view>
                        <view class="heat-dot h4"></view>
                        <text class="heat-tip">低 → 高 暖色热力</text>
                    </view>
                    <button class="btn-outline" @click="toggleMuscleMode">切换发力 / 热力图</button>
                </view>
            </view>
        </view>

        <!-- POC 3：10,000 条训练组离线存储压测 -->
        <view class="card">
            <view class="card-head">
                <text class="card-title">3. 离线存储压测（1 万条组记录）</text>
                <text class="badge-tag">{{ persistedCount > 0 ? `已存 ${persistedCount} 条` : '未测' }}</text>
            </view>
            <text class="card-desc">{{ benchResult }}</text>
            <button class="btn-gold" @click="runStorageBench">运行 10,000 条读写测速</button>
        </view>

        <!-- POC 4：休息倒计时（时间戳校准）+ 震动反馈 -->
        <view class="card">
            <view class="card-head">
                <text class="card-title">4. 组间休息倒计时与真机震动</text>
                <text class="timer-num">{{ restSec }}s</text>
            </view>
            <text class="card-desc">点下方按钮开始 5 秒速测，归零自动触发真机震动提醒。</text>
            <view class="btn-row">
                <button class="btn-gold flex-1" @click="startRestDemo">开始 5 秒倒计时</button>
                <button class="btn-outline flex-1" @click="testVibrateNow">立即测震动</button>
            </view>
        </view>

        <!-- POC 5：真实 607 个动作离线库（拼音搜索 + 真实 3D 缩略图） -->
        <view class="card">
            <view class="card-head">
                <text class="card-title">5. 真实 607 动作离线库实测</text>
                <text class="badge-tag">{{ filteredTotal }} / 607 动作</text>
            </view>
            <text class="card-desc">已全量离线入库（244 份 360×360 动态 WebP 仅 21.3MB）。可试输 glwt / sxylwt / sd 秒搜，点任意卡片切换上方 3D 动图：</text>
            <input
                v-model="searchKw"
                class="search-input"
                placeholder="搜中文名或拼音首字母（如 glwt / sd / cpj）"
                placeholder-style="color:#6B7280"
            />
            <view class="part-tabs">
                <text
                    v-for="p in parts"
                    :key="p"
                    class="part-pill"
                    :class="{ active: activePart === p && !searchKw }"
                    @click="activePart = p; searchKw = ''"
                >{{ p }} {{ partCounts[p] }}</text>
            </view>
            <button class="btn-outline" @click="showLongList = !showLongList">
                {{ showLongList ? '收起真实动作网格' : `展开「${searchKw ? '搜索结果' : activePart}」(${filteredTotal} 个)` }}
            </button>
            <scroll-view v-if="showLongList" scroll-y class="long-list">
                <view class="long-grid">
                    <view
                        v-for="item in flatVisibleExercises"
                        :key="item.id"
                        class="long-item"
                        @click="previewExercise(item)"
                    >
                        <image class="long-thumb" :src="item.media.thumb" mode="aspectFit" lazy-load />
                        <text class="long-name">{{ item.name }}</text>
                        <text class="long-eq">{{ item.equipment }}</text>
                    </view>
                </view>
            </scroll-view>
        </view>

        <view class="footer-space"></view>
    </scroll-view>
</template>

<script setup>
import { ref, computed, onUnmounted } from 'vue'
import { buildMuscleSvgDataUri, buildExerciseIntensity } from '../../utils/muscleSvg.js'
import { storageRepo } from '../../repositories/storageRepo.js'
import { BODY_PARTS, getPartCounts, queryExercises } from '../../services/exerciseService.js'

const sys = uni.getSystemInfoSync()
const platformInfo = ref(`${sys.osName || sys.platform || 'unknown'} · ${sys.windowWidth}×${sys.windowHeight}`)

// POC 1 状态
const webpStatus = ref('加载中...')
const gifStatus = ref('加载中...')
const currentAnimWebp = ref('/static/poc/bench_press.webp')
const currentAnimName = ref('杠铃卧推')

// POC 2 肌肉图状态
const muscleView = ref('FRONT')
const muscleMode = ref('bench')
const svgStatus = ref('检测中...')
const selectedPrimaryIds = ref(['chest-upper-left', 'chest-upper-right', 'chest-lower-left', 'chest-lower-right'])
const selectedSecondaryIds = ref(['shoulder-front-left', 'shoulder-front-right', 'triceps-long-left', 'triceps-long-right'])

const weekHeatmap = {
    'chest-upper-left': 9, 'chest-upper-right': 9, 'chest-lower-left': 8, 'chest-lower-right': 8,
    'shoulder-front-left': 7, 'shoulder-front-right': 7, 'shoulder-side-left': 9, 'shoulder-side-right': 9,
    'quads-left': 6, 'quads-right': 6, 'abs-upper-left': 3, 'abs-upper-right': 3,
    'lats-upper-left': 8, 'lats-upper-right': 8, 'lats-mid-left': 7, 'lats-mid-right': 7,
    'traps-mid-left': 6, 'traps-mid-right': 6, 'deltoid-rear-left': 7, 'deltoid-rear-right': 7,
    'hamstrings-medial-left': 5, 'hamstrings-medial-right': 5, 'gluteus-maximus-left': 6, 'gluteus-maximus-right': 6,
}

const muscleUri = computed(() => {
    const map = muscleMode.value === 'bench'
        ? buildExerciseIntensity(selectedPrimaryIds.value, selectedSecondaryIds.value)
        : weekHeatmap
    return buildMuscleSvgDataUri(muscleView.value, map, true)
})

function toggleMuscleMode() {
    muscleMode.value = muscleMode.value === 'bench' ? 'heatmap' : 'bench'
}

// POC 3 存储压测
const persistedCount = ref(storageRepo.checkPersistedBench())
const benchResult = ref(
    persistedCount.value > 0
        ? `上次已持久化 ${persistedCount.value} 条记录（重启 App 仍在）`
        : '点击按钮测试三端离线 Storage 10,000 条读写速度'
)

function runStorageBench() {
    const r = storageRepo.runBenchmark(10000)
    persistedCount.value = r.count
    benchResult.value = `✅ 写入 ${r.writeMs}ms · 读取 ${r.readMs}ms · 数据约 ${r.approxKB}KB（共 ${r.count} 条）`
}

// POC 4 倒计时 + 震动
const restSec = ref(5)
let timerId = null
let endAt = 0

function testVibrateNow() {
    uni.vibrateLong({
        success: () => uni.showToast({ title: '震动触发成功', icon: 'none' }),
        fail: () => uni.showToast({ title: '当前环境不支持震动', icon: 'none' }),
    })
}

function startRestDemo() {
    if (timerId) clearInterval(timerId)
    endAt = Date.now() + 5000
    restSec.value = 5
    timerId = setInterval(() => {
        const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000))
        restSec.value = left
        if (left <= 0) {
            clearInterval(timerId)
            timerId = null
            uni.vibrateLong({})
            uni.showToast({ title: '休息结束，开下一组！', icon: 'none' })
        }
    }, 200)
}

onUnmounted(() => {
    if (timerId) clearInterval(timerId)
})

// POC 5 真实 607 动作离线库
const showLongList = ref(true)
const parts = BODY_PARTS
const partCounts = ref(getPartCounts())
const activePart = ref('胸')
const searchKw = ref('')

const queryResult = computed(() => queryExercises({
    bodyPart: activePart.value,
    keyword: searchKw.value,
}))
const filteredTotal = computed(() => queryResult.value.total)
const flatVisibleExercises = computed(() => {
    const out = []
    queryResult.value.groups.forEach((g) => out.push(...g.items))
    return out
})

function previewExercise(item) {
    if (item.media?.anim) {
        currentAnimWebp.value = item.media.anim
        currentAnimName.value = item.name
        webpStatus.value = '加载中...'
    }
    selectedPrimaryIds.value = item.bodyMuscleIds?.primary || []
    selectedSecondaryIds.value = item.bodyMuscleIds?.secondary || []
    muscleMode.value = 'bench'
    uni.showToast({ title: `已切换：${item.name}`, icon: 'none' })
}
</script>

<style lang="scss" scoped>
.page {
    height: 100vh;
    background-color: $mf-bg;
    padding: 24rpx 28rpx;
}

.header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 24rpx;
}
.brand-row {
    display: flex;
    align-items: center;
    gap: 20rpx;
}
.brand-badge {
    width: 76rpx;
    height: 76rpx;
    border-radius: 22rpx;
    background: linear-gradient(135deg, $mf-gold-bright, $mf-gold-deep);
    color: $mf-text-on-gold;
    font-size: 42rpx;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
}
.brand-text {
    display: flex;
    flex-direction: column;
}
.brand-title {
    font-size: 38rpx;
    font-weight: 800;
    color: $mf-text;
    letter-spacing: 1rpx;
}
.brand-sub {
    font-size: 22rpx;
    color: $mf-text-secondary;
    margin-top: 4rpx;
}
.pill-gold {
    padding: 8rpx 20rpx;
    border-radius: $mf-radius-pill;
    background-color: $mf-gold-soft;
    border: 1px solid $mf-border;
    color: $mf-gold-bright;
    font-size: 22rpx;
    font-weight: 600;
}

.card {
    background-color: $mf-surface;
    border: 1px solid $mf-border;
    border-radius: $mf-radius-lg;
    padding: 26rpx;
    margin-bottom: 24rpx;
}
.card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 14rpx;
}
.card-title {
    font-size: 30rpx;
    font-weight: 700;
    color: $mf-text;
}
.card-desc {
    display: block;
    font-size: 24rpx;
    color: $mf-text-secondary;
    margin-bottom: 18rpx;
    line-height: 1.5;
}
.badge-tag {
    font-size: 22rpx;
    color: $mf-gold-bright;
    background-color: $mf-gold-soft;
    padding: 4rpx 14rpx;
    border-radius: $mf-radius-pill;
}

.media-grid {
    display: flex;
    gap: 20rpx;
}
.media-box {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
}
.media-frame {
    width: 100%;
    height: 260rpx;
    background-color: #FFFFFF;
    border-radius: $mf-radius-md;
    border: 2rpx solid rgba(212, 175, 55, 0.35);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
}
.media-img {
    width: 240rpx;
    height: 240rpx;
}
.media-name {
    font-size: 24rpx;
    color: $mf-text;
    font-weight: 600;
    margin-top: 12rpx;
}
.media-status {
    font-size: 22rpx;
    color: $mf-gold-bright;
    margin-top: 4rpx;
}

.seg {
    display: flex;
    background-color: $mf-surface-elevated;
    border-radius: $mf-radius-pill;
    padding: 4rpx;
}
.seg-item {
    padding: 6rpx 22rpx;
    font-size: 22rpx;
    color: $mf-text-secondary;
    border-radius: $mf-radius-pill;
}
.seg-item.active {
    background-color: $mf-gold;
    color: $mf-text-on-gold;
    font-weight: 700;
}

.muscle-row {
    display: flex;
    align-items: center;
    gap: 24rpx;
}
.muscle-stage {
    width: 200rpx;
    height: 360rpx;
    background-color: $mf-surface-elevated;
    border-radius: $mf-radius-md;
    border: 1px solid $mf-border-subtle;
    display: flex;
    align-items: center;
    justify-content: center;
}
.muscle-img {
    width: 150rpx;
    height: 340rpx;
}
.muscle-meta {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 14rpx;
}
.meta-line {
    font-size: 24rpx;
    color: $mf-text;
}
.heat-bar {
    display: flex;
    align-items: center;
    gap: 10rpx;
}
.heat-dot {
    width: 20rpx;
    height: 20rpx;
    border-radius: 6rpx;
}
.h1 { background-color: $mf-heat-1; }
.h2 { background-color: $mf-heat-2; }
.h3 { background-color: $mf-heat-3; }
.h4 { background-color: $mf-heat-4; }
.heat-tip {
    font-size: 22rpx;
    color: $mf-text-secondary;
    margin-left: 6rpx;
}

.timer-num {
    font-size: 40rpx;
    font-weight: 800;
    color: $mf-gold-bright;
    font-variant-numeric: tabular-nums;
}

.btn-row {
    display: flex;
    gap: 18rpx;
}
.flex-1 {
    flex: 1;
}
.btn-gold {
    background: linear-gradient(135deg, $mf-gold-bright, $mf-gold-deep);
    color: $mf-text-on-gold;
    font-size: 28rpx;
    font-weight: 700;
    border-radius: $mf-radius-pill;
    height: 82rpx;
    line-height: 82rpx;
    border: none;
}
.btn-outline {
    background-color: $mf-surface-elevated;
    color: $mf-gold-bright;
    border: 1px solid $mf-border;
    font-size: 26rpx;
    font-weight: 600;
    border-radius: $mf-radius-pill;
    height: 78rpx;
    line-height: 78rpx;
}

.search-input {
    height: 76rpx;
    background-color: $mf-surface-elevated;
    border: 1px solid $mf-border-subtle;
    border-radius: $mf-radius-pill;
    padding: 0 26rpx;
    font-size: 26rpx;
    color: $mf-text;
    margin-bottom: 16rpx;
}
.part-tabs {
    display: flex;
    gap: 12rpx;
    margin-bottom: 16rpx;
}
.part-pill {
    flex: 1;
    text-align: center;
    padding: 10rpx 0;
    border-radius: $mf-radius-pill;
    background-color: $mf-surface-elevated;
    border: 1px solid $mf-border-subtle;
    font-size: 22rpx;
    color: $mf-text-secondary;
}
.part-pill.active {
    background-color: $mf-gold;
    border-color: $mf-gold;
    color: $mf-text-on-gold;
    font-weight: 700;
}
.long-list {
    height: 540rpx;
    margin-top: 20rpx;
    background-color: $mf-bg;
    border-radius: $mf-radius-md;
    padding: 14rpx;
}
.long-grid {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
}
.long-item {
    width: 48.5%;
    background-color: $mf-surface;
    border: 1px solid $mf-border-subtle;
    border-radius: $mf-radius-sm;
    padding: 14rpx;
    margin-bottom: 14rpx;
    display: flex;
    flex-direction: column;
    align-items: center;
}
.long-thumb {
    width: 160rpx;
    height: 160rpx;
    background-color: #FFFFFF;
    border-radius: 12rpx;
}
.long-name {
    font-size: 23rpx;
    color: $mf-text;
    font-weight: 600;
    margin-top: 10rpx;
    text-align: center;
}
.long-eq {
    font-size: 20rpx;
    color: $mf-gold-bright;
    margin-top: 4rpx;
}
.footer-space {
    height: 60rpx;
}
</style>
