<template>
    <view class="plan-page">
        <scroll-view scroll-y class="scroll-area">
            <!-- 计划基础信息 -->
            <view class="card">
                <text class="label">计划名称</text>
                <input v-model="plan.name" class="input" placeholder="例如：推日 / 跑步机爬坡燃脂" placeholder-style="color:#787368" />
                <text class="label mt">简短说明</text>
                <input v-model="plan.subtitle" class="input" placeholder="例如：胸肩强化 + 20分钟爬坡收尾" placeholder-style="color:#787368" />
                <text class="label mt">主训练部位（全 8 部位）</text>
                <view class="part-row">
                    <text
                        v-for="p in parts"
                        :key="p"
                        class="part-chip"
                        :class="{ active: plan.bodyPart === p }"
                        @click="plan.bodyPart = p"
                    >{{ p }}</text>
                </view>
            </view>

            <!-- 动作清单 -->
            <view class="sec-head">
                <text class="sec-title">已安排动作（{{ plan.items.length }}）</text>
                <text class="sec-add" @click="pickExercise">+ 从 1002 动作库挑选</text>
            </view>

            <view v-if="plan.items.length === 0" class="empty-card">
                <text class="empty-txt">当前还没有安排动作</text>
                <button class="btn-outline" @click="pickExercise">+ 去 1002 动作库选动作</button>
            </view>

            <view v-for="(item, idx) in plan.items" :key="item.exerciseId + '_' + idx" class="item-card">
                <view class="item-top">
                    <view class="item-thumb-box">
                        <image v-if="getMeta(item.exerciseId)?.thumb" :src="getMeta(item.exerciseId).thumb" class="item-thumb" mode="aspectFit" />
                    </view>
                    <view class="item-info">
                        <text class="item-name">{{ getMeta(item.exerciseId)?.name || '未知动作' }}</text>
                        <text class="item-meta">
                            {{ getMeta(item.exerciseId)?.metricType === 'time' ? `有氧/时长 · ${item.sets.length} 段` : `${item.sets.length} 组 · 组休 ${item.restSec || 90}s` }}
                        </text>
                    </view>
                    <view class="item-ops">
                        <text class="op-btn" @click="moveItem(idx, -1)">↑</text>
                        <text class="op-btn" @click="moveItem(idx, 1)">↓</text>
                        <text class="op-btn danger" @click="removeItem(idx)">✕</text>
                    </view>
                </view>

                <!-- 力量 / 徒手 / 有氧时长智能参数编辑 -->
                <view v-if="getMeta(item.exerciseId)?.metricType === 'time'" class="param-row">
                    <view class="param-box">
                        <text class="param-lbl">坡度/档位</text>
                        <view class="stepper">
                            <text class="st-btn" @click="changeDefaultWeight(idx, -1)">-</text>
                            <text class="st-val">{{ item.sets[0]?.weight || 0 }}</text>
                            <text class="st-btn" @click="changeDefaultWeight(idx, 1)">+</text>
                        </view>
                    </view>
                    <view class="param-box">
                        <text class="param-lbl">时长(分钟)</text>
                        <view class="stepper">
                            <text class="st-btn" @click="changeDefaultReps(idx, -5)">-</text>
                            <text class="st-val">{{ item.sets[0]?.reps || 20 }}</text>
                            <text class="st-btn" @click="changeDefaultReps(idx, 5)">+</text>
                        </view>
                    </view>
                </view>
                <view v-else class="param-row">
                    <view class="param-box">
                        <text class="param-lbl">组数</text>
                        <view class="stepper">
                            <text class="st-btn" @click="changeSetCount(idx, -1)">-</text>
                            <text class="st-val">{{ item.sets.length }}</text>
                            <text class="st-btn" @click="changeSetCount(idx, 1)">+</text>
                        </view>
                    </view>
                    <view class="param-box">
                        <text class="param-lbl">默认重量({{ unit }})</text>
                        <view class="stepper">
                            <text class="st-btn" @click="changeDefaultWeight(idx, -stepW)">-</text>
                            <text class="st-val">{{ displayW(item.sets[0]?.weight || 0) }}</text>
                            <text class="st-btn" @click="changeDefaultWeight(idx, stepW)">+</text>
                        </view>
                    </view>
                    <view class="param-box">
                        <text class="param-lbl">目标次数</text>
                        <view class="stepper">
                            <text class="st-btn" @click="changeDefaultReps(idx, -1)">-</text>
                            <text class="st-val">{{ item.sets[0]?.reps || 10 }}</text>
                            <text class="st-btn" @click="changeDefaultReps(idx, 1)">+</text>
                        </view>
                    </view>
                </view>
            </view>

            <view style="height: 150rpx;"></view>
        </scroll-view>

        <!-- 底部双操作栏 -->
        <view class="footer">
            <button class="btn-secondary" @click="saveAsTemplate">存为模板</button>
            <button class="btn-primary" @click="saveAsToday">设为今日计划</button>
        </view>
    </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { storageRepo } from '../../repositories/storageRepo.js'
import { BODY_PARTS, getExerciseById } from '../../services/exerciseService.js'
import { getTodayPlan, setTodayPlan, saveTemplate, displayWeight, toKg } from '../../services/workoutService.js'

const parts = BODY_PARTS
const settings = ref(storageRepo.getSettings())
const mode = ref('today')
const plan = ref({ id: '', name: '自定义训练', subtitle: '', bodyPart: '胸', estMinutes: 40, items: [] })

const unit = computed(() => settings.value.unit || 'kg')
const stepW = computed(() => (unit.value === 'lb' ? 5 : 2.5))
function displayW(kg) { return displayWeight(kg, unit.value) }

onLoad((options) => {
    mode.value = options?.mode || 'today'
    if (mode.value === 'new') {
        plan.value = { id: `tpl_${Date.now()}`, name: '新训练模板', subtitle: '自定义组合', bodyPart: '胸', estMinutes: 30, items: [] }
    } else {
        plan.value = JSON.parse(JSON.stringify(getTodayPlan()))
    }
})

onShow(() => {
    settings.value = storageRepo.getSettings()
    const pickedId = uni.getStorageSync('movefit_pending_plan_ex')
    if (pickedId) {
        uni.removeStorageSync('movefit_pending_plan_ex')
        const ex = getExerciseById(pickedId)
        if (ex) {
            const sets = ex.metricType === 'time'
                ? [{ weight: ex.bodyPart === '有氧' ? 8 : 0, reps: ex.bodyPart === '有氧' ? 20 : 1 }]
                : [
                    { weight: ex.metricType === 'reps' ? 0 : 20, reps: 10 },
                    { weight: ex.metricType === 'reps' ? 0 : 20, reps: 10 },
                    { weight: ex.metricType === 'reps' ? 0 : 20, reps: 10 },
                ]
            plan.value.items.push({
                exerciseId: ex.id,
                restSec: settings.value.defaultRestSec || 90,
                sets,
            })
        }
    }
})

function getMeta(id) {
    const ex = getExerciseById(id)
    return ex ? { name: ex.name, thumb: ex.media?.thumb || '', metricType: ex.metricType || 'weight_reps' } : null
}

function pickExercise() {
    uni.navigateTo({ url: '/pages/exercise/picker?target=plan' })
}

function moveItem(idx, dir) {
    const arr = plan.value.items
    const target = idx + dir
    if (target < 0 || target >= arr.length) return
    const tmp = arr[idx]
    arr[idx] = arr[target]
    arr[target] = tmp
}

function removeItem(idx) {
    plan.value.items.splice(idx, 1)
}

function changeSetCount(idx, delta) {
    const sets = plan.value.items[idx].sets
    if (delta > 0 && sets.length < 10) {
        const last = sets[sets.length - 1] || { weight: 20, reps: 10 }
        sets.push({ ...last })
    } else if (delta < 0 && sets.length > 1) {
        sets.pop()
    }
}

function changeDefaultWeight(idx, deltaDisp) {
    const item = plan.value.items[idx]
    const isTime = getMeta(item.exerciseId)?.metricType === 'time'
    const sets = item.sets
    if (isTime) {
        const next = Math.max(0, Math.round(((sets[0]?.weight || 0) + deltaDisp) * 10) / 10)
        sets.forEach((s) => { s.weight = next })
    } else {
        const curDisp = displayW(sets[0]?.weight || 0)
        const nextKg = toKg(Math.max(0, Math.round((curDisp + deltaDisp) * 10) / 10), unit.value)
        sets.forEach((s) => { s.weight = nextKg })
    }
}

function changeDefaultReps(idx, delta) {
    const sets = plan.value.items[idx].sets
    const next = Math.max(1, (sets[0]?.reps || 10) + delta)
    sets.forEach((s) => { s.reps = next })
}

function calcMinutes() {
    let mins = 0
    plan.value.items.forEach((it) => {
        if (getMeta(it.exerciseId)?.metricType === 'time') {
            mins += (it.sets || []).reduce((acc, s) => acc + (Number(s.reps) || 10), 0)
        } else {
            mins += (it.sets?.length || 3) * 3
        }
    })
    return Math.max(15, Math.round(mins))
}

function saveAsTemplate() {
    if (!plan.value.name.trim()) {
        uni.showToast({ title: '请输入计划名称', icon: 'none' })
        return
    }
    if (plan.value.items.length === 0) {
        uni.showToast({ title: '请至少添加 1 个动作', icon: 'none' })
        return
    }
    plan.value.estMinutes = calcMinutes()
    const saved = saveTemplate({ ...plan.value, id: mode.value === 'new' ? plan.value.id : `tpl_${Date.now()}` })
    setTodayPlan(saved)
    uni.showToast({ title: '已存为训练模板', icon: 'none' })
    setTimeout(() => uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/home/index' }) }), 400)
}

function saveAsToday() {
    if (plan.value.items.length === 0) {
        uni.showToast({ title: '请至少添加 1 个动作', icon: 'none' })
        return
    }
    plan.value.estMinutes = calcMinutes()
    setTodayPlan(plan.value)
    uni.showToast({ title: '今日训练已更新', icon: 'none' })
    setTimeout(() => uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/home/index' }) }), 400)
}
</script>

<style lang="scss" scoped>
.plan-page {
    height: 100vh;
    background-color: $mf-bg;
    display: flex;
    flex-direction: column;
}
.scroll-area {
    flex: 1;
    padding: 24rpx 28rpx;
}
.card {
    background: $mf-grad-card-luxe;
    border: 2rpx solid $mf-border-subtle;
    border-radius: $mf-radius-lg;
    padding: 24rpx;
    margin-bottom: 22rpx;
}
.label {
    display: block;
    font-size: 23rpx;
    color: $mf-text-muted;
    margin-bottom: 10rpx;
}
.mt { margin-top: 18rpx; }
.input {
    height: 78rpx;
    background-color: $mf-surface-elevated;
    border: 2rpx solid $mf-border-subtle;
    border-radius: 16rpx;
    padding: 0 22rpx;
    font-size: 27rpx;
    color: $mf-text;
}
.part-row {
    display: flex;
    flex-wrap: wrap;
    gap: 12rpx;
}
.part-chip {
    padding: 12rpx 26rpx;
    border-radius: $mf-radius-pill;
    background-color: $mf-surface-elevated;
    border: 2rpx solid $mf-border-subtle;
    color: $mf-text-secondary;
    font-size: 24rpx;
    font-weight: 700;
}
.part-chip.active {
    background: $mf-grad-gold-shine;
    border-color: $mf-gold-bright;
    color: $mf-text-on-gold;
}

.sec-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 16rpx;
}
.sec-title {
    font-size: 29rpx;
    font-weight: 800;
    color: $mf-text;
}
.sec-add {
    font-size: 24rpx;
    font-weight: 700;
    color: $mf-gold-bright;
}

.empty-card {
    background: $mf-grad-card-luxe;
    border: 2rpx dashed $mf-border;
    border-radius: $mf-radius-lg;
    padding: 46rpx 24rpx;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 20rpx;
}
.empty-txt {
    font-size: 25rpx;
    color: $mf-text-muted;
}
.btn-outline {
    background-color: $mf-gold-soft;
    border: 2rpx solid $mf-border;
    color: $mf-gold-bright;
    border-radius: $mf-radius-pill;
    font-size: 26rpx;
    font-weight: 700;
    padding: 0 36rpx;
    height: 76rpx;
    line-height: 76rpx;
}
.btn-outline::after { border: none; }

.item-card {
    background: $mf-grad-card-luxe;
    border: 2rpx solid $mf-border-subtle;
    border-radius: $mf-radius-md;
    padding: 20rpx;
    margin-bottom: 18rpx;
}
.item-top {
    display: flex;
    align-items: center;
    gap: 16rpx;
    margin-bottom: 16rpx;
}
.item-thumb-box {
    width: 82rpx;
    height: 82rpx;
    background-color: #FFFFFF;
    border: 2rpx solid $mf-border;
    border-radius: 16rpx;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
}
.item-thumb {
    width: 72rpx;
    height: 72rpx;
}
.item-info {
    flex: 1;
    min-width: 0;
}
.item-name {
    display: block;
    font-size: 27rpx;
    font-weight: 700;
    color: $mf-text;
}
.item-meta {
    display: block;
    font-size: 21rpx;
    color: $mf-text-muted;
    margin-top: 4rpx;
}
.item-ops {
    display: flex;
    gap: 10rpx;
}
.op-btn {
    width: 52rpx;
    height: 52rpx;
    line-height: 52rpx;
    text-align: center;
    border-radius: 14rpx;
    background-color: $mf-surface-elevated;
    color: $mf-text-secondary;
    font-size: 24rpx;
    font-weight: 700;
}
.op-btn.danger {
    color: $mf-danger-text;
    background-color: $mf-danger-bg;
}

.param-row {
    display: flex;
    gap: 12rpx;
}
.param-box {
    flex: 1;
    background-color: $mf-bg;
    border: 2rpx solid $mf-border-subtle;
    border-radius: 16rpx;
    padding: 12rpx;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8rpx;
}
.param-lbl {
    font-size: 20rpx;
    color: $mf-text-muted;
}
.stepper {
    display: flex;
    align-items: center;
    gap: 12rpx;
}
.st-btn {
    width: 44rpx;
    height: 44rpx;
    line-height: 44rpx;
    text-align: center;
    border-radius: 12rpx;
    background-color: $mf-surface-elevated;
    color: $mf-gold-bright;
    font-size: 28rpx;
    font-weight: 800;
}
.st-val {
    font-size: 26rpx;
    font-weight: 800;
    color: $mf-text;
    min-width: 44rpx;
    text-align: center;
    font-variant-numeric: tabular-nums;
}

.footer {
    display: flex;
    gap: 18rpx;
    padding: 18rpx 28rpx 32rpx;
    background-color: $mf-surface;
    border-top: 2rpx solid $mf-border-subtle;
}
.btn-secondary {
    flex: 1;
    height: 86rpx;
    line-height: 86rpx;
    border-radius: $mf-radius-pill;
    background-color: $mf-surface-elevated;
    border: 2rpx solid $mf-border;
    color: $mf-gold-bright;
    font-size: 27rpx;
    font-weight: 700;
}
.btn-secondary::after { border: none; }
.btn-primary {
    flex: 1.4;
    height: 86rpx;
    line-height: 86rpx;
    border-radius: $mf-radius-pill;
    background: $mf-grad-gold-shine;
    color: $mf-text-on-gold;
    font-size: 28rpx;
    font-weight: 800;
    box-shadow: $mf-glow-gold;
}
.btn-primary::after { border: none; }
</style>
