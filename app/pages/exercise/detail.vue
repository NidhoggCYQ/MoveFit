<template>
  <view class="detail">
    <view v-if="exercise" class="content">
      <view class="demo-frame">
        <image v-if="mediaSrc" :key="mediaSrc" class="demo-image" :src="mediaSrc" mode="aspectFit" @error="onMediaError" />
        <text v-else class="demo-empty">暂无演示图</text>
        <button class="media-button favorite" :class="{ 'is-favorite': isFavorite }" :aria-label="isFavorite ? '取消收藏' : '收藏动作'" @tap="changeFavorite">
          {{ isFavorite ? '★' : '☆' }}
        </button>
        <button v-if="canTogglePlayback" class="media-button playback" @tap="playing = !playing">{{ playing ? 'Ⅱ 暂停' : '▶ 播放' }}</button>
      </view>

      <view class="identity">
        <text class="title">{{ exercise.name }}</text>
        <text v-if="exercise.nameEn" class="english-name">{{ exercise.nameEn }}</text>
        <view class="tags">
          <text class="tag tag-part" :class="{ 'tag-cardio': exercise.bodyPart === '有氧' }">{{ exercise.bodyPart }}</text>
          <text v-if="exercise.metricType === 'time'" class="tag tag-time">时长</text>
          <text v-else-if="exercise.metricType === 'reps'" class="tag">次数</text>
          <text class="tag">{{ exercise.equipment }}</text>
          <text v-if="mediaLabel" class="tag">{{ mediaLabel }}</text>
        </view>
      </view>

      <view class="card">
        <view class="card-heading">
          <text class="section-title">目标肌群</text>
          <view class="segment">
            <button v-for="option in anatomyViews" :key="option.value" class="segment-button" :class="{ current: side === option.value }" @tap="side = option.value">{{ option.label }}</button>
          </view>
        </view>
        <view class="muscle-layout">
          <view class="anatomy">
            <image class="anatomy-image" :src="muscleImage" mode="aspectFit" />
          </view>
          <view class="muscle-legend">
            <view class="muscle-heading"><view class="dot primary-dot" /><text>主发力</text></view>
            <text class="muscle-names">{{ muscleNames(exercise.primaryMuscles) }}</text>
            <view class="muscle-heading secondary-heading"><view class="dot secondary-dot" /><text>协同肌</text></view>
            <text class="muscle-names">{{ muscleNames(exercise.secondaryMuscles) }}</text>
          </view>
        </view>
      </view>

      <view class="card">
        <text class="section-title">关键要领</text>
        <view v-for="(tip, index) in exercise.tips" :key="index" class="note-row">
          <text class="step">{{ index + 1 }}</text>
          <text class="note">{{ tip }}</text>
        </view>
        <text v-if="!exercise.tips?.length" class="muted">暂无动作要领</text>
      </view>
      <view class="card">
        <text class="section-title">常见错误</text>
        <view v-for="(mistake, index) in exercise.mistakes" :key="index" class="note-row">
          <text class="step mistake-step">!</text>
          <text class="note">{{ mistake.replace(/^❌\s*/, '') }}</text>
        </view>
        <text v-if="!exercise.mistakes?.length" class="muted">暂无常见错误说明</text>
      </view>

      <view class="card records" :class="{ 'records-time': exercise.metricType === 'time' }">
        <text class="section-title">个人最佳</text>
        <view class="record-metrics">
          <view v-for="record in personalBest" :key="record.label" class="metric">
            <text class="metric-value">{{ record.value }}<text v-if="record.unit" class="metric-unit"> {{ record.unit }}</text></text>
            <text class="metric-label">{{ record.label }}</text>
          </view>
          <view class="metric"><text class="metric-value">{{ stats?.trainCount || 0 }}</text><text class="metric-label">已练次数</text></view>
        </view>
        <view class="last-record">
          <text class="metric-label">上次记录</text>
          <view class="last-value">
            <text>{{ lastResult }}</text>
            <text v-if="stats?.lastRecord" class="last-date">{{ stats.lastRecord.date }}</text>
          </view>
        </view>
      </view>
    </view>
    <view v-else class="missing">
      <text class="section-title">找不到这个动作</text>
      <text class="muted">返回动作库，重新选择一个动作。</text>
      <button class="return-button" @tap="goBack">返回动作库</button>
    </view>

    <view v-if="exercise" class="dock">
      <button class="primary-button" @tap="addToPlan">＋ 加入今日训练</button>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { getExerciseById, toggleFavorite } from '../../services/exerciseService.js'
import { addExerciseToTodayPlan, displayWeight, formatSetSummary, getAllSessions, getExerciseStats } from '../../services/workoutService.js'
import { storageRepo } from '../../repositories/storageRepo.js'
import { buildExerciseIntensity, buildMuscleSvgDataUri } from '../../utils/muscleSvg.js'

const anatomyViews = [{ label: '正面', value: 'FRONT' }, { label: '背面', value: 'BACK' }]
const mediaLabels = { shared: '相近演示', fallback: '替代演示' }
const exercise = ref(null)
const stats = ref(null)
const repetitions = ref({ max: 0, total: 0 })
const unit = ref('kg')
const isFavorite = ref(false)
const playing = ref(true)
const animationFailed = ref(false)
const thumbnailFailed = ref(false)
const side = ref('FRONT')
let exerciseId = ''

const animation = computed(() => exercise.value?.media?.anim || '')
const thumbnail = computed(() => exercise.value?.media?.thumb || '')
const canTogglePlayback = computed(() => Boolean(animation.value && thumbnail.value && animation.value !== thumbnail.value && !animationFailed.value && !thumbnailFailed.value))
const showingAnimation = computed(() => Boolean(animation.value && !animationFailed.value && (playing.value || thumbnailFailed.value || !thumbnail.value)))
const mediaSrc = computed(() => showingAnimation.value ? animation.value : (thumbnailFailed.value ? '' : thumbnail.value))
const mediaLabel = computed(() => exercise.value?.isCustom ? '自定义' : mediaLabels[exercise.value?.media?.matchType])
const muscleImage = computed(() => {
  const muscles = exercise.value?.bodyMuscleIds
  const intensity = buildExerciseIntensity(muscles?.primary, muscles?.secondary)
  return buildMuscleSvgDataUri(side.value, intensity, true)
})
const lastResult = computed(() => {
  const record = stats.value?.lastRecord
  return record ? formatSetSummary(record, exercise.value?.metricType, unit.value) : '暂无训练记录'
})
const personalBest = computed(() => {
  if (exercise.value?.metricType === 'time') {
    return [
      { label: '单次最长', value: stats.value?.maxMinutes ?? 0, unit: '分钟' },
      { label: '累计时长', value: stats.value?.totalMinutes ?? 0, unit: '分钟' },
    ]
  }
  if (exercise.value?.metricType === 'reps') {
    return [
      { label: '单组最多', value: repetitions.value.max, unit: '次' },
      { label: '累计次数', value: repetitions.value.total, unit: '次' },
    ]
  }
  return [
    { label: '最大重量', ...weightRecord(stats.value?.maxWeight) },
    { label: '估算 1RM', ...weightRecord(stats.value?.max1RM) },
  ]
})

onLoad((options) => {
  exerciseId = options?.id || ''
  if (!exerciseId) return
  exercise.value = getExerciseById(exerciseId)
  if (['背', '臀部'].includes(exercise.value?.bodyPart)) side.value = 'BACK'
})

onShow(() => {
  if (!exercise.value) return
  stats.value = getExerciseStats(exerciseId)
  if (exercise.value.metricType === 'reps') repetitions.value = getRepetitionRecords(exerciseId)
  unit.value = storageRepo.getSettings().unit === 'lb' ? 'lb' : 'kg'
  isFavorite.value = storageRepo.getFavorites().includes(exerciseId)
})

function muscleNames(names) {
  return names?.length ? names.join('、') : '暂无标注'
}

function weightRecord(kg) {
  return kg > 0 ? { value: displayWeight(kg, unit.value), unit: unit.value } : { value: '—' }
}

function getRepetitionRecords(id) {
  const result = { max: 0, total: 0 }
  for (const session of getAllSessions()) {
    for (const item of session.exercises || []) {
      if (item.exerciseId !== id) continue
      for (const set of item.sets || []) {
        if (!set.completed) continue
        const reps = Number(set.reps) || 0
        result.max = Math.max(result.max, reps)
        result.total += reps
      }
    }
  }
  return result
}

function onMediaError() {
  if (animation.value === thumbnail.value) {
    animationFailed.value = true
    thumbnailFailed.value = true
  } else if (showingAnimation.value) {
    animationFailed.value = true
  } else {
    thumbnailFailed.value = true
  }
}

function changeFavorite() {
  try {
    isFavorite.value = toggleFavorite(exercise.value.id)
  } catch (error) {
    uni.showToast({ title: '收藏更新失败', icon: 'none' })
  }
}

function addToPlan() {
  try {
    addExerciseToTodayPlan(exercise.value.id)
    uni.showToast({ title: '已加入今日训练', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: '加入失败，请重试', icon: 'none' })
  }
}

function goBack() {
  uni.navigateBack({ fail: () => uni.reLaunch({ url: '/pages/exercise/index' }) })
}
</script>

<style lang="scss" scoped>
.detail { min-height: 100vh; background: $mf-grad-obsidian; color: $mf-text; }
.content { padding: 24rpx 28rpx 146rpx; padding-bottom: calc(146rpx + env(safe-area-inset-bottom)); }
.demo-frame { position: relative; display: flex; align-items: center; justify-content: center; height: 570rpx; overflow: hidden; border: 2rpx solid $mf-border-luxe; border-radius: 28rpx; background-color: #FFFFFF; box-shadow: $mf-glow-card; }
.demo-image { display: block; width: 100%; height: 100%; }
.demo-empty { color: #6B4F19; font-size: 26rpx; }
.media-button, .segment-button, .primary-button, .return-button { margin: 0; padding: 0; border: 0; font: inherit; }
.media-button::after, .segment-button::after, .primary-button::after, .return-button::after { border: 0; }
.media-button { position: absolute; right: 18rpx; background-color: #242117; color: $mf-gold-bright; }
.favorite { top: 18rpx; width: 72rpx; height: 72rpx; border-radius: 50%; font-size: 38rpx; line-height: 72rpx; }
.is-favorite { background: $mf-grad-gold-shine; box-shadow: $mf-glow-gold; color: $mf-text-on-gold; }
.playback { bottom: 18rpx; min-height: 62rpx; padding: 0 20rpx; border-radius: $mf-radius-pill; font-size: 23rpx; line-height: 62rpx; }
.identity { padding: 30rpx 4rpx 26rpx; }
.title, .english-name, .muscle-names, .section-title, .metric-label, .metric-value, .muted { display: block; }
.title { font-size: 50rpx; font-weight: 800; line-height: 1.18; overflow-wrap: anywhere; }
.english-name { margin-top: 9rpx; color: $mf-text-muted; font-size: 25rpx; line-height: 1.4; }
.tags { display: flex; flex-wrap: wrap; margin-top: 16rpx; }
.tag { margin: 0 10rpx 4rpx 0; padding: 8rpx 18rpx; border: 2rpx solid $mf-border-subtle; border-radius: $mf-radius-pill; background-color: $mf-surface; color: $mf-text-secondary; font-size: 22rpx; }
.tag-part { background-color: $mf-gold-soft; color: $mf-gold-bright; border-color: $mf-border; }
.tag-cardio, .tag-time { border-color: $mf-cardio-bg; background-color: $mf-cardio-bg; color: $mf-cardio-bright; }
.card { margin-bottom: 18rpx; padding: 24rpx; border: 2rpx solid $mf-border-subtle; border-radius: $mf-radius-lg; background: $mf-grad-card-luxe; box-shadow: $mf-glow-card; }
.card-heading { display: flex; align-items: center; justify-content: space-between; margin-bottom: 18rpx; }
.section-title { font-size: 32rpx; font-weight: 700; line-height: 1.3; }
.segment { display: flex; padding: 4rpx; border: 2rpx solid $mf-border-subtle; border-radius: $mf-radius-pill; background-color: $mf-bg; }
.segment-button { padding: 0 19rpx; border-radius: $mf-radius-pill; background: transparent; color: $mf-text-secondary; font-size: 22rpx; line-height: 53rpx; }
.segment-button.current { background: $mf-grad-gold-shine; color: $mf-text-on-gold; font-weight: 700; }
.muscle-layout { display: flex; align-items: center; }
.anatomy { display: flex; justify-content: center; flex: 0 0 50%; padding: 12rpx 0; border: 2rpx solid $mf-border-subtle; border-radius: $mf-radius-md; background-color: $mf-anatomy-bg; }
.anatomy-image { display: block; width: 100%; height: 336rpx; }
.muscle-legend { flex: 1; min-width: 0; padding-left: 26rpx; }
.muscle-heading { display: flex; align-items: center; font-size: 24rpx; font-weight: 700; }
.secondary-heading { margin-top: 24rpx; }
.dot { flex: 0 0 14rpx; height: 14rpx; margin-right: 10rpx; border-radius: 50%; }
.primary-dot { background-color: $mf-heat-4; }
.secondary-dot { background-color: $mf-heat-2; }
.muscle-names { margin-top: 7rpx; color: $mf-text-secondary; font-size: 25rpx; line-height: 1.5; }
.note-row { display: flex; align-items: flex-start; margin-top: 16rpx; }
.step { flex: 0 0 36rpx; margin-right: 12rpx; border-radius: 50%; background-color: $mf-gold-soft; color: $mf-gold-bright; font-size: 22rpx; font-weight: 700; line-height: 36rpx; text-align: center; }
.mistake-step { background-color: $mf-danger-bg; color: $mf-danger-text; }
.note { flex: 1; color: $mf-text-secondary; font-size: 25rpx; line-height: 1.55; }
.muted { margin-top: 14rpx; color: $mf-text-muted; font-size: 24rpx; }
.records { background: $mf-grad-hero; border-color: $mf-border-feature; }
.records-time .metric-value { color: $mf-cardio-bright; }
.record-metrics { display: flex; margin: 20rpx 0; }
.metric { flex: 1; min-width: 0; padding: 0 12rpx; border-left: 2rpx solid $mf-border; }
.metric:first-child { padding-left: 0; border-left: 0; }
.metric-value { color: $mf-gold-bright; font-size: 32rpx; font-weight: 800; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.metric-unit { font-size: 20rpx; font-weight: 600; }
.metric-label { margin-top: 4rpx; color: $mf-text-secondary; font-size: 22rpx; }
.last-record { display: flex; align-items: center; justify-content: space-between; padding-top: 14rpx; border-top: 2rpx solid $mf-border; }
.last-value { color: $mf-text; font-size: 24rpx; text-align: right; }
.last-date { display: block; margin-top: 4rpx; color: $mf-text-muted; font-size: 21rpx; }
.dock { position: fixed; z-index: 2; right: 0; bottom: 0; left: 0; padding: 16rpx 28rpx 18rpx; padding-bottom: calc(18rpx + env(safe-area-inset-bottom)); border-top: 2rpx solid $mf-border-subtle; background-color: $mf-surface; }
.primary-button { width: 100%; border-radius: 24rpx; background: $mf-grad-gold-shine; box-shadow: $mf-glow-gold; color: $mf-text-on-gold; font-size: 28rpx; font-weight: 800; line-height: 84rpx; }
.missing { margin: 24rpx 28rpx; padding: 40rpx 26rpx; border: 2rpx solid $mf-border-subtle; border-radius: $mf-radius-lg; background-color: $mf-surface; text-align: center; }
.return-button { display: inline-block; margin-top: 24rpx; padding: 0 24rpx; border-radius: $mf-radius-pill; background-color: $mf-gold-soft; color: $mf-gold-bright; font-size: 24rpx; line-height: 66rpx; }
</style>
