<template>
    <view class="picker-page">
        <!-- 顶部搜索与器械筛选 -->
        <view class="top-box">
            <input
                v-model="keyword"
                class="search-input"
                placeholder="搜 1002 动作、俗称或拼音（如 hdjjx / fjl / glwt）"
                placeholder-style="color:#787368"
            />
            <scroll-view scroll-x class="eq-scroll" :show-scrollbar="false">
                <view class="eq-row">
                    <text
                        v-for="eq in equipmentTabs"
                        :key="eq"
                        class="eq-pill"
                        :class="{ active: activeEquipment === eq }"
                        @click="activeEquipment = eq"
                    >{{ eq }}</text>
                </view>
            </scroll-view>
        </view>

        <!-- 双栏主体：左侧 8 大部位可滚动 -->
        <view class="split-body">
            <scroll-view scroll-y class="part-rail" :show-scrollbar="false">
                <view
                    v-for="p in parts"
                    :key="p"
                    class="part-item"
                    :class="{ active: !keyword && activePart === p }"
                    @click="selectPart(p)"
                >
                    <view v-if="!keyword && activePart === p" class="part-bar" :style="{ backgroundColor: partAccent(p) }"></view>
                    <text class="part-name">{{ p }}</text>
                    <text class="part-cnt">{{ partCounts[p] || 0 }}</text>
                </view>
            </scroll-view>

            <scroll-view scroll-y class="grid-area" :show-scrollbar="false">
                <view v-if="result.total === 0" class="empty-box">
                    <text class="empty-txt">未找到匹配动作，换个词或切器械试试</text>
                </view>
                <view v-for="grp in result.groups" :key="grp.equipment" class="grp-block">
                    <view class="grp-head">
                        <text class="grp-title">{{ grp.equipment }}</text>
                        <text class="grp-cnt">{{ grp.items.length }}</text>
                    </view>
                    <view class="card-grid">
                        <view
                            v-for="item in grp.items"
                            :key="item.id"
                            class="ex-tile"
                            @click="pickOne(item)"
                        >
                            <view class="tile-img-box">
                                <image v-if="item.media?.thumb" :src="item.media.thumb" class="tile-img" mode="aspectFit" lazy-load />
                                <text v-if="item.metricType === 'time'" class="tile-cardio">时长</text>
                            </view>
                            <text class="tile-name">{{ item.name }}</text>
                            <text class="tile-add">+ 选入</text>
                        </view>
                    </view>
                </view>
            </scroll-view>
        </view>
    </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { BODY_PARTS, EQUIPMENT_ORDER, PART_COLORS, getPartCounts, queryExercises } from '../../services/exerciseService.js'
import { addExerciseToTodayPlan } from '../../services/workoutService.js'

const target = ref('plan')
const parts = BODY_PARTS
const equipmentTabs = ['全部', '置顶', ...EQUIPMENT_ORDER]
const partCounts = ref({})
const activePart = ref('胸')
const activeEquipment = ref('全部')
const keyword = ref('')

onLoad((options) => {
    target.value = options?.target || 'plan'
    partCounts.value = getPartCounts()
})

const result = computed(() => queryExercises({
    bodyPart: activePart.value,
    equipment: activeEquipment.value,
    keyword: keyword.value,
}))

function partAccent(p) {
    return PART_COLORS[p] || '#D4AF37'
}

function selectPart(p) {
    activePart.value = p
    keyword.value = ''
}

function pickOne(item) {
    if (target.value === 'workout') {
        uni.setStorageSync('movefit_pending_workout_ex', item.id)
    } else if (target.value === 'plan') {
        uni.setStorageSync('movefit_pending_plan_ex', item.id)
    } else {
        addExerciseToTodayPlan(item.id)
    }
    uni.showToast({ title: `已添加：${item.name}`, icon: 'none', duration: 1200 })
    setTimeout(() => {
        uni.navigateBack()
    }, 220)
}
</script>

<style lang="scss" scoped>
.picker-page {
    height: 100vh;
    background-color: $mf-bg;
    display: flex;
    flex-direction: column;
}
.top-box {
    padding: 18rpx 24rpx 14rpx;
    background-color: $mf-surface;
    border-bottom: 2rpx solid $mf-border-subtle;
}
.search-input {
    height: 76rpx;
    background-color: $mf-surface-elevated;
    border: 2rpx solid $mf-border;
    border-radius: $mf-radius-pill;
    padding: 0 26rpx;
    font-size: 25rpx;
    color: $mf-text;
    margin-bottom: 14rpx;
}
.eq-scroll {
    white-space: nowrap;
}
.eq-row {
    display: flex;
    gap: 12rpx;
}
.eq-pill {
    padding: 8rpx 22rpx;
    border-radius: $mf-radius-pill;
    background-color: $mf-surface-elevated;
    border: 2rpx solid $mf-border-subtle;
    font-size: 22rpx;
    color: $mf-text-secondary;
    flex-shrink: 0;
}
.eq-pill.active {
    background-color: $mf-gold-soft;
    border-color: $mf-gold;
    color: $mf-gold-bright;
    font-weight: 700;
}

.split-body {
    flex: 1;
    display: flex;
    overflow: hidden;
}
.part-rail {
    width: 140rpx;
    background-color: $mf-surface;
    border-right: 2rpx solid $mf-border-subtle;
}
.part-item {
    position: relative;
    padding: 24rpx 8rpx;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6rpx;
}
.part-item.active {
    background-color: $mf-bg;
}
.part-bar {
    position: absolute;
    left: 0;
    top: 18rpx;
    bottom: 18rpx;
    width: 6rpx;
    border-radius: 0 6rpx 6rpx 0;
}
.part-name {
    font-size: 26rpx;
    font-weight: 700;
    color: $mf-text-secondary;
}
.part-item.active .part-name {
    color: $mf-gold-bright;
}
.part-cnt {
    font-size: 19rpx;
    color: $mf-text-muted;
    font-variant-numeric: tabular-nums;
}

.grid-area {
    flex: 1;
    padding: 16rpx 18rpx;
}
.empty-box {
    padding: 120rpx 0;
    text-align: center;
}
.empty-txt {
    font-size: 26rpx;
    color: $mf-text-muted;
}
.grp-block {
    margin-bottom: 24rpx;
}
.grp-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12rpx;
    padding: 0 6rpx;
}
.grp-title {
    font-size: 25rpx;
    font-weight: 800;
    color: $mf-gold-bright;
}
.grp-cnt {
    font-size: 21rpx;
    color: $mf-text-muted;
}
.card-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 14rpx;
}
.ex-tile {
    width: 47.6%;
    background: $mf-grad-card-luxe;
    border: 2rpx solid $mf-border-subtle;
    border-radius: 22rpx;
    padding: 14rpx;
    display: flex;
    flex-direction: column;
    gap: 10rpx;
}
.tile-img-box {
    position: relative;
    width: 100%;
    height: 156rpx;
    background-color: #FFFFFF;
    border: 2rpx solid $mf-border;
    border-radius: 16rpx;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
}
.tile-img {
    width: 140rpx;
    height: 140rpx;
}
.tile-cardio {
    position: absolute;
    right: 8rpx;
    bottom: 8rpx;
    font-size: 17rpx;
    font-weight: 800;
    color: #FFFFFF;
    background: $mf-grad-cardio;
    padding: 2rpx 10rpx;
    border-radius: 8rpx;
}
.tile-name {
    font-size: 24rpx;
    font-weight: 700;
    color: $mf-text;
    line-height: 1.35;
    min-height: 64rpx;
}
.tile-add {
    text-align: center;
    font-size: 22rpx;
    font-weight: 800;
    color: $mf-text-on-gold;
    background: $mf-grad-gold-shine;
    padding: 8rpx 0;
    border-radius: $mf-radius-pill;
}
</style>
