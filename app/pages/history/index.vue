<template>
  <view class="history">
    <view class="page-heading">
      <text class="title">训练历史</text>
      <view class="total"><text class="total-value">{{ totalSessions }}</text><text class="total-label">累计训练次数</text></view>
    </view>

    <view class="calendar card">
      <view class="month-header">
        <button class="month-button" aria-label="上个月" @tap="changeMonth(-1)">‹</button>
        <text class="month-title">{{ monthYear }} 年 {{ monthNumber }} 月</text>
        <button class="month-button" aria-label="下个月" @tap="changeMonth(1)">›</button>
      </view>
      <view class="calendar-grid">
        <view v-for="weekday in weekdays" :key="weekday" class="weekday"><text>{{ weekday }}</text></view>
        <view v-for="cell in calendarCells" :key="cell.key" class="calendar-cell">
          <button
            v-if="cell.date"
            class="day"
            :class="{ 'is-selected': cell.date === selectedDate, 'is-today': cell.date === today }"
            :aria-label="`${cell.date}${cell.parts.length ? ' 有训练' : ''}`"
            @tap="selectedDate = cell.date"
          >
            <text class="day-number">{{ cell.day }}</text>
            <view class="day-dots">
              <view v-for="part in cell.parts" :key="part" class="day-dot" :style="{ backgroundColor: PART_COLORS[part] }" />
            </view>
          </button>
        </view>
      </view>
      <view class="calendar-legend">
        <view v-for="part in BODY_PARTS" :key="part" class="legend-item"><view class="legend-dot" :style="{ backgroundColor: PART_COLORS[part] }" /><text>{{ part }}</text></view>
      </view>
    </view>

    <view class="date-heading">
      <text class="section-title">{{ selectedLabel }}</text>
      <text class="date-count">{{ sessions.length }} 次训练</text>
    </view>

    <view v-if="!sessions.length" class="card empty">
      <view class="empty-icon"><view /><view /><view /></view>
      <text class="empty-title">这天还没有训练记录</text>
      <button class="gold-button" @tap="goHome">去首页开始训练</button>
    </view>

    <view v-for="entry in sessions" :key="entry.session.id" class="card session">
      <view class="session-header">
        <view class="session-name">
          <text class="session-title">{{ entry.session.title || '训练记录' }}</text>
          <view v-if="entry.session.bodyPart" class="part-badge"><view class="legend-dot" :style="{ backgroundColor: PART_COLORS[entry.session.bodyPart] }" /><text>{{ entry.session.bodyPart }}</text></view>
        </view>
        <button class="repeat-button" :disabled="restarting" @tap="repeatWorkout(entry.session)">再来一次</button>
      </view>
      <view class="session-metrics">
        <view class="session-metric"><text class="metric-label">训练时长</text><text class="metric-value">{{ formatDuration(entry.session.durationSec) }}</text></view>
        <view class="session-metric"><text class="metric-label">力量容量</text><text class="metric-value">{{ displayWeight(entry.session.totalVolume, unit) }} {{ unit }}</text></view>
        <view v-if="entry.session.totalCardioMin > 0" class="session-metric cardio-metric"><text class="metric-label">有氧时长</text><text class="metric-value">{{ entry.session.totalCardioMin }} 分钟</text></view>
      </view>
      <view v-for="(item, exerciseIndex) in entry.exercises" :key="exerciseIndex" class="exercise">
        <text class="exercise-name">{{ item.name }}</text>
        <view v-for="(set, setIndex) in item.sets" :key="setIndex" class="set-row" :class="{ pending: !set.completed }">
          <text class="set-index">第 {{ setIndex + 1 }} 组</text>
          <text class="set-result" :class="{ 'set-time': item.metricType === 'time' }">{{ formatSetSummary(set, item.metricType, unit) }}</text>
          <text v-if="!set.completed" class="set-state">未完成</text>
        </view>
        <text v-if="!item.sets.length" class="no-sets">暂无组数记录</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { BODY_PARTS, PART_COLORS, getExerciseById } from '../../services/exerciseService.js'
import { displayWeight, formatDateStr, formatDuration, formatSetSummary, getActiveWorkout, getMonthSessionsMap, getProfileSummary, saveActiveWorkout, startWorkoutFromPlan } from '../../services/workoutService.js'
import { storageRepo } from '../../repositories/storageRepo.js'

const weekdays = ['一', '二', '三', '四', '五', '六', '日']
const now = new Date()
const today = ref(formatDateStr(now))
const monthYear = ref(now.getFullYear())
const monthNumber = ref(now.getMonth() + 1)
const selectedDate = ref(today.value)
const monthSessions = ref({})
const totalSessions = ref(0)
const unit = ref('kg')
const restarting = ref(false)

const calendarCells = computed(() => {
  const offset = (new Date(monthYear.value, monthNumber.value - 1, 1).getDay() + 6) % 7
  const days = new Date(monthYear.value, monthNumber.value, 0).getDate()
  const cells = Math.ceil((offset + days) / 7) * 7
  return Array.from({ length: cells }, (_, index) => {
    const day = index - offset + 1
    if (day < 1 || day > days) return { key: `blank-${index}` }
    const date = formatDateStr(new Date(monthYear.value, monthNumber.value - 1, day))
    const trained = new Set()
    for (const session of monthSessions.value[date] || []) {
      trained.add(session.bodyPart)
      for (const item of session.exercises || []) {
        if (item.sets?.some((set) => set.completed)) trained.add(item.bodyPart)
      }
    }
    const parts = BODY_PARTS.filter((part) => trained.has(part))
    return { key: date, date, day, parts }
  })
})
const selectedLabel = computed(() => {
  const [, month, day] = selectedDate.value.split('-')
  return `${Number(month)} 月 ${Number(day)} 日`
})
const sessions = computed(() => (monthSessions.value[selectedDate.value] || []).map((session) => ({
  session,
  exercises: (session.exercises || []).map((item) => {
    const exercise = getExerciseById(item.exerciseId)
    return {
      name: item.name || exercise?.name || '未知动作',
      metricType: item.metricType || exercise?.metricType || 'weight_reps',
      sets: item.sets || [],
    }
  }),
})))

onShow(() => {
  const newToday = new Date()
  const wasToday = selectedDate.value === today.value
  today.value = formatDateStr(newToday)
  if (wasToday) {
    monthYear.value = newToday.getFullYear()
    monthNumber.value = newToday.getMonth() + 1
    selectedDate.value = today.value
  }
  totalSessions.value = getProfileSummary().totalSessions
  unit.value = storageRepo.getSettings().unit === 'lb' ? 'lb' : 'kg'
  refreshMonth()
})

function refreshMonth() {
  monthSessions.value = getMonthSessionsMap(monthYear.value, monthNumber.value)
}

function changeMonth(offset) {
  const first = new Date(monthYear.value, monthNumber.value - 1 + offset, 1)
  monthYear.value = first.getFullYear()
  monthNumber.value = first.getMonth() + 1
  const firstDate = formatDateStr(first)
  selectedDate.value = today.value.slice(0, 7) === firstDate.slice(0, 7) ? today.value : firstDate
  refreshMonth()
}

function goHome() {
  const url = '/pages/home/index'
  uni.switchTab({ url, fail: () => uni.reLaunch({ url }) })
}

function repeatWorkout(session) {
  if (restarting.value) return
  const items = (session.exercises || []).filter((item) => item.exerciseId && item.sets?.length).map((item) => ({
    exerciseId: item.exerciseId,
    restSec: item.restSec,
    sets: item.sets.map((set) => ({ weight: Number(set.weight) || 0, reps: Number(set.reps) || 0 })),
  }))
  if (!items.length) {
    uni.showToast({ title: '这次训练没有可复练的动作', icon: 'none' })
    return
  }

  const plan = { id: session.templateId, name: session.title || '历史训练', bodyPart: session.bodyPart, items }
  const previous = getActiveWorkout()
  restarting.value = true
  if (!previous) {
    launchWorkout(plan, previous)
    return
  }
  uni.showModal({
    title: '已有进行中的训练',
    content: '开始复练会替换当前尚未完成的训练。',
    confirmText: '开始复练',
    confirmColor: '#A68425',
    success: ({ confirm }) => {
      if (confirm) launchWorkout(plan, previous)
      else restarting.value = false
    },
    fail: () => { restarting.value = false },
  })
}

function launchWorkout(plan, previous) {
  let active
  try {
    active = startWorkoutFromPlan(plan)
    // 共享服务会优先采用最近一次记录。复练保留所选历史会话的组数和负荷。
    let changed = false
    active.exercises.forEach((item, index) => {
      item.sets.forEach((set, setIndex) => {
        const recorded = plan.items[index].sets[setIndex]
        if (set.weight === recorded.weight && set.reps === recorded.reps) return
        Object.assign(set, recorded)
        changed = true
      })
    })
    if (changed) saveActiveWorkout(active)
    uni.navigateTo({
      url: '/pages/workout/active',
      fail: () => {
        restoreWorkout(previous)
        uni.showToast({ title: '无法打开训练页', icon: 'none' })
      },
      complete: () => { restarting.value = false },
    })
  } catch (error) {
    if (active) restoreWorkout(previous)
    restarting.value = false
    uni.showToast({ title: '无法开始复练，请重试', icon: 'none' })
  }
}

function restoreWorkout(previous) {
  try {
    saveActiveWorkout(previous)
  } catch (error) {
    console.error('恢复进行中的训练失败', error)
  }
}
</script>

<style lang="scss" scoped>
.history { min-height: 100vh; padding: 24rpx 28rpx 40rpx; background: $mf-grad-obsidian; color: $mf-text; }
.page-heading { display: flex; justify-content: space-between; align-items: center; margin-bottom: 22rpx; }
.title { font-size: 52rpx; font-weight: 800; line-height: 1.15; }
.total { padding-left: 20rpx; border-left: 2rpx solid $mf-border; text-align: right; }
.total-value, .total-label, .empty-title, .session-title, .metric-label, .metric-value, .exercise-name { display: block; }
.total-value { color: $mf-gold-bright; font-size: 42rpx; font-weight: 800; line-height: 1.06; font-variant-numeric: tabular-nums; }
.total-label { margin-top: 5rpx; color: $mf-text-muted; font-size: 20rpx; }
.card { padding: 22rpx; border: 2rpx solid $mf-border-subtle; border-radius: $mf-radius-lg; background: $mf-grad-card-luxe; box-shadow: $mf-glow-card; }
.calendar { border-color: $mf-border-feature; background: $mf-grad-hero; }
.month-header { display: flex; align-items: center; justify-content: space-between; padding-bottom: 12rpx; }
.month-title { color: $mf-text; font-size: 32rpx; font-weight: 700; font-variant-numeric: tabular-nums; }
.month-button, .day, .gold-button, .repeat-button { margin: 0; padding: 0; border: 0; font: inherit; }
.month-button::after, .day::after, .gold-button::after, .repeat-button::after { border: 0; }
.month-button { width: 62rpx; height: 62rpx; border-radius: $mf-radius-sm; background-color: $mf-gold-soft; color: $mf-gold-bright; font-size: 45rpx; line-height: 58rpx; }
.calendar-grid { display: flex; flex-wrap: wrap; }
.weekday, .calendar-cell { flex: 0 0 14.2857%; width: 14.2857%; text-align: center; }
.weekday { padding: 10rpx 0; color: $mf-text-muted; font-size: 22rpx; }
.calendar-cell { padding: 3rpx; }
.day { position: relative; width: 100%; height: 74rpx; border: 2rpx solid transparent; border-radius: 17rpx; background: transparent; color: $mf-text; }
.day.is-today { border-color: $mf-border-feature; }
.day.is-selected { border-color: $mf-border-luxe; background: $mf-grad-gold-shine; box-shadow: $mf-glow-gold; color: $mf-text-on-gold; font-weight: 800; }
.day-number { display: block; padding-top: 6rpx; font-size: 25rpx; line-height: 34rpx; }
.day-dots { display: flex; flex-wrap: wrap; justify-content: center; align-content: center; width: 50rpx; height: 26rpx; margin: 0 auto; }
.day-dot { flex: 0 0 8rpx; height: 8rpx; margin: 1rpx 2rpx; border-radius: 50%; }
.is-selected .day-dot { border: 1rpx solid $mf-text-on-gold; }
.calendar-legend { display: flex; flex-wrap: wrap; justify-content: center; margin-top: 13rpx; padding-top: 12rpx; border-top: 2rpx solid $mf-border; }
.legend-item { display: flex; align-items: center; margin: 3rpx 10rpx; color: $mf-text-secondary; font-size: 21rpx; }
.legend-dot { flex: 0 0 12rpx; height: 12rpx; margin-right: 7rpx; border-radius: 50%; }
.date-heading { display: flex; justify-content: space-between; align-items: center; margin: 25rpx 2rpx 12rpx; }
.section-title { font-size: 30rpx; font-weight: 700; }
.date-count { color: $mf-text-muted; font-size: 23rpx; }
.empty { display: flex; align-items: center; flex-direction: column; padding: 34rpx 22rpx; }
.empty-icon { display: flex; align-items: flex-end; justify-content: center; width: 68rpx; height: 68rpx; padding: 15rpx 0; border: 2rpx solid $mf-border; border-radius: 20rpx; background-color: $mf-gold-soft; }
.empty-icon view { width: 7rpx; height: 14rpx; margin: 0 3rpx; border-radius: 3rpx; background-color: $mf-gold; }
.empty-icon view:nth-child(2) { height: 23rpx; }
.empty-icon view:nth-child(3) { height: 31rpx; }
.empty-title { margin: 15rpx 0; color: $mf-text-secondary; font-size: 26rpx; font-weight: 600; }
.gold-button, .repeat-button { padding: 0 20rpx; border-radius: $mf-radius-pill; font-size: 23rpx; font-weight: 700; line-height: 62rpx; }
.gold-button { background: $mf-grad-gold-shine; color: $mf-text-on-gold; }
.session { margin-bottom: 16rpx; }
.session-header { display: flex; align-items: flex-start; justify-content: space-between; }
.session-name { min-width: 0; padding-right: 12rpx; }
.session-title { font-size: 33rpx; font-weight: 700; line-height: 1.28; overflow-wrap: anywhere; }
.part-badge { display: inline-flex; align-items: center; margin-top: 9rpx; padding: 6rpx 13rpx; border-radius: $mf-radius-pill; background-color: $mf-surface-elevated; color: $mf-text-secondary; font-size: 20rpx; }
.repeat-button { flex-shrink: 0; border: 2rpx solid $mf-border; background-color: $mf-gold-soft; color: $mf-gold-bright; }
.session-metrics { display: flex; margin-top: 18rpx; padding: 13rpx 0; border-top: 2rpx solid $mf-border-subtle; border-bottom: 2rpx solid $mf-border-subtle; }
.session-metric { flex: 1; min-width: 0; }
.session-metric + .session-metric { padding-left: 16rpx; border-left: 2rpx solid $mf-border-subtle; }
.metric-label { color: $mf-text-muted; font-size: 21rpx; }
.metric-value { margin-top: 3rpx; color: $mf-gold-bright; font-size: 28rpx; font-weight: 700; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.cardio-metric .metric-value, .set-result.set-time { color: $mf-cardio-bright; }
.exercise { padding-top: 16rpx; }
.exercise + .exercise { margin-top: 12rpx; border-top: 2rpx solid $mf-border-subtle; }
.exercise-name { margin-bottom: 5rpx; font-size: 25rpx; font-weight: 700; }
.set-row { display: flex; align-items: center; justify-content: space-between; min-height: 48rpx; color: $mf-text-secondary; font-size: 22rpx; }
.set-index, .set-state, .no-sets { color: $mf-text-muted; }
.set-result { flex: 1; padding-left: 12rpx; text-align: right; font-variant-numeric: tabular-nums; }
.set-state { margin-left: 10rpx; }
.pending .set-result { color: $mf-text-muted; }
.no-sets { display: block; margin-top: 7rpx; font-size: 22rpx; }
</style>
