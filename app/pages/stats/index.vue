<template>
  <view class="stats">
    <text class="title">训练统计</text>

    <view class="card heat-card">
      <view class="card-heading">
        <text class="section-title">肌群训练热力图</text>
        <view class="segment">
          <button v-for="option in periods" :key="option.value" class="segment-button" :class="{ selected: range === option.value }" @tap="changeRange(option.value)">{{ option.label }}</button>
        </view>
      </view>

      <view class="heat-layout">
        <view class="heat-summary">
          <text class="heat-number">{{ heat.totalSets }}</text>
          <text class="heat-label">已完成总组数</text>
          <text class="heat-sessions">{{ heat.sessionCount }} 次训练</text>
          <view v-if="heat.totalCardioMin > 0" class="heat-cardio">
            <view class="cardio-accent" />
            <view><text class="cardio-value">{{ heat.totalCardioMin }} <text class="cardio-unit">分钟</text></text><text class="cardio-label">有氧时长</text></view>
          </view>
          <view class="heat-legend">
            <text class="legend-label">低</text>
            <view class="heat-swatch low" /><view class="heat-swatch medium" /><view class="heat-swatch high" /><view class="heat-swatch peak" />
            <text class="legend-label">高</text>
          </view>
        </view>
        <view class="anatomy">
          <image class="anatomy-image" :src="heatImage" mode="aspectFit" />
          <view class="segment anatomy-segment">
            <button v-for="option in sides" :key="option.value" class="segment-button" :class="{ selected: side === option.value }" @tap="side = option.value">{{ option.label }}</button>
          </view>
        </view>
      </view>
      <view class="heat-3d-entry" @tap="openMuscle3D">
        <text class="heat-3d-txt">🌐 打开 360° 全身 3D 肌肉热力图（周/月实绩 &amp; 计划 + AI 短板分析） ›</text>
      </view>
    </view>

    <!-- 每日体重变化趋势卡（精确到 0.01kg） -->
    <view class="card">
      <view class="card-heading">
        <text class="section-title">体重变化趋势（0.01kg）</text>
        <text class="context-label">{{ weightSummary.count ? `共 ${weightSummary.count} 天` : '去首页记录' }}</text>
      </view>
      <view v-if="weightSummary.recent14.length" class="weight-stats-wrap">
        <view class="pr-summary">
          <view class="pr-metric"><text class="pr-value">{{ formatKg2(weightSummary.latestWeightKg) }} kg</text><text class="context-label">最新体重</text></view>
          <view class="pr-metric"><text class="pr-value">{{ weightSummary.deltaStart !== null ? `${weightSummary.deltaStart > 0 ? '+' : ''}${weightSummary.deltaStart.toFixed(2)} kg` : '—' }}</text><text class="context-label">较首次变化</text></view>
        </view>
        <view class="trend">
          <view v-for="w in weightSummary.recent14.slice().reverse().slice(0, 7)" :key="w.date" class="trend-row">
            <text class="point-date">{{ w.date.slice(5).replace('-', '/') }}</text>
            <view class="track trend-track"><view class="fill trend-fill" :style="{ width: `${weightBarPct(w.weightKg)}%` }" /></view>
            <text class="point-value">{{ w.weightKg.toFixed(2) }} kg</text>
          </view>
        </view>
      </view>
      <view v-else class="empty">
        <text class="empty-title">还没有体重记录</text>
        <text class="context-label">在首页「每日体重」录入当日称重，即可自动生成减脂/增重趋势。</text>
      </view>
    </view>
    <view class="card">
      <view class="card-heading">
        <text class="section-title">近 5 周力量容量</text>
        <text class="context-label">{{ unit }} × 次</text>
      </view>
      <view class="chart" aria-label="每周训练容量">
        <view v-for="week in weeks" :key="week.label" class="chart-column" :class="{ 'current-week': week.isCurrent }">
          <view class="chart-stack">
            <view class="bar" :class="{ 'zero-bar': !week.volume }" :style="{ height: `${percent(week.volume, maxWeeklyVolume)}%` }" />
          </view>
          <text class="chart-number">{{ displayWeight(week.volume, unit) }}</text>
          <text class="chart-date">{{ week.isCurrent ? '本周' : week.label }}</text>
        </view>
      </view>
    </view>

    <view class="card">
      <view class="card-heading">
        <text class="section-title">部位组数分布</text>
        <text class="context-label">{{ range === 'week' ? '本周' : '本月' }}</text>
      </view>
      <view v-for="part in BODY_PARTS" :key="part" class="distribution-row" :class="{ 'part-empty': !heat.partSets[part] }">
        <view class="part-label"><view class="part-dot" :style="{ backgroundColor: PART_COLORS[part] }" /><text>{{ part }}</text></view>
        <view class="track"><view class="fill" :style="{ width: `${percent(heat.partSets[part], heat.totalSets)}%`, backgroundColor: PART_COLORS[part] }" /></view>
        <text class="part-count">{{ heat.partSets[part] || 0 }} 组</text>
      </view>
    </view>

    <view class="card pr-card">
      <text class="section-title">核心动作 1RM 进步趋势</text>
      <view class="exercise-choices">
        <button v-for="item in coreExercises" :key="item.id" class="exercise-chip" :class="{ selected: exerciseId === item.id }" @tap="changeExercise(item.id)">{{ item.name }}</button>
      </view>
      <view class="pr-summary">
        <view class="pr-metric"><text class="pr-value">{{ weightLabel(coreStats?.maxWeight) }}</text><text class="context-label">历史最大重量</text></view>
        <view class="pr-metric"><text class="pr-value">{{ weightLabel(coreStats?.max1RM) }}</text><text class="context-label">最高估算 1RM</text></view>
      </view>
      <view v-if="coreStats?.historyPoints.length" class="trend">
        <view v-for="(point, index) in coreStats.historyPoints" :key="`${point.date}-${index}`" class="trend-row">
          <text class="point-date">{{ point.date.slice(5).replace('-', '/') }}</text>
          <view class="track trend-track"><view class="fill trend-fill" :style="{ width: `${percent(point.est1RM, coreStats.max1RM)}%` }" /></view>
          <text class="point-value">{{ weightLabel(point.est1RM) }}</text>
        </view>
      </view>
      <view v-else class="empty">
        <text class="empty-title">这个动作还没有训练记录</text>
        <text class="context-label">完成一组训练后，这里就会显示进步趋势。</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { BODY_PARTS, PART_COLORS, findExerciseIdByName } from '../../services/exerciseService.js'
import { displayWeight, getExerciseStats, getMuscleHeatmapStats, getWeeklyVolumeTrend } from '../../services/workoutService.js'
import { formatKg2, getWeightSummary } from '../../services/nutritionService.js'
import { storageRepo } from '../../repositories/storageRepo.js'
import { buildMuscleSvgDataUri } from '../../utils/muscleSvg.js'

const periods = [{ label: '本周', value: 'week' }, { label: '本月', value: 'month' }]
const sides = [{ label: '正面', value: 'FRONT' }, { label: '背面', value: 'BACK' }]
const coreExercises = [
  { id: 'ex_001', name: '杠铃卧推' },
  { id: 'ex_311', name: '杠铃深蹲' },
  { id: 'ex_144', name: '杠铃划船' },
  { id: findExerciseIdByName('杠铃弯举', 'ex_637'), name: '杠铃弯举' },
  { id: findExerciseIdByName('杠铃臀桥', 'ex_837'), name: '杠铃臀桥' },
]

const range = ref('week')
const side = ref('FRONT')
const unit = ref('kg')
const exerciseId = ref(coreExercises[0].id)
const heat = ref({ totalSets: 0, totalCardioMin: 0, sessionCount: 0, partSets: {}, intensityMap: {} })
const weeks = ref([])
const coreStats = ref(null)
const weightSummary = ref({ count: 0, latestWeightKg: null, deltaStart: null, recent14: [] })
const heatImage = computed(() => buildMuscleSvgDataUri(side.value, heat.value.intensityMap, true))
const maxWeeklyVolume = computed(() => Math.max(0, ...weeks.value.map((week) => week.volume)))

onShow(() => {
  unit.value = storageRepo.getSettings().unit === 'lb' ? 'lb' : 'kg'
  heat.value = getMuscleHeatmapStats(range.value)
  weeks.value = getWeeklyVolumeTrend()
  coreStats.value = getExerciseStats(exerciseId.value)
  weightSummary.value = getWeightSummary()
})

function openMuscle3D() {
  uni.navigateTo({ url: `/pages/muscle3d/index?mode=${range.value === 'month' ? 'month_actual' : 'week_actual'}` })
}

function weightBarPct(kg) {
  const arr = weightSummary.value.recent14.map((x) => x.weightKg)
  if (!arr.length) return 50
  const minW = Math.min(...arr) - 1
  const maxW = Math.max(...arr) + 1
  return Math.max(15, Math.min(100, Math.round(((kg - minW) / Math.max(0.5, maxW - minW)) * 100)))
}

function changeRange(value) {
  if (range.value === value) return
  range.value = value
  heat.value = getMuscleHeatmapStats(value)
}

function changeExercise(id) {
  if (exerciseId.value === id) return
  exerciseId.value = id
  coreStats.value = getExerciseStats(id)
}

function percent(value, max) {
  return max > 0 && value > 0 ? Math.min(100, value / max * 100) : 0
}

function weightLabel(kg) {
  return kg > 0 ? `${displayWeight(kg, unit.value)} ${unit.value}` : '—'
}
</script>

<style lang="scss" scoped>
.stats { min-height: 100vh; padding: 24rpx 28rpx 40rpx; background: $mf-grad-obsidian; color: $mf-text; }
.title { display: block; margin-bottom: 22rpx; font-size: 52rpx; font-weight: 800; line-height: 1.15; }
.card { margin-bottom: 19rpx; padding: 22rpx; border: 2rpx solid $mf-border-subtle; border-radius: $mf-radius-lg; background: $mf-grad-card-luxe; box-shadow: $mf-glow-card; }
.heat-card { padding: 24rpx; border-color: $mf-border-luxe; border-radius: $mf-radius-xl; background: $mf-grad-hero; box-shadow: $mf-glow-gold; }
.card-heading { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16rpx; }
.section-title { display: block; padding-right: 8rpx; font-size: 30rpx; font-weight: 700; line-height: 1.25; }
.context-label { color: $mf-text-muted; font-size: 22rpx; }
.segment { display: flex; flex-shrink: 0; padding: 4rpx; border: 2rpx solid $mf-border-subtle; border-radius: $mf-radius-pill; background-color: $mf-bg; }
.segment-button, .exercise-chip { margin: 0; padding: 0; border: 0; font: inherit; }
.segment-button::after, .exercise-chip::after { border: 0; }
.segment-button { padding: 0 17rpx; border-radius: $mf-radius-pill; background: transparent; color: $mf-text-secondary; font-size: 22rpx; line-height: 52rpx; }
.segment-button.selected, .exercise-chip.selected { border-color: $mf-border-luxe; background: $mf-grad-gold-shine; color: $mf-text-on-gold; font-weight: 700; }
.heat-layout { display: flex; align-items: center; }
.heat-summary { width: 44%; min-width: 0; padding: 0 12rpx 0 3rpx; }
.heat-summary::before { display: block; width: 58rpx; height: 4rpx; margin-bottom: 12rpx; border-radius: $mf-radius-pill; background: $mf-grad-gold-shine; box-shadow: $mf-glow-gold; content: ''; }
.heat-number, .heat-label, .heat-sessions { display: block; }
.heat-number { color: $mf-gold-bright; font-size: 80rpx; font-weight: 800; line-height: 1.05; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.heat-label { margin-top: 6rpx; color: $mf-text; font-size: 24rpx; font-weight: 600; }
.heat-sessions { margin-top: 9rpx; color: $mf-text-muted; font-size: 22rpx; }
.heat-cardio { display: flex; align-items: stretch; margin-top: 17rpx; padding: 10rpx; border-radius: $mf-radius-sm; background-color: $mf-cardio-bg; }
.cardio-accent { flex: 0 0 5rpx; margin-right: 9rpx; border-radius: $mf-radius-pill; background: $mf-grad-cardio; }
.cardio-value, .cardio-label { display: block; color: $mf-cardio-bright; }
.cardio-value { font-size: 30rpx; font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1.15; overflow-wrap: anywhere; }
.cardio-unit, .cardio-label { font-size: 20rpx; font-weight: 600; }
.cardio-label { margin-top: 3rpx; }
.heat-legend { display: flex; align-items: center; margin-top: 25rpx; }
.legend-label { margin: 0 5rpx; color: $mf-text-secondary; font-size: 19rpx; }
.heat-swatch { width: 19rpx; height: 13rpx; margin: 0 3rpx; border-radius: 4rpx; }
.low { background-color: $mf-heat-1; }
.medium { background-color: $mf-heat-2; }
.high { background-color: $mf-heat-3; }
.peak { background-color: $mf-heat-4; }
.anatomy { display: flex; flex: 1; min-width: 0; flex-direction: column; align-items: center; padding: 12rpx; border: 2rpx solid $mf-border; border-radius: $mf-radius-md; background-color: $mf-anatomy-bg; box-shadow: $mf-glow-card; }
.anatomy-image { display: block; width: 100%; height: 344rpx; }
.anatomy-segment { margin-top: 6rpx; }
.chart { display: flex; justify-content: space-between; }
.chart-column { display: flex; flex: 1; min-width: 0; flex-direction: column; align-items: center; }
.chart-stack { display: flex; align-items: flex-end; justify-content: center; width: 100%; height: 142rpx; border-bottom: 2rpx solid $mf-border-subtle; }
.bar { width: 55%; min-height: 4rpx; border-radius: 10rpx 10rpx 0 0; background: linear-gradient(180deg, $mf-gold-deep, $mf-gold-soft); }
.current-week .bar { background: $mf-grad-gold-shine; box-shadow: $mf-glow-gold; }
.bar.zero-bar { min-height: 2rpx; background: $mf-border-subtle; }
.chart-number, .chart-date { display: block; width: 100%; padding: 0 3rpx; text-align: center; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.chart-number { margin-top: 8rpx; color: $mf-text-secondary; font-size: 20rpx; }
.chart-date { margin-top: 4rpx; color: $mf-text-muted; font-size: 20rpx; }
.current-week .chart-date, .current-week .chart-number { color: $mf-gold-bright; font-weight: 700; }
.distribution-row, .trend-row { display: flex; align-items: center; min-height: 50rpx; }
.part-label { display: flex; align-items: center; flex: 0 0 88rpx; color: $mf-text-secondary; font-size: 23rpx; }
.part-dot { flex: 0 0 10rpx; height: 10rpx; margin-right: 9rpx; border-radius: 50%; }
.part-empty .part-dot { opacity: .42; }
.part-empty .part-label, .part-empty .part-count { color: $mf-text-muted; }
.part-count { width: 86rpx; margin-left: 10rpx; color: $mf-text-secondary; font-size: 21rpx; text-align: right; font-variant-numeric: tabular-nums; }
.track { flex: 1; min-width: 0; height: 12rpx; overflow: hidden; border-radius: $mf-radius-pill; background-color: $mf-surface-elevated; }
.fill { height: 100%; border-radius: $mf-radius-pill; }
.pr-card { border-color: $mf-border; }
.exercise-choices { display: flex; flex-wrap: wrap; margin: 14rpx 0 8rpx; }
.exercise-chip { margin: 0 8rpx 8rpx 0; padding: 0 16rpx; border: 2rpx solid $mf-border-subtle; border-radius: $mf-radius-pill; background-color: $mf-bg; color: $mf-text-secondary; font-size: 22rpx; line-height: 57rpx; }
.pr-summary { display: flex; padding: 16rpx; border: 2rpx solid $mf-border-subtle; border-radius: $mf-radius-md; background-color: $mf-bg; }
.pr-metric { flex: 1; min-width: 0; }
.pr-metric + .pr-metric { padding-left: 16rpx; border-left: 2rpx solid $mf-border-subtle; }
.pr-value { display: block; color: $mf-gold-bright; font-size: 32rpx; font-weight: 800; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.trend { margin-top: 10rpx; }
.point-date { width: 77rpx; color: $mf-text-muted; font-size: 21rpx; font-variant-numeric: tabular-nums; }
.point-value { width: 120rpx; margin-left: 10rpx; color: $mf-text-secondary; font-size: 21rpx; text-align: right; font-variant-numeric: tabular-nums; }
.trend-fill { background: $mf-grad-gold-shine; }
.empty { padding: 23rpx 0 4rpx; text-align: center; }
.empty-title { display: block; margin-bottom: 5rpx; color: $mf-text-secondary; font-size: 25rpx; font-weight: 600; }
.heat-3d-entry { margin-top: 18rpx; padding: 14rpx 18rpx; border-radius: $mf-radius-pill; background: $mf-grad-gold-shine; text-align: center; }
.heat-3d-txt { font-size: 22rpx; font-weight: 800; color: $mf-text-on-gold; }
</style>
