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
                    <text class="brand-date">{{ todayLabel }} · 891 全量离线动作</text>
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
                    <text class="resume-tag">训练进行中</text>
                    <text class="resume-title">{{ activeWorkout.title }}</text>
                </view>
            </view>
            <text class="resume-cta">继续开练 ›</text>
        </view>

        <!-- 本周打卡战绩能量卡 -->
        <view class="card week-card">
            <view class="card-head">
                <view class="head-left">
                    <view class="gold-bar"></view>
                    <text class="card-title">本周训练打卡</text>
                </view>
                <view class="week-badges">
                    <text v-if="weekHeat.totalCardioMin > 0" class="cardio-pill">有氧 {{ weekHeat.totalCardioMin }}m</text>
                    <text class="week-count">
                        <text class="week-num">{{ weekInfo.trainedCount }}</text>
                        <text class="week-den"> / {{ weekInfo.targetDays }} 天</text>
                    </text>
                </view>
            </view>
            <view class="week-days">
                <view v-for="d in weekInfo.days" :key="d.date" class="day-col">
                    <text class="day-label" :class="{ today: d.isToday }">{{ d.label }}</text>
                    <view class="day-circle" :class="{ done: d.done, today: d.isToday && !d.done }">
                        <text v-if="d.done" class="day-check">✓</text>
                        <view v-else-if="d.isToday" class="today-core"></view>
                    </view>
                </view>
            </view>
            <view class="week-bar-track">
                <view class="week-bar-fill" :style="{ width: Math.min(100, (weekInfo.trainedCount / weekInfo.targetDays) * 100) + '%' }"></view>
            </view>
        </view>

        <!-- 今日训练旗舰英雄卡 -->
        <view class="hero-card">
            <view class="hero-top">
                <view class="hero-pill-row">
                    <text class="hero-badge" :style="{ backgroundColor: partAccent(todayPlan.bodyPart) }">{{ todayPlan.bodyPart || '综合' }}</text>
                    <text class="hero-tag">今日主训计划</text>
                </view>
                <text class="hero-edit" @click="editTodayPlan">编辑计划 ›</text>
            </view>
            <text class="hero-title">{{ todayPlan.name || '今日训练' }}</text>
            <text class="hero-sub">
                {{ todayPlan.subtitle || '点击动作可预览 3D 动图与发力肌群' }} · {{ todayPlan.items.length }} 项 · 约 {{ todayPlan.estMinutes || 45 }} 分钟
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
                        <text v-if="item.metricType === 'time'" class="thumb-cardio-tag">有氧</text>
                    </view>
                    <text class="thumb-name">{{ item.name }}</text>
                </view>
                <view v-if="todayPlan.items.length > 4" class="thumb-more" @click="editTodayPlan">
                    <text class="thumb-more-num">+{{ todayPlan.items.length - 4 }}</text>
                    <text class="thumb-more-txt">更多</text>
                </view>
            </view>

            <button class="btn-start" @click="handleStartToday">
                {{ activeWorkout ? '⚡ 继续当前训练' : '⚡ 立即开始今日训练' }}
            </button>
        </view>

        <!-- 快捷训练模板库（推/拉/腿/手臂核心/高效有氧） -->
        <view class="section-head">
            <view class="head-left">
                <view class="gold-bar"></view>
                <text class="section-title">旗舰训练模板</text>
            </view>
            <text class="section-link" @click="createNewTemplate">+ 新建模板</text>
        </view>
        <scroll-view scroll-x class="tpl-scroll" :show-scrollbar="false">
            <view class="tpl-row">
                <view
                    v-for="tpl in templates"
                    :key="tpl.id"
                    class="tpl-card"
                    :class="{ active: todayPlan.id === tpl.id, cardio: tpl.bodyPart === '有氧' }"
                    @click="selectTemplate(tpl)"
                >
                    <view class="tpl-top">
                        <view class="tpl-part-row">
                            <view class="tpl-dot" :style="{ backgroundColor: partAccent(tpl.bodyPart) }"></view>
                            <text class="tpl-part">{{ tpl.bodyPart }}</text>
                        </view>
                        <text class="tpl-cnt">{{ tpl.items.length }} 项</text>
                    </view>
                    <text class="tpl-name">{{ tpl.name }}</text>
                    <text class="tpl-sub">{{ tpl.subtitle || '点击设为今日计划' }}</text>
                    <view class="tpl-foot">
                        <text class="tpl-time">约 {{ tpl.estMinutes || 45 }}m</text>
                        <text class="tpl-go" @click.stop="startTemplateNow(tpl)">开练 ›</text>
                    </view>
                </view>
            </view>
        </scroll-view>

        <!-- 本周肌群热力图舞台卡片 -->
        <view class="section-head mt-lg">
            <view class="head-left">
                <view class="gold-bar"></view>
                <text class="section-title">本周肌群热力舞台</text>
            </view>
            <text class="section-link" @click="goStats">详细统计 ›</text>
        </view>
        <view class="card heat-card">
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
                    <text class="legend-txt">低</text>
                    <view class="dot d1"></view>
                    <view class="dot d2"></view>
                    <view class="dot d3"></view>
                    <view class="dot d4"></view>
                    <text class="legend-txt">高热</text>
                </view>
                <text class="heat-hint">{{ weekHeat.totalSets > 0 ? '正背 89 块肌群实时点亮，点击右上查看 8 部位分布' : '完成首组打卡后，这里会实时点亮发力肌群' }}</text>
            </view>
        </view>

        <view class="bottom-spacer"></view>
    </scroll-view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { PART_COLORS, getExerciseById } from '../../services/exerciseService.js'
import {
    getTemplates,
    getTodayPlan,
    applyTemplateToToday,
    getActiveWorkout,
    startWorkoutFromPlan,
    getThisWeekOverview,
    getMuscleHeatmapStats,
    getProfileSummary,
} from '../../services/workoutService.js'
import { buildMuscleSvgDataUri } from '../../utils/muscleSvg.js'

const todayPlan = ref({ id: '', name: '', subtitle: '', bodyPart: '胸', estMinutes: 45, items: [] })
const templates = ref([])
const activeWorkout = ref(null)
const weekInfo = ref({ days: [], trainedCount: 0, targetDays: 5 })
const weekHeat = ref({ totalSets: 0, totalCardioMin: 0, sessionCount: 0, intensityMap: {} })
const profile = ref({ uniqueDays: 0, totalSets: 0, monthVolume: 0, totalCardioMin: 0 })

const todayLabel = computed(() => {
    const d = new Date()
    const w = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()]
    return `${d.getMonth() + 1}月${d.getDate()}日 · ${w}`
})

const previewItems = computed(() => {
    return (todayPlan.value.items || []).slice(0, 4).map((it) => {
        const ex = getExerciseById(it.exerciseId)
        return {
            exerciseId: it.exerciseId,
            name: ex ? ex.name : '动作',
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

function loadAll() {
    templates.value = getTemplates()
    todayPlan.value = getTodayPlan()
    activeWorkout.value = getActiveWorkout()
    weekInfo.value = getThisWeekOverview()
    weekHeat.value = getMuscleHeatmapStats('week')
    profile.value = getProfileSummary()
}

onShow(() => {
    loadAll()
})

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

function goStats() {
    uni.switchTab({ url: '/pages/stats/index' })
}

function goMine() {
    uni.switchTab({ url: '/pages/mine/index' })
}
</script>

<style lang="scss" scoped>
.page {
    min-height: 100vh;
    background-color: $mf-bg;
    padding: 20rpx 28rpx 0;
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
    gap: 18rpx;
}
.logo-wrap {
    width: 84rpx;
    height: 84rpx;
    border-radius: 22rpx;
    border: 2rpx solid $mf-border-luxe;
    overflow: hidden;
    box-shadow: $mf-glow-gold;
    background-color: #080A0F;
}
.brand-logo {
    width: 100%;
    height: 100%;
    display: block;
}
.brand-text {
    display: flex;
    flex-direction: column;
}
.brand-name-row {
    display: flex;
    align-items: center;
    gap: 10rpx;
}
.brand-title {
    font-size: 40rpx;
    font-weight: 800;
    color: $mf-text;
    letter-spacing: 1rpx;
}
.brand-pro {
    font-size: 18rpx;
    font-weight: 800;
    color: $mf-text-on-gold;
    background: $mf-grad-gold-shine;
    padding: 3rpx 12rpx;
    border-radius: 8rpx;
    letter-spacing: 1rpx;
}
.brand-date {
    font-size: 22rpx;
    color: $mf-text-muted;
    margin-top: 4rpx;
}
.profile-chip {
    display: flex;
    align-items: baseline;
    gap: 4rpx;
    padding: 12rpx 22rpx;
    border-radius: $mf-radius-pill;
    background: $mf-grad-card-luxe;
    border: 2rpx solid $mf-border;
}
.profile-num {
    font-size: 32rpx;
    font-weight: 800;
    color: $mf-gold-bright;
    font-variant-numeric: tabular-nums;
}
.profile-unit {
    font-size: 20rpx;
    color: $mf-text-muted;
}

.resume-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: linear-gradient(115deg, rgba(212, 175, 55, 0.22), rgba(34, 197, 94, 0.14));
    border: 2rpx solid $mf-border-luxe;
    border-radius: $mf-radius-md;
    padding: 18rpx 24rpx;
    margin-bottom: 22rpx;
    box-shadow: $mf-glow-gold;
}
.resume-left {
    display: flex;
    align-items: center;
    gap: 14rpx;
}
.pulse-dot {
    width: 16rpx;
    height: 16rpx;
    border-radius: 50%;
    background-color: $mf-success;
    box-shadow: 0 0 12rpx rgba(34, 197, 94, 0.8);
}
.resume-copy {
    display: flex;
    flex-direction: column;
}
.resume-tag {
    font-size: 19rpx;
    color: $mf-success-text;
    font-weight: 700;
}
.resume-title {
    font-size: 27rpx;
    color: $mf-text;
    font-weight: 800;
}
.resume-cta {
    font-size: 24rpx;
    color: $mf-text-on-gold;
    background: $mf-grad-gold-shine;
    padding: 10rpx 22rpx;
    border-radius: $mf-radius-pill;
    font-weight: 800;
}

.card {
    background: $mf-grad-card-luxe;
    border: 2rpx solid $mf-border-subtle;
    border-radius: $mf-radius-lg;
    padding: 24rpx;
    margin-bottom: 24rpx;
    box-shadow: $mf-glow-card;
}
.card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 20rpx;
}
.head-left {
    display: flex;
    align-items: center;
    gap: 12rpx;
}
.gold-bar {
    width: 8rpx;
    height: 28rpx;
    border-radius: 6rpx;
    background: $mf-grad-gold-shine;
}
.card-title {
    font-size: 28rpx;
    font-weight: 700;
    color: $mf-text;
}
.week-badges {
    display: flex;
    align-items: center;
    gap: 14rpx;
}
.cardio-pill {
    font-size: 20rpx;
    font-weight: 700;
    color: $mf-cardio-bright;
    background-color: $mf-cardio-bg;
    padding: 4rpx 14rpx;
    border-radius: $mf-radius-pill;
}
.week-num {
    font-size: 34rpx;
    font-weight: 800;
    color: $mf-gold-bright;
    font-variant-numeric: tabular-nums;
}
.week-den {
    font-size: 22rpx;
    color: $mf-text-muted;
}
.week-days {
    display: flex;
    justify-content: space-between;
    margin-bottom: 18rpx;
}
.day-col {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10rpx;
}
.day-label {
    font-size: 21rpx;
    color: $mf-text-muted;
}
.day-label.today {
    color: $mf-gold-bright;
    font-weight: 800;
}
.day-circle {
    width: 54rpx;
    height: 54rpx;
    border-radius: 50%;
    background-color: $mf-surface-elevated;
    border: 2rpx solid $mf-border-subtle;
    display: flex;
    align-items: center;
    justify-content: center;
}
.day-circle.done {
    background-color: $mf-success;
    border-color: $mf-success;
    box-shadow: 0 0 14rpx rgba(34, 197, 94, 0.45);
}
.day-circle.today {
    border: 3rpx solid $mf-gold-bright;
    background-color: $mf-gold-soft;
}
.today-core {
    width: 14rpx;
    height: 14rpx;
    border-radius: 50%;
    background-color: $mf-gold-bright;
}
.day-check {
    color: #091B10;
    font-size: 26rpx;
    font-weight: 800;
}
.week-bar-track {
    height: 8rpx;
    background-color: $mf-surface-elevated;
    border-radius: $mf-radius-pill;
    overflow: hidden;
}
.week-bar-fill {
    height: 100%;
    background: $mf-grad-gold-shine;
    border-radius: $mf-radius-pill;
}

.hero-card {
    background: $mf-grad-hero;
    border: 2rpx solid $mf-border-luxe;
    border-radius: $mf-radius-xl;
    padding: 28rpx;
    margin-bottom: 28rpx;
    box-shadow: $mf-glow-card;
}
.hero-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 14rpx;
}
.hero-pill-row {
    display: flex;
    align-items: center;
    gap: 12rpx;
}
.hero-badge {
    font-size: 20rpx;
    font-weight: 800;
    color: $mf-text-on-gold;
    padding: 4rpx 16rpx;
    border-radius: $mf-radius-pill;
}
.hero-tag {
    font-size: 22rpx;
    color: $mf-gold-bright;
    font-weight: 700;
    letter-spacing: 1rpx;
}
.hero-edit {
    font-size: 23rpx;
    color: $mf-text-secondary;
    padding: 6rpx 16rpx;
    border-radius: $mf-radius-pill;
    background-color: rgba(255, 255, 255, 0.06);
}
.hero-title {
    display: block;
    font-size: 46rpx;
    font-weight: 800;
    color: $mf-text;
    line-height: 1.2;
}
.hero-sub {
    display: block;
    font-size: 23rpx;
    color: $mf-text-secondary;
    margin-top: 8rpx;
    margin-bottom: 22rpx;
}
.hero-thumbs {
    display: flex;
    gap: 14rpx;
    margin-bottom: 24rpx;
}
.thumb-chip {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8rpx;
}
.thumb-img-box {
    position: relative;
    width: 100%;
    height: 120rpx;
    background-color: #FFFFFF;
    border: 2rpx solid $mf-border;
    border-radius: 20rpx;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
}
.thumb-img {
    width: 106rpx;
    height: 106rpx;
}
.thumb-cardio-tag {
    position: absolute;
    right: 6rpx;
    bottom: 6rpx;
    font-size: 16rpx;
    font-weight: 800;
    color: #FFFFFF;
    background: $mf-grad-cardio;
    padding: 2rpx 8rpx;
    border-radius: 6rpx;
}
.thumb-name {
    font-size: 20rpx;
    color: $mf-text-secondary;
    max-width: 136rpx;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.thumb-more {
    width: 102rpx;
    height: 120rpx;
    border-radius: 20rpx;
    background-color: $mf-gold-soft;
    border: 2rpx solid $mf-border;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
}
.thumb-more-num {
    font-size: 28rpx;
    font-weight: 800;
    color: $mf-gold-bright;
}
.thumb-more-txt {
    font-size: 19rpx;
    color: $mf-text-muted;
}
.btn-start {
    width: 100%;
    height: 92rpx;
    line-height: 92rpx;
    border-radius: $mf-radius-pill;
    background: $mf-grad-gold-shine;
    color: $mf-text-on-gold;
    font-size: 31rpx;
    font-weight: 800;
    letter-spacing: 1rpx;
    border: none;
    box-shadow: $mf-glow-gold;
}
.btn-start::after { border: none; }

.section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 16rpx;
}
.mt-lg { margin-top: 26rpx; }
.section-title {
    font-size: 31rpx;
    font-weight: 800;
    color: $mf-text;
}
.section-link {
    font-size: 23rpx;
    color: $mf-gold-bright;
    font-weight: 700;
}

.tpl-scroll {
    white-space: nowrap;
}
.tpl-row {
    display: flex;
    gap: 16rpx;
    padding-bottom: 8rpx;
}
.tpl-card {
    width: 316rpx;
    flex-shrink: 0;
    background: $mf-grad-card-luxe;
    border: 2rpx solid $mf-border-subtle;
    border-radius: $mf-radius-md;
    padding: 22rpx;
    display: flex;
    flex-direction: column;
    box-shadow: $mf-glow-card;
}
.tpl-card.active {
    border-color: $mf-border-luxe;
    background: $mf-grad-hero;
}
.tpl-card.cardio {
    border-color: rgba(255, 107, 53, 0.42);
}
.tpl-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 12rpx;
}
.tpl-part-row {
    display: flex;
    align-items: center;
    gap: 8rpx;
}
.tpl-dot {
    width: 12rpx;
    height: 12rpx;
    border-radius: 50%;
}
.tpl-part {
    font-size: 22rpx;
    font-weight: 700;
    color: $mf-gold-bright;
}
.tpl-cnt {
    font-size: 20rpx;
    color: $mf-text-muted;
}
.tpl-name {
    font-size: 28rpx;
    font-weight: 800;
    color: $mf-text;
    margin-bottom: 6rpx;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.tpl-sub {
    font-size: 21rpx;
    color: $mf-text-muted;
    margin-bottom: 18rpx;
    white-space: normal;
    line-height: 1.4;
}
.tpl-foot {
    margin-top: auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 12rpx;
    border-top: 1px solid $mf-border-subtle;
}
.tpl-time {
    font-size: 20rpx;
    color: $mf-text-subtle;
}
.tpl-go {
    font-size: 22rpx;
    color: $mf-gold-bright;
    font-weight: 800;
}

.heat-card {
    display: flex;
    align-items: center;
    gap: 24rpx;
    border-color: $mf-border;
}
.heat-stage {
    display: flex;
    gap: 6rpx;
    padding: 14rpx 10rpx;
    background-color: $mf-anatomy-bg;
    border: 2rpx solid $mf-border;
    border-radius: 22rpx;
    flex-shrink: 0;
}
.heat-img {
    width: 112rpx;
    height: 236rpx;
}
.heat-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 14rpx;
}
.heat-kpi-row {
    display: flex;
    gap: 20rpx;
}
.heat-kpi {
    display: flex;
    flex-direction: column;
}
.heat-kpi-val {
    font-size: 46rpx;
    font-weight: 800;
    color: $mf-gold-bright;
    line-height: 1.1;
    font-variant-numeric: tabular-nums;
}
.heat-kpi-lbl {
    font-size: 21rpx;
    color: $mf-text-muted;
    margin-top: 4rpx;
}
.heat-legend {
    display: flex;
    align-items: center;
    gap: 8rpx;
}
.legend-txt {
    font-size: 20rpx;
    color: $mf-text-muted;
}
.dot {
    width: 22rpx;
    height: 12rpx;
    border-radius: 4rpx;
}
.d1 { background-color: $mf-heat-1; }
.d2 { background-color: $mf-heat-2; }
.d3 { background-color: $mf-heat-3; }
.d4 { background-color: $mf-heat-4; }
.heat-hint {
    font-size: 21rpx;
    color: $mf-text-secondary;
    line-height: 1.5;
}

.bottom-spacer {
    height: 44rpx;
}
</style>
