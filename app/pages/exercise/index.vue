<template>
  <view class="library">
    <view class="library-shell" :style="{ height: viewportHeight ? `${viewportHeight}px` : '100vh' }">
      <view class="header">
        <view>
          <text class="title">{{ isPicking ? '选择动作' : '动作库' }}</text>
          <text class="subtitle">共 <text class="library-total">{{ libraryTotal }}</text> 个全量动作 · {{ BODY_PARTS.length }} 大部位</text>
        </view>
        <button class="add-button" aria-label="新增自定义动作" @tap="openEditor">＋</button>
      </view>

      <view class="search">
        <view class="search-icon" />
        <input v-model="keyword" class="search-input" placeholder="搜 1002 动作、俗称或拼音（如 hdjjx / fjl / gt）" placeholder-class="search-placeholder" confirm-type="search" />
        <button v-if="keyword" class="clear-button" aria-label="清空搜索" @tap="keyword = ''">×</button>
      </view>

      <scroll-view class="equipment-scroll" scroll-x :show-scrollbar="false">
        <view class="equipment-list">
          <button
            v-for="option in equipmentOptions"
            :key="option"
            class="chip"
            :class="{ selected: equipment === option }"
            @tap="selectEquipment(option)"
          >{{ option }}</button>
        </view>
      </scroll-view>

      <view class="catalog">
        <scroll-view class="parts" scroll-y :show-scrollbar="false">
          <view class="part-list">
            <button
              v-for="part in BODY_PARTS"
              :key="part"
              class="part"
              :class="{ 'part-active': !globalResults && bodyPart === part, 'part-cardio': part === '有氧' }"
              @tap="selectPart(part)"
            >
              <view class="part-label">
                <view v-if="part === '有氧'" class="cardio-dot" />
                <text class="part-name">{{ part }}</text>
              </view>
              <text class="part-count">{{ partCounts[part] || 0 }}</text>
            </button>
          </view>
        </scroll-view>

        <scroll-view :key="filterKey" class="results" scroll-y :show-scrollbar="false">
          <view class="result-content">
            <view class="result-heading">
              <text class="result-caption">{{ resultLabel }}</text>
              <text class="result-total">{{ results.total }} 个</text>
            </view>
            <view v-if="!results.total" class="empty">
              <text class="empty-title">{{ equipment === '置顶' && !keyword.trim() ? '还没有收藏动作' : '没有符合条件的动作' }}</text>
              <text class="empty-copy">{{ equipment === '置顶' && !keyword.trim() ? '打开动作详情，点亮收藏星标。' : '试试其他关键词或器械。' }}</text>
            </view>

            <view v-for="group in results.groups" :key="group.equipment" class="group">
              <view class="group-heading">
                <text class="group-title">{{ group.equipment }}</text>
                <text class="group-count">{{ group.items.length }}</text>
              </view>
              <view class="tiles">
                <button v-for="item in group.items" :key="item.id" class="tile" :class="{ 'tile-cardio': item.bodyPart === '有氧' }" @tap="openExercise(item)">
                  <view class="media" :class="{ 'media-empty': !item.media?.thumb }">
                    <image v-if="item.media?.thumb" class="thumbnail" :src="item.media.thumb" mode="aspectFit" lazy-load />
                    <text v-else class="no-thumb">暂无演示图</text>
                    <text v-if="item.metricType === 'time'" class="duration-badge">时长</text>
                    <text v-if="item.isFavorite" class="star" aria-label="已收藏">★</text>
                  </view>
                  <text class="tile-name">{{ item.name }}</text>
                  <view v-if="globalResults || item.isCustom || mediaLabels[item.media?.matchType]" class="tile-meta">
                    <text v-if="globalResults" class="tile-part">{{ item.bodyPart }}</text>
                    <text v-if="item.isCustom" class="tile-label">自定义</text>
                    <text v-else-if="mediaLabels[item.media?.matchType]" class="tile-label">{{ mediaLabels[item.media.matchType] }}</text>
                  </view>
                </button>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, shallowRef, watch } from 'vue'
import { onLoad, onResize, onShow } from '@dcloudio/uni-app'
import { BODY_PARTS, EQUIPMENT_ORDER, getAllExercises, getPartCounts, queryExercises } from '../../services/exerciseService.js'
import { addExerciseToTodayPlan } from '../../services/workoutService.js'

const equipmentOptions = ['全部', '置顶', ...EQUIPMENT_ORDER]
const mediaLabels = { shared: '相近演示', fallback: '替代演示' }
const viewportHeight = ref(0)
const isPicking = ref(false)
const selecting = ref(false)
const keyword = ref('')
const equipment = ref('全部')
const bodyPart = ref(BODY_PARTS[0])
const libraryTotal = ref(0)
const partCounts = ref({})
const results = shallowRef({ total: 0, groups: [] })

const globalResults = computed(() => Boolean(keyword.value.trim()) || equipment.value === '置顶')
const resultLabel = computed(() => {
  if (keyword.value.trim()) return '搜索结果'
  if (equipment.value === '置顶') return '置顶动作'
  return `${bodyPart.value}训练`
})
const filterKey = computed(() => [bodyPart.value, equipment.value, keyword.value.trim()].join('|'))

watch([bodyPart, equipment, keyword], refreshResults)

onLoad((options) => {
  isPicking.value = options?.mode === 'pick'
})
onShow(() => {
  viewportHeight.value = (uni.getWindowInfo?.() || uni.getSystemInfoSync()).windowHeight
  libraryTotal.value = getAllExercises().length
  partCounts.value = getPartCounts()
  refreshResults()
})
onResize((event) => {
  if (event?.size?.windowHeight) viewportHeight.value = event.size.windowHeight
})

function refreshResults() {
  results.value = queryExercises({
    bodyPart: bodyPart.value,
    equipment: equipment.value,
    keyword: keyword.value,
    onlyFavorites: equipment.value === '置顶',
  })
}

function selectPart(part) {
  if (
    equipment.value === '置顶'
    || (part !== bodyPart.value && (part === '有氧' || equipment.value === '有氧器械'))
  ) equipment.value = '全部'
  bodyPart.value = part
  keyword.value = ''
}

function selectEquipment(option) {
  equipment.value = option
  if (option === '有氧器械' && !keyword.value.trim()) bodyPart.value = '有氧'
}

function openEditor() {
  uni.navigateTo({ url: '/pages/exercise/edit' })
}

function openExercise(item) {
  if (!isPicking.value) {
    uni.navigateTo({ url: `/pages/exercise/detail?id=${encodeURIComponent(item.id)}` })
    return
  }
  if (selecting.value) return
  selecting.value = true
  try {
    addExerciseToTodayPlan(item.id)
    uni.showToast({ title: '已加入今日训练', icon: 'success' })
    uni.navigateBack({ fail: () => { selecting.value = false } })
  } catch (error) {
    selecting.value = false
    uni.showToast({ title: '加入失败，请重试', icon: 'none' })
  }
}
</script>

<style lang="scss" scoped>
.library { min-height: 100vh; background: $mf-grad-obsidian; color: $mf-text; }
.library-shell { display: flex; flex-direction: column; overflow: hidden; }
.header { display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; padding: 24rpx 28rpx 20rpx; }
.title, .subtitle, .part-name, .part-count, .result-caption, .tile-name { display: block; }
.title { font-size: 52rpx; font-weight: 800; line-height: 1.14; color: $mf-text; }
.subtitle { margin-top: 8rpx; font-size: 24rpx; color: $mf-text-muted; }
.library-total, .part-count, .result-total, .group-count { font-variant-numeric: tabular-nums; }
.library-total { color: $mf-gold-bright; font-weight: 700; }
.add-button, .clear-button, .chip, .part, .tile { margin: 0; padding: 0; border: 0; font: inherit; line-height: 1.25; }
.add-button::after, .clear-button::after, .chip::after, .part::after, .tile::after { border: 0; }
.add-button { width: 78rpx; height: 74rpx; border-radius: $mf-radius-sm; background: $mf-grad-gold-shine; box-shadow: $mf-glow-gold; color: $mf-text-on-gold; font-size: 44rpx; line-height: 74rpx; font-weight: 700; }
.search { display: flex; flex-shrink: 0; align-items: center; height: 76rpx; margin: 0 28rpx 16rpx; padding: 0 20rpx; border: 2rpx solid $mf-border-subtle; border-radius: 22rpx; background-color: $mf-surface; }
.search-icon { position: relative; flex: 0 0 22rpx; height: 22rpx; margin-right: 18rpx; border: 2rpx solid $mf-gold-bright; border-radius: 50%; }
.search-icon::after { position: absolute; right: -8rpx; bottom: -4rpx; width: 10rpx; height: 2rpx; background-color: $mf-gold-bright; transform: rotate(45deg); content: ''; }
.search-input { flex: 1; min-width: 0; height: 72rpx; padding-left: 8rpx; background-color: transparent; font-size: 23rpx; color: $mf-text; }
.search-input ::v-deep .uni-input-input { background-color: transparent; color: $mf-text; }
.search-placeholder { color: $mf-text-muted; }
.clear-button { width: 52rpx; height: 52rpx; background: transparent; color: $mf-text-muted; font-size: 34rpx; line-height: 52rpx; }
.equipment-scroll { width: 100%; height: 76rpx; flex-shrink: 0; white-space: nowrap; }
.equipment-list { display: inline-flex; align-items: center; height: 68rpx; padding: 0 28rpx; }
.chip { flex-shrink: 0; margin-right: 12rpx; padding: 11rpx 24rpx; border: 2rpx solid $mf-border-subtle; border-radius: $mf-radius-pill; background-color: $mf-surface; color: $mf-text-secondary; font-size: 23rpx; }
.chip:last-child { margin-right: 0; }
.chip.selected { border-color: $mf-border-luxe; background: $mf-grad-gold-shine; color: $mf-text-on-gold; font-weight: 700; }
.catalog { display: flex; flex: 1; min-height: 0; border-top: 2rpx solid $mf-border-subtle; }
.parts { width: 146rpx; height: 100%; flex: 0 0 146rpx; border-right: 2rpx solid $mf-border-subtle; background-color: $mf-surface; }
.part-list { padding: 14rpx 9rpx 20rpx 0; }
.part { position: relative; width: 100%; min-height: 96rpx; margin-bottom: 5rpx; padding: 14rpx 0; border-radius: 0 20rpx 20rpx 0; background: transparent; text-align: center; color: $mf-text-secondary; }
.part-active { background: $mf-grad-hero; color: $mf-gold-bright; }
.part-active::before { position: absolute; top: 18%; left: 0; width: 6rpx; height: 64%; border-radius: 0 5rpx 5rpx 0; background: $mf-grad-gold-shine; box-shadow: 0 0 12rpx $mf-border-luxe; content: ''; }
.part-label { display: flex; align-items: center; justify-content: center; }
.part-cardio .part-label { color: $mf-cardio-bright; }
.cardio-dot { width: 9rpx; height: 9rpx; margin-right: 6rpx; border-radius: 50%; background-color: $mf-cardio; box-shadow: 0 0 12rpx $mf-cardio; }
.part-name { font-size: 29rpx; font-weight: 700; }
.part-count { margin-top: 6rpx; font-size: 22rpx; color: $mf-text-muted; }
.part-active .part-count { color: $mf-gold-bright; }
.results { flex: 1; width: 0; height: 100%; }
.result-content { padding: 20rpx 18rpx 36rpx; }
.result-heading { display: flex; align-items: center; justify-content: space-between; padding: 0 2rpx 12rpx; border-bottom: 2rpx solid $mf-border-subtle; }
.result-caption { color: $mf-text-secondary; font-size: 23rpx; font-weight: 600; }
.result-total { color: $mf-gold-bright; font-size: 23rpx; }
.group { margin-top: 20rpx; }
.group-heading { display: flex; align-items: center; padding: 0 0 12rpx; }
.group-title { margin-right: 12rpx; font-size: 29rpx; font-weight: 700; }
.group-count { color: $mf-gold-bright; font-size: 21rpx; }
.tiles { display: flex; flex-wrap: wrap; justify-content: space-between; }
.tile { width: 49%; min-width: 0; margin-bottom: 14rpx; padding: 8rpx; border: 2rpx solid $mf-border; border-radius: $mf-radius-lg; background: $mf-grad-card-luxe; color: $mf-text; text-align: left; }
.tile-cardio { border-color: $mf-cardio-bg; }
.media { position: relative; display: flex; align-items: center; justify-content: center; width: 100%; height: 194rpx; overflow: hidden; border: 2rpx solid $mf-border; border-radius: 28rpx; background-color: #FFFFFF; }
.thumbnail { display: block; width: 100%; height: 100%; }
.media-empty { border-color: $mf-border-subtle; background-color: $mf-surface-elevated; }
.no-thumb { font-size: 21rpx; color: $mf-text-muted; }
.star { position: absolute; top: 8rpx; right: 8rpx; width: 38rpx; height: 38rpx; border-radius: 50%; background: $mf-grad-gold-shine; box-shadow: $mf-glow-gold; color: $mf-text-on-gold; text-align: center; font-size: 23rpx; line-height: 38rpx; }
.duration-badge { position: absolute; left: 8rpx; bottom: 8rpx; padding: 5rpx 11rpx; border-radius: $mf-radius-pill; background: $mf-grad-cardio; color: $mf-text-on-gold; font-size: 20rpx; font-weight: 700; }
.tile-name { padding: 11rpx 4rpx 6rpx; font-size: 24rpx; font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; }
.tile-meta { display: flex; flex-wrap: wrap; align-items: center; padding: 0 4rpx 6rpx; font-size: 19rpx; }
.tile-part { margin-right: 8rpx; color: $mf-text-muted; }
.tile-label { padding: 4rpx 8rpx; border-radius: $mf-radius-pill; background-color: $mf-gold-soft; color: $mf-gold-bright; }
.empty { margin-top: 28rpx; padding: 40rpx 20rpx; border: 2rpx solid $mf-border-subtle; border-radius: $mf-radius-md; background: $mf-grad-hero; text-align: center; }
.empty-title, .empty-copy { display: block; }
.empty-title { font-size: 26rpx; font-weight: 700; }
.empty-copy { margin-top: 10rpx; color: $mf-text-secondary; font-size: 22rpx; line-height: 1.45; }
</style>
