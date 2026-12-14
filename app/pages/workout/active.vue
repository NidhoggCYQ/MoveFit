<template>
    <view class="workout-page">
        <!-- 顶部训练仪表吸顶栏 -->
        <view class="top-bar">
            <view class="top-row">
                <view class="icon-btn" @click="minimizeWorkout">
                    <text class="icon-btn-txt">⌄</text>
                </view>
                <view class="clock-box">
                    <view class="clock-tag-row">
                        <view class="live-dot"></view>
                        <text class="clock-tag">LIVE 训练中</text>
                    </view>
                    <text class="clock-val">{{ elapsedText }}</text>
                </view>
                <view class="finish-btn" @click="openSummaryModal">
                    <text class="finish-btn-txt">✓ 完成</text>
                </view>
            </view>

            <view class="progress-meta">
                <text class="plan-name">{{ session?.title || '今日训练' }}</text>
                <text class="progress-txt">{{ completedCount }} / {{ totalSetsCount }} 组</text>
            </view>
            <view class="progress-track">
                <view class="progress-fill" :style="{ width: progressPct + '%' }"></view>
            </view>
        </view>

        <!-- 前台休息结束流光金闹钟式弹窗横幅 -->
        <view v-if="restDoneAlert.visible" class="alarm-banner" @click="dismissRestDoneAlert">
            <view class="alarm-left">
                <text class="alarm-badge">⏰ 时间到</text>
                <view class="alarm-copy">
                    <text class="alarm-title">组间休息结束，该继续开练了！</text>
                    <text class="alarm-sub">{{ restDoneAlert.exName ? `下一组：${restDoneAlert.exName}` : '保持节奏，进入下一组训练' }}</text>
                </view>
            </view>
            <text class="alarm-close">知道了</text>
        </view>

        <!-- 主体动作逐组打卡列表 -->
        <scroll-view scroll-y class="body-scroll">
            <view v-if="session" class="list-wrap">
                <view
                    v-for="(ex, exIdx) in session.exercises"
                    :key="ex.exerciseId + '_' + exIdx"
                    class="ex-card"
                    :class="{ 'is-cardio': ex.metricType === 'time' }"
                >
                    <!-- 动作标题行 -->
                    <view class="ex-head">
                        <view class="ex-left" @click="openPreviewSheet(ex)">
                            <view class="ex-thumb-box">
                                <image v-if="ex.thumb" :src="ex.thumb" class="ex-thumb" mode="aspectFit" />
                                <text class="ex-3d-tag">3D</text>
                            </view>
                            <view class="ex-title-col">
                                <view class="ex-name-row">
                                    <text class="ex-name">{{ ex.name }}</text>
                                    <text v-if="ex.metricType === 'time'" class="ex-cardio-pill">有氧</text>
                                </view>
                                <text class="ex-sub">
                                    {{ ex.equipment }} · {{ (ex.primaryMuscles || []).slice(0, 2).join('/') || ex.bodyPart }} · 组休 {{ ex.restSec || 90 }}s
                                </text>
                            </view>
                        </view>
                        <text class="ex-del" @click="removeExercise(exIdx)">移除</text>
                    </view>

                    <!-- 动态表头：力量 / 徒手 / 有氧时长 -->
                    <view v-if="ex.metricType === 'time'" class="set-header">
                        <text class="col-set">段</text>
                        <text class="col-prev">上次</text>
                        <text class="col-input">坡度/档位</text>
                        <text class="col-input">时长(分)</text>
                        <text class="col-done">完成</text>
                    </view>
                    <view v-else-if="ex.metricType === 'reps'" class="set-header">
                        <text class="col-set">组</text>
                        <text class="col-prev">上次</text>
                        <text class="col-input">目标次数</text>
                        <text class="col-done">完成</text>
                    </view>
                    <view v-else class="set-header">
                        <text class="col-set">组</text>
                        <text class="col-prev">上次</text>
                        <text class="col-input">重量({{ unit }})</text>
                        <text class="col-input">次数</text>
                        <text class="col-done">完成</text>
                    </view>

                    <!-- 逐组输入与勾选 -->
                    <view
                        v-for="(st, sIdx) in ex.sets"
                        :key="sIdx"
                        class="set-row"
                        :class="{ done: st.completed }"
                    >
                        <text class="col-set set-idx">{{ sIdx + 1 }}</text>
                        <text class="col-prev set-prev">{{ st.prevText || '—' }}</text>

                        <!-- 有氧时长型：坡度/档位 + 分钟 -->
                        <template v-if="ex.metricType === 'time'">
                            <view class="col-input">
                                <input
                                    type="digit"
                                    class="num-input"
                                    :value="String(st.weight ?? 0)"
                                    @blur="(e) => onRawWeightChange(exIdx, sIdx, e.detail.value)"
                                />
                            </view>
                            <view class="col-input">
                                <input
                                    type="number"
                                    class="num-input"
                                    :value="String(st.reps ?? 20)"
                                    @blur="(e) => onRepsChange(exIdx, sIdx, e.detail.value)"
                                />
                            </view>
                        </template>

                        <!-- 徒手型：仅次数 -->
                        <template v-else-if="ex.metricType === 'reps'">
                            <view class="col-input">
                                <input
                                    type="number"
                                    class="num-input"
                                    :value="String(st.reps)"
                                    @blur="(e) => onRepsChange(exIdx, sIdx, e.detail.value)"
                                />
                            </view>
                        </template>

                        <!-- 力量型：重量 + 次数 -->
                        <template v-else>
                            <view class="col-input">
                                <input
                                    type="digit"
                                    class="num-input"
                                    :value="String(displayW(st.weight))"
                                    @blur="(e) => onWeightChange(exIdx, sIdx, e.detail.value)"
                                />
                            </view>
                            <view class="col-input">
                                <input
                                    type="number"
                                    class="num-input"
                                    :value="String(st.reps)"
                                    @blur="(e) => onRepsChange(exIdx, sIdx, e.detail.value)"
                                />
                            </view>
                        </template>

                        <view class="col-done">
                            <view
                                class="check-box"
                                :class="{ checked: st.completed }"
                                @click="toggleSetComplete(exIdx, sIdx)"
                            >
                                <text class="check-txt">{{ st.completed ? '✓' : '' }}</text>
                            </view>
                        </view>
                    </view>

                    <!-- 动作卡片底栏 -->
                    <view class="ex-foot">
                        <text class="foot-btn" @click="addSet(exIdx)">{{ ex.metricType === 'time' ? '+ 加一段' : '+ 加一组' }}</text>
                        <text class="foot-btn muted" @click="removeLastSet(exIdx)">- 减一组</text>
                        <text class="foot-btn gold" @click="cycleRestSec(exIdx)">组休 {{ ex.restSec || 90 }}s ↻</text>
                    </view>
                </view>

                <!-- 训练中临时加动作 / 放弃训练 -->
                <view class="bottom-actions">
                    <button class="btn-add-ex" @click="addExerciseMidway">+ 临时增加动作（1002 全量库）</button>
                    <text class="btn-discard" @click="confirmDiscard">放弃本次训练</text>
                </view>
            </view>

            <view style="height: 290rpx;"></view>
        </scroll-view>

        <!-- 底部炫酷金属仪表盘休息倒计时 HUD -->
        <view v-if="restActive" class="rest-hud">
            <view class="rest-bar-track">
                <view class="rest-bar-fill" :style="{ width: restProgressPct + '%' }"></view>
            </view>
            <view class="rest-top-status">
                <text class="rest-label">组间休息倒计时</text>
                <view
                    class="bg-status-pill"
                    :class="{ granted: bgReminderReady }"
                    @click="ensureReminderAuth"
                >
                    <text class="bg-status-txt">{{ bgReminderReady ? '📳 锁屏/后台纯震弹窗已就绪' : '⚠ 点此开启后台纯震弹窗' }}</text>
                </view>
            </view>
            <view class="rest-row">
                <view class="rest-left">
                    <text class="rest-time">{{ formatDuration(restRemaining) }}</text>
                    <text v-if="restExerciseName" class="rest-ex-hint">{{ restExerciseName }}</text>
                </view>
                <view class="rest-btns">
                    <text class="rest-chip" @click="adjustRest(-15)">-15s</text>
                    <text class="rest-chip" @click="adjustRest(30)">+30s</text>
                    <text class="rest-skip" @click="skipRest">跳过</text>
                </view>
            </view>
            <view v-if="showWebAlarmTip" class="ios-shortcut-row" @click="launchIosClockAlarm">
                <text class="ios-shortcut-txt">⏱ 无网兜底：同步启动 iPhone 灵动岛系统闹钟 ›</text>
            </view>
        </view>

        <!-- 半屏 3D 动图与发力肌群浮层 -->
        <view v-if="previewEx" class="mask" @click="previewEx = null">
            <view class="sheet" @click.stop>
                <view class="sheet-bar"></view>
                <view class="sheet-head">
                    <text class="sheet-title">{{ previewEx.name }}</text>
                    <text class="sheet-close" @click="previewEx = null">✕</text>
                </view>
                <view class="sheet-media-row">
                    <view class="sheet-anim-box">
                        <image v-if="previewEx.anim" :src="previewEx.anim" class="sheet-anim" mode="aspectFit" />
                    </view>
                    <view class="sheet-muscle-box">
                        <image :src="previewMuscleSvg" class="sheet-muscle" mode="aspectFit" />
                        <view class="sheet-view-switch">
                            <text class="sv-btn" :class="{ active: previewView === 'FRONT' }" @click="previewView = 'FRONT'">正</text>
                            <text class="sv-btn" :class="{ active: previewView === 'BACK' }" @click="previewView = 'BACK'">背</text>
                        </view>
                    </view>
                </view>
                <view class="sheet-tips">
                    <text class="sheet-tips-title">核心发力要领</text>
                    <text v-for="(t, i) in (previewEx.tips || []).slice(0, 3)" :key="i" class="sheet-tip-line">• {{ t }}</text>
                </view>
                <button class="btn-sheet-detail" @click="goExerciseDetail(previewEx.exerciseId)">查看完整动作详情与个人最佳 ›</button>
            </view>
        </view>

        <!-- 训练结算黑金战报弹窗 -->
        <view v-if="summaryData" class="mask" @click.stop>
            <view class="summary-modal">
                <text class="sum-badge">🏆 WORKOUT COMPLETE</text>
                <text class="sum-title">{{ summaryData.title }}</text>

                <view class="sum-grid">
                    <view class="sum-cell">
                        <text class="sum-val">{{ formatDuration(summaryData.durationSec) }}</text>
                        <text class="sum-lbl">训练时长</text>
                    </view>
                    <view class="sum-cell">
                        <text class="sum-val">{{ summaryData.completedSets }}</text>
                        <text class="sum-lbl">完成组数</text>
                    </view>
                    <view v-if="summaryData.totalVolume > 0" class="sum-cell">
                        <text class="sum-val">{{ displayW(summaryData.totalVolume) }} {{ unit }}</text>
                        <text class="sum-lbl">力量总容量</text>
                    </view>
                    <view v-else class="sum-cell">
                        <text class="sum-val">{{ summaryData.totalCardioMin || 0 }} 分钟</text>
                        <text class="sum-lbl">有氧总时长</text>
                    </view>
                </view>

                <view v-if="summaryData.totalVolume > 0 && summaryData.totalCardioMin > 0" class="cardio-extra">
                    <text class="cardio-extra-txt">🔥 另含高效有氧 {{ summaryData.totalCardioMin }} 分钟</text>
                </view>

                <view v-if="summaryData.prs && summaryData.prs.length > 0" class="pr-box">
                    <text class="pr-head">🔥 刷新个人 1RM 新纪录（PR）</text>
                    <text v-for="(p, i) in summaryData.prs" :key="i" class="pr-item">
                        • {{ p.name }}：估算 1RM {{ displayW(p.est1RM) }} {{ unit }}
                    </text>
                </view>

                <view class="sum-muscle-row">
                    <image :src="summarySvgFront" class="sum-svg" mode="aspectFit" />
                    <image :src="summarySvgBack" class="sum-svg" mode="aspectFit" />
                </view>

                <button class="btn-sum-ok" @click="confirmSummaryAndExit">保存战报并返回首页</button>
            </view>
        </view>
    </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { storageRepo } from '../../repositories/storageRepo.js'
import { getExerciseById } from '../../services/exerciseService.js'
import {
    getActiveWorkout,
    startWorkoutFromPlan,
    saveActiveWorkout,
    discardActiveWorkout,
    finishActiveWorkout,
    checkAndAutoFinishWorkout,
    consumeAutoFinishNotice,
    formatDuration,
    displayWeight,
    toKg,
} from '../../services/workoutService.js'
import { buildExerciseIntensity, buildMuscleSvgDataUri } from '../../utils/muscleSvg.js'
import {
    triggerSetDoneFeedback,
    triggerRestEndFeedback,
    requestBackgroundReminderPermission,
    scheduleBackgroundRestReminder,
    cancelBackgroundRestReminder,
    openIosShortcutTimer,
    isWebPwaEnv,
} from '../../utils/feedback.js'

const session = ref(null)
const settings = ref(storageRepo.getSettings())
const nowTs = ref(Date.now())
let ticker = null

// 组间休息状态（绝对时间戳，息屏/切后台回来依然 100% 精准）
const restActive = ref(false)
const restEndTs = ref(0)
const restTotalSec = ref(90)
const restRemaining = ref(0)
const restExerciseName = ref('')
const bgReminderReady = ref(false)
const showWebAlarmTip = ref(isWebPwaEnv())
const restDoneAlert = ref({ visible: false, exName: '' })

// 半屏 3D 动图预览
const previewEx = ref(null)
const previewView = ref('FRONT')

// 结算弹窗
const summaryData = ref(null)

const unit = computed(() => settings.value.unit || 'kg')
function displayW(kg) { return displayWeight(kg, unit.value) }

const elapsedText = computed(() => {
    if (!session.value) return '00:00'
    const sec = Math.max(0, Math.floor((nowTs.value - (session.value.startTs || nowTs.value)) / 1000))
    return formatDuration(sec)
})

const totalSetsCount = computed(() => {
    if (!session.value) return 0
    return session.value.exercises.reduce((acc, ex) => acc + ex.sets.length, 0)
})
const completedCount = computed(() => {
    if (!session.value) return 0
    return session.value.exercises.reduce((acc, ex) => acc + ex.sets.filter((s) => s.completed).length, 0)
})
const progressPct = computed(() => {
    if (totalSetsCount.value <= 0) return 0
    return Math.round((completedCount.value / totalSetsCount.value) * 100)
})

const restProgressPct = computed(() => {
    if (!restActive.value || restTotalSec.value <= 0) return 0
    return Math.max(0, Math.min(100, Math.round((restRemaining.value / restTotalSec.value) * 100)))
})

const previewMuscleSvg = computed(() => {
    if (!previewEx.value) return ''
    const bm = previewEx.value.bodyMuscleIds || {}
    return buildMuscleSvgDataUri(previewView.value, buildExerciseIntensity(bm.primary, bm.secondary), true)
})

const summarySvgFront = computed(() => {
    if (!summaryData.value) return ''
    return buildMuscleSvgDataUri('FRONT', summaryData.value.muscleIntensity || {}, true)
})
const summarySvgBack = computed(() => {
    if (!summaryData.value) return ''
    return buildMuscleSvgDataUri('BACK', summaryData.value.muscleIntensity || {}, true)
})

let autoCheckTick = 0
function ensureTicker() {
    if (ticker) return
    ticker = setInterval(() => {
        nowTs.value = Date.now()
        if (restActive.value) {
            const left = Math.ceil((restEndTs.value - nowTs.value) / 1000)
            if (left <= 0) {
                restActive.value = false
                restRemaining.value = 0
                // 前台已准点归零，撤回同次系统后台代理提醒避免重复弹窗，同时触发纯震动与前台金光弹窗
                cancelBackgroundRestReminder()
                triggerRestEndFeedback(settings.value.vibrateOnRestEnd !== false)
                restDoneAlert.value = { visible: true, exName: restExerciseName.value }
            } else {
                restRemaining.value = left
            }
        }
        // 每 15 秒检测一次防忘点完成超时自动结束
        autoCheckTick++
        if (autoCheckTick >= 50 && session.value && !summaryData.value) {
            autoCheckTick = 0
            const autoRes = checkAndAutoFinishWorkout()
            if (autoRes.triggered) {
                restActive.value = false
                cancelBackgroundRestReminder()
                if (autoRes.discarded) {
                    const notice = consumeAutoFinishNotice()
                    uni.showModal({
                        title: '超时未打组，已自动结束',
                        content: notice?.message || '本次训练长时间无操作且未完成组数，已自动关闭。',
                        showCancel: false,
                        success: () => uni.switchTab({ url: '/pages/home/index' }),
                    })
                } else if (autoRes.session) {
                    consumeAutoFinishNotice()
                    summaryData.value = autoRes.session
                    uni.showToast({ title: '超时无操作，已自动校准结算', icon: 'none', duration: 2600 })
                }
            }
        }
    }, 300)
}

function dismissRestDoneAlert() {
    restDoneAlert.value = { visible: false, exName: '' }
}

async function ensureReminderAuth() {
    const res = await requestBackgroundReminderPermission()
    bgReminderReady.value = Boolean(res?.enabled)
    uni.showToast({
        title: res?.enabled ? '后台/锁屏闹钟弹窗已开启' : (res?.message || '请在系统设置允许 MoveFit 通知'),
        icon: 'none',
        duration: 2200,
    })
}

let reminderWarnedOnce = false
async function startRest(sec, exName = '') {
    const s = Math.max(15, Number(sec) || 90)
    restDoneAlert.value = { visible: false, exName: '' }
    restTotalSec.value = s
    restEndTs.value = Date.now() + s * 1000
    restRemaining.value = s
    restExerciseName.value = exName
    restActive.value = true
    persist()
    let res = await scheduleBackgroundRestReminder(s, exName)
    if (!res?.ok) {
        // 首次预约若因未授权失败，主动发起一次系统通知/推送授权后再重约，防止静默失效！
        const perm = await requestBackgroundReminderPermission()
        if (perm?.enabled) {
            res = await scheduleBackgroundRestReminder(s, exName)
        } else if (!reminderWarnedOnce) {
            reminderWarnedOnce = true
            uni.showToast({
                title: perm?.message || '请开启通知与横幅权限，锁屏/刷抖音才能震动弹窗',
                icon: 'none',
                duration: 3000,
            })
        }
    }
    bgReminderReady.value = Boolean(res?.ok)
}

async function adjustRest(delta) {
    if (!restActive.value) return
    const nextLeft = Math.max(5, restRemaining.value + delta)
    restEndTs.value = Date.now() + nextLeft * 1000
    restRemaining.value = nextLeft
    if (nextLeft > restTotalSec.value) restTotalSec.value = nextLeft
    persist()
    const res = await scheduleBackgroundRestReminder(nextLeft, restExerciseName.value)
    bgReminderReady.value = Boolean(res?.ok)
}

function skipRest() {
    restActive.value = false
    restRemaining.value = 0
    cancelBackgroundRestReminder()
}

function launchIosClockAlarm() {
    const sec = Math.max(5, restRemaining.value || 90)
    uni.showModal({
        title: '联动 iPhone 系统时钟（灵动岛）',
        content: `将尝试调用 iPhone 快捷指令「MoveFit休息计时」倒计时 ${sec} 秒。\n\n首次使用只需在 iPhone「快捷指令」App 新建一条同名快捷指令，添加 1 步操作：「启动计时器 → 快捷指令输入（秒）」即可永久离线真闹钟！`,
        confirmText: '立即拉起',
        cancelText: '暂不',
        success: (res) => {
            if (res.confirm) openIosShortcutTimer(sec)
        },
    })
}

function persist(markSetCompleted = false) {
    if (session.value) saveActiveWorkout(session.value, { markActive: true, markSetCompleted })
}

onLoad(() => {
    const autoRes = checkAndAutoFinishWorkout()
    if (autoRes.triggered) {
        if (autoRes.session) {
            consumeAutoFinishNotice()
            summaryData.value = autoRes.session
            session.value = autoRes.session
            return
        }
    }
    let act = getActiveWorkout()
    if (!act) act = startWorkoutFromPlan()
    session.value = act
    ensureTicker()
})

onShow(() => {
    settings.value = storageRepo.getSettings()
    nowTs.value = Date.now()
    if (!summaryData.value) {
        const autoRes = checkAndAutoFinishWorkout()
        if (autoRes.triggered) {
            restActive.value = false
            cancelBackgroundRestReminder()
            if (autoRes.session) {
                consumeAutoFinishNotice()
                summaryData.value = autoRes.session
                return
            } else if (autoRes.discarded) {
                const notice = consumeAutoFinishNotice()
                uni.showModal({
                    title: '超时未打组，已自动结束',
                    content: notice?.message || '本次训练已超时自动结束。',
                    showCancel: false,
                    success: () => uni.switchTab({ url: '/pages/home/index' }),
                })
                return
            }
        }
    }
    // 若手机在后台时休息倒计时已经结束，回来后自动清理残留状态并取消旧提醒
    if (restActive.value && restEndTs.value <= nowTs.value) {
        restActive.value = false
        restRemaining.value = 0
        cancelBackgroundRestReminder()
    }
    const pendingExId = uni.getStorageSync('movefit_pending_workout_ex')
    if (pendingExId && session.value) {
        uni.removeStorageSync('movefit_pending_workout_ex')
        const ex = getExerciseById(pendingExId)
        if (ex) {
            const mType = ex.metricType || 'weight_reps'
            const sets = mType === 'time'
                ? [{ weight: ex.bodyPart === '有氧' ? 8 : 0, reps: ex.bodyPart === '有氧' ? 20 : 1, prevText: '—', completed: false }]
                : [
                    { weight: mType === 'reps' ? 0 : 20, reps: 10, prevText: '—', completed: false },
                    { weight: mType === 'reps' ? 0 : 20, reps: 10, prevText: '—', completed: false },
                    { weight: mType === 'reps' ? 0 : 20, reps: 10, prevText: '—', completed: false },
                ]
            session.value.exercises.push({
                exerciseId: ex.id,
                name: ex.name,
                bodyPart: ex.bodyPart,
                equipment: ex.equipment,
                metricType: mType,
                thumb: ex.media?.thumb || '',
                anim: ex.media?.anim || '',
                primaryMuscles: ex.primaryMuscles || [],
                secondaryMuscles: ex.secondaryMuscles || [],
                bodyMuscleIds: ex.bodyMuscleIds || { primary: [], secondary: [] },
                tips: ex.tips || [],
                restSec: settings.value.defaultRestSec || 90,
                sets,
            })
            persist()
            uni.showToast({ title: `已加入：${ex.name}`, icon: 'none' })
        }
    }
})

onUnload(() => {
    if (ticker) {
        clearInterval(ticker)
        ticker = null
    }
})

function onWeightChange(exIdx, sIdx, val) {
    const num = Math.max(0, Number(val) || 0)
    session.value.exercises[exIdx].sets[sIdx].weight = toKg(num, unit.value)
    persist()
}

function onRawWeightChange(exIdx, sIdx, val) {
    const num = Math.max(0, Number(val) || 0)
    session.value.exercises[exIdx].sets[sIdx].weight = Math.round(num * 10) / 10
    persist()
}

function onRepsChange(exIdx, sIdx, val) {
    const num = Math.max(0, Math.floor(Number(val) || 0))
    session.value.exercises[exIdx].sets[sIdx].reps = num
    persist()
}

function toggleSetComplete(exIdx, sIdx) {
    const ex = session.value.exercises[exIdx]
    const st = ex.sets[sIdx]
    st.completed = !st.completed
    persist(st.completed)
    if (st.completed) {
        triggerSetDoneFeedback(settings.value.vibrateOnRestEnd !== false)
        // 有氧动作仅有一段时不强弹长休息，力量/多段动作自动启动组间倒计时与后台纯震代理
        if (ex.metricType !== 'time' || ex.sets.length > 1) {
            startRest(ex.restSec || settings.value.defaultRestSec || 90, ex.name)
        }
    }
}

function addSet(exIdx) {
    const sets = session.value.exercises[exIdx].sets
    const last = sets[sets.length - 1] || { weight: 20, reps: 10, prevText: '—' }
    sets.push({ weight: last.weight, reps: last.reps, prevText: last.prevText || '—', completed: false })
    persist()
}

function removeLastSet(exIdx) {
    const sets = session.value.exercises[exIdx].sets
    if (sets.length <= 1) {
        uni.showToast({ title: '至少保留 1 组', icon: 'none' })
        return
    }
    sets.pop()
    persist()
}

function cycleRestSec(exIdx) {
    const opts = [45, 60, 90, 120, 180]
    const cur = session.value.exercises[exIdx].restSec || 90
    const next = opts[(opts.indexOf(cur) + 1) % opts.length]
    session.value.exercises[exIdx].restSec = next
    persist()
    uni.showToast({ title: `该动作组间休息：${next} 秒`, icon: 'none' })
}

function removeExercise(exIdx) {
    uni.showModal({
        title: '移除动作',
        content: `确定从本次训练中移除「${session.value.exercises[exIdx].name}」吗？`,
        success: (res) => {
            if (res.confirm) {
                session.value.exercises.splice(exIdx, 1)
                persist()
            }
        },
    })
}

function addExerciseMidway() {
    uni.navigateTo({ url: '/pages/exercise/picker?target=workout' })
}

function openPreviewSheet(ex) {
    previewEx.value = ex
    previewView.value = ex.bodyPart === '背' || ex.bodyPart === '臀部' ? 'BACK' : 'FRONT'
}

function goExerciseDetail(id) {
    previewEx.value = null
    uni.navigateTo({ url: `/pages/exercise/detail?id=${encodeURIComponent(id)}` })
}

function minimizeWorkout() {
    persist()
    uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/home/index' }) })
}

function confirmDiscard() {
    uni.showModal({
        title: '放弃本次训练',
        content: '放弃后当前打卡记录不会保存到历史，确定吗？',
        confirmColor: '#EF4444',
        success: (res) => {
            if (res.confirm) {
                cancelBackgroundRestReminder()
                discardActiveWorkout()
                uni.switchTab({ url: '/pages/home/index' })
            }
        },
    })
}

function openSummaryModal() {
    if (completedCount.value === 0) {
        uni.showModal({
            title: '尚未完成任何一组',
            content: '你还没有勾选完成任何组数，确认要直接结束并放弃本次训练吗？',
            confirmText: '放弃训练',
            confirmColor: '#EF4444',
            success: (res) => {
                if (res.confirm) {
                    cancelBackgroundRestReminder()
                    discardActiveWorkout()
                    uni.switchTab({ url: '/pages/home/index' })
                }
            },
        })
        return
    }
    cancelBackgroundRestReminder()
    restActive.value = false
    summaryData.value = finishActiveWorkout(session.value)
}

function confirmSummaryAndExit() {
    summaryData.value = null
    uni.switchTab({ url: '/pages/home/index' })
}
</script>

<style lang="scss" scoped>
.workout-page {
    height: 100vh;
    background-color: $mf-bg;
    display: flex;
    flex-direction: column;
}

.top-bar {
    background: $mf-grad-card-luxe;
    border-bottom: 2rpx solid $mf-border;
    padding: 18rpx 28rpx 20rpx;
}
.top-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 16rpx;
}
.icon-btn {
    width: 68rpx;
    height: 68rpx;
    border-radius: $mf-radius-pill;
    background-color: $mf-surface-elevated;
    border: 2rpx solid $mf-border-subtle;
    display: flex;
    align-items: center;
    justify-content: center;
}
.icon-btn-txt {
    font-size: 38rpx;
    color: $mf-text;
    line-height: 1;
}
.clock-box {
    display: flex;
    flex-direction: column;
    align-items: center;
}
.clock-tag-row {
    display: flex;
    align-items: center;
    gap: 8rpx;
}
.live-dot {
    width: 12rpx;
    height: 12rpx;
    border-radius: 50%;
    background-color: $mf-success;
    box-shadow: 0 0 10rpx rgba(34, 197, 94, 0.8);
}
.clock-tag {
    font-size: 19rpx;
    font-weight: 700;
    color: $mf-success-text;
    letter-spacing: 1rpx;
}
.clock-val {
    font-size: 46rpx;
    font-weight: 800;
    color: $mf-gold-bright;
    font-variant-numeric: tabular-nums;
}
.finish-btn {
    background-color: $mf-success;
    border-radius: $mf-radius-pill;
    padding: 14rpx 30rpx;
    box-shadow: 0 6rpx 18rpx rgba(34, 197, 94, 0.35);
}
.finish-btn-txt {
    font-size: 26rpx;
    font-weight: 800;
    color: #082012;
}

.progress-meta {
    display: flex;
    justify-content: space-between;
    margin-bottom: 10rpx;
}
.plan-name {
    font-size: 24rpx;
    color: $mf-text-secondary;
    font-weight: 700;
}
.progress-txt {
    font-size: 24rpx;
    color: $mf-gold-bright;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
}
.progress-track {
    height: 8rpx;
    background-color: $mf-surface-elevated;
    border-radius: $mf-radius-pill;
    overflow: hidden;
}
.progress-fill {
    height: 100%;
    background: $mf-grad-gold-shine;
}

.alarm-banner {
    margin: 16rpx 24rpx 0;
    padding: 20rpx 22rpx;
    border-radius: $mf-radius-md;
    background: $mf-grad-gold-shine;
    box-shadow: $mf-glow-gold;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14rpx;
}
.alarm-left {
    display: flex;
    align-items: center;
    gap: 14rpx;
    flex: 1;
    min-width: 0;
}
.alarm-badge {
    font-size: 21rpx;
    font-weight: 800;
    color: $mf-gold-bright;
    background-color: $mf-text-on-gold;
    padding: 8rpx 14rpx;
    border-radius: $mf-radius-pill;
    flex-shrink: 0;
}
.alarm-copy {
    display: flex;
    flex-direction: column;
    min-width: 0;
}
.alarm-title {
    font-size: 26rpx;
    font-weight: 800;
    color: $mf-text-on-gold;
}
.alarm-sub {
    font-size: 21rpx;
    color: #292211;
    margin-top: 2rpx;
}
.alarm-close {
    font-size: 22rpx;
    font-weight: 800;
    color: $mf-text-on-gold;
    border: 2rpx solid rgba(11, 13, 18, 0.35);
    padding: 8rpx 18rpx;
    border-radius: $mf-radius-pill;
    flex-shrink: 0;
}

.body-scroll {
    flex: 1;
    padding: 20rpx 24rpx;
}
.ex-card {
    background: $mf-grad-card-luxe;
    border: 2rpx solid $mf-border-subtle;
    border-radius: $mf-radius-lg;
    padding: 22rpx 18rpx;
    margin-bottom: 22rpx;
    box-shadow: $mf-glow-card;
}
.ex-card.is-cardio {
    border-color: rgba(255, 107, 53, 0.42);
}
.ex-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 18rpx;
}
.ex-left {
    display: flex;
    align-items: center;
    gap: 16rpx;
    flex: 1;
    min-width: 0;
}
.ex-thumb-box {
    position: relative;
    width: 90rpx;
    height: 90rpx;
    background-color: #FFFFFF;
    border: 2rpx solid $mf-border;
    border-radius: 18rpx;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}
.ex-thumb {
    width: 80rpx;
    height: 80rpx;
}
.ex-3d-tag {
    position: absolute;
    right: 4rpx;
    bottom: 4rpx;
    font-size: 16rpx;
    font-weight: 800;
    background-color: $mf-text-on-gold;
    color: $mf-gold-bright;
    padding: 2rpx 7rpx;
    border-radius: 6rpx;
}
.ex-title-col {
    flex: 1;
    min-width: 0;
}
.ex-name-row {
    display: flex;
    align-items: center;
    gap: 10rpx;
}
.ex-name {
    font-size: 29rpx;
    font-weight: 800;
    color: $mf-text;
}
.ex-cardio-pill {
    font-size: 18rpx;
    font-weight: 800;
    color: #FFFFFF;
    background: $mf-grad-cardio;
    padding: 2rpx 12rpx;
    border-radius: $mf-radius-pill;
    flex-shrink: 0;
}
.ex-sub {
    display: block;
    font-size: 21rpx;
    color: $mf-text-muted;
    margin-top: 6rpx;
}
.ex-del {
    font-size: 22rpx;
    color: $mf-text-subtle;
    padding: 8rpx 12rpx;
    flex-shrink: 0;
}

.set-header {
    display: flex;
    align-items: center;
    padding: 8rpx 6rpx 12rpx;
    border-bottom: 1px solid $mf-border-subtle;
    font-size: 21rpx;
    color: $mf-text-muted;
}
.set-row {
    display: flex;
    align-items: center;
    padding: 12rpx 6rpx;
    border-radius: 16rpx;
    margin-top: 8rpx;
}
.set-row.done {
    background-color: $mf-success-bg;
}
.col-set { width: 62rpx; text-align: center; }
.col-prev { width: 122rpx; text-align: center; }
.col-input { flex: 1; padding: 0 8rpx; text-align: center; }
.col-done { width: 90rpx; display: flex; justify-content: center; }

.set-idx {
    font-size: 26rpx;
    font-weight: 800;
    color: $mf-gold-bright;
    font-variant-numeric: tabular-nums;
}
.set-prev {
    font-size: 21rpx;
    color: $mf-text-muted;
    font-variant-numeric: tabular-nums;
}
.num-input {
    height: 68rpx;
    background-color: $mf-surface-elevated;
    border: 2rpx solid $mf-border-subtle;
    border-radius: 14rpx;
    text-align: center;
    font-size: 29rpx;
    font-weight: 800;
    color: $mf-text;
    font-variant-numeric: tabular-nums;
}
.check-box {
    width: 66rpx;
    height: 66rpx;
    border-radius: 16rpx;
    background-color: $mf-surface-elevated;
    border: 2rpx solid $mf-border;
    display: flex;
    align-items: center;
    justify-content: center;
}
.check-box.checked {
    background-color: $mf-success;
    border-color: $mf-success;
    box-shadow: 0 0 14rpx rgba(34, 197, 94, 0.45);
}
.check-txt {
    font-size: 32rpx;
    font-weight: 800;
    color: #082012;
}

.ex-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 16rpx;
    padding-top: 14rpx;
    border-top: 1px solid $mf-border-subtle;
}
.foot-btn {
    font-size: 23rpx;
    font-weight: 700;
    color: $mf-text;
    padding: 8rpx 18rpx;
    border-radius: $mf-radius-pill;
    background-color: $mf-surface-elevated;
}
.foot-btn.muted { color: $mf-text-muted; }
.foot-btn.gold { color: $mf-gold-bright; background-color: $mf-gold-soft; }

.bottom-actions {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 22rpx;
    margin-top: 8rpx;
}
.btn-add-ex {
    width: 100%;
    height: 86rpx;
    line-height: 86rpx;
    border-radius: $mf-radius-pill;
    background: $mf-grad-card-luxe;
    border: 2rpx solid $mf-border;
    color: $mf-gold-bright;
    font-size: 27rpx;
    font-weight: 800;
}
.btn-add-ex::after { border: none; }
.btn-discard {
    font-size: 24rpx;
    color: $mf-danger-text;
    padding: 10rpx 24rpx;
}

.rest-hud {
    position: fixed;
    left: 20rpx;
    right: 20rpx;
    bottom: 24rpx;
    background: $mf-grad-hero;
    border: 2rpx solid $mf-border-luxe;
    border-radius: 30rpx;
    overflow: hidden;
    z-index: 40;
    box-shadow: $mf-glow-gold;
}
.rest-bar-track {
    height: 8rpx;
    background-color: rgba(255, 255, 255, 0.08);
}
.rest-bar-fill {
    height: 100%;
    background: $mf-grad-gold-shine;
}
.rest-top-status {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14rpx 22rpx 0;
}
.rest-label {
    font-size: 21rpx;
    font-weight: 700;
    color: $mf-text-secondary;
}
.bg-status-pill {
    padding: 5rpx 14rpx;
    border-radius: $mf-radius-pill;
    background-color: $mf-danger-bg;
    border: 1px solid rgba(239, 68, 68, 0.45);
}
.bg-status-pill.granted {
    background-color: $mf-success-bg;
    border-color: rgba(34, 197, 94, 0.45);
}
.bg-status-txt {
    font-size: 19rpx;
    font-weight: 700;
    color: $mf-text;
}
.rest-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10rpx 22rpx 20rpx;
}
.rest-left {
    display: flex;
    flex-direction: column;
}
.rest-time {
    font-size: 62rpx;
    font-weight: 800;
    color: $mf-gold-bright;
    line-height: 1.05;
    font-variant-numeric: tabular-nums;
}
.rest-ex-hint {
    font-size: 20rpx;
    color: $mf-text-muted;
    margin-top: 4rpx;
    max-width: 240rpx;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.rest-btns {
    display: flex;
    align-items: center;
    gap: 12rpx;
}
.rest-chip {
    padding: 14rpx 20rpx;
    border-radius: $mf-radius-pill;
    background-color: $mf-surface-elevated;
    border: 2rpx solid $mf-border;
    color: $mf-text;
    font-size: 24rpx;
    font-weight: 700;
}
.rest-skip {
    padding: 14rpx 26rpx;
    border-radius: $mf-radius-pill;
    background: $mf-grad-gold-shine;
    color: $mf-text-on-gold;
    font-size: 24rpx;
    font-weight: 800;
}
.ios-shortcut-row {
    padding: 10rpx 22rpx 14rpx;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
    text-align: center;
}
.ios-shortcut-txt {
    font-size: 20rpx;
    color: $mf-text-secondary;
}

.mask {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background-color: rgba(0, 0, 0, 0.78);
    z-index: 99;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
}
.sheet {
    background: $mf-grad-card-luxe;
    border-top: 2rpx solid $mf-border-luxe;
    border-radius: 36rpx 36rpx 0 0;
    padding: 16rpx 28rpx 42rpx;
}
.sheet-bar {
    width: 80rpx;
    height: 8rpx;
    background-color: $mf-border-luxe;
    border-radius: 8rpx;
    margin: 0 auto 18rpx;
}
.sheet-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 20rpx;
}
.sheet-title {
    font-size: 32rpx;
    font-weight: 800;
    color: $mf-text;
}
.sheet-close {
    font-size: 32rpx;
    color: $mf-text-muted;
    padding: 6rpx 12rpx;
}
.sheet-media-row {
    display: flex;
    gap: 18rpx;
    margin-bottom: 20rpx;
}
.sheet-anim-box {
    flex: 1.4;
    height: 320rpx;
    background-color: #FFFFFF;
    border: 2rpx solid $mf-border;
    border-radius: 24rpx;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
}
.sheet-anim {
    width: 300rpx;
    height: 300rpx;
}
.sheet-muscle-box {
    flex: 1;
    height: 320rpx;
    background-color: $mf-anatomy-bg;
    border: 2rpx solid $mf-border-subtle;
    border-radius: 24rpx;
    padding: 10rpx;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
}
.sheet-muscle {
    width: 140rpx;
    height: 246rpx;
}
.sheet-view-switch {
    display: flex;
    gap: 8rpx;
}
.sv-btn {
    padding: 4rpx 20rpx;
    border-radius: $mf-radius-pill;
    font-size: 20rpx;
    color: $mf-text-muted;
    background-color: $mf-surface-elevated;
}
.sv-btn.active {
    background-color: $mf-gold;
    color: $mf-text-on-gold;
    font-weight: 800;
}
.sheet-tips {
    background-color: $mf-bg;
    border: 2rpx solid $mf-border-subtle;
    border-radius: 20rpx;
    padding: 18rpx 20rpx;
    margin-bottom: 22rpx;
}
.sheet-tips-title {
    display: block;
    font-size: 24rpx;
    font-weight: 700;
    color: $mf-gold-bright;
    margin-bottom: 10rpx;
}
.sheet-tip-line {
    display: block;
    font-size: 22rpx;
    color: $mf-text-secondary;
    line-height: 1.55;
    margin-bottom: 6rpx;
}
.btn-sheet-detail {
    width: 100%;
    height: 82rpx;
    line-height: 82rpx;
    border-radius: $mf-radius-pill;
    background: $mf-grad-gold-shine;
    color: $mf-text-on-gold;
    font-size: 27rpx;
    font-weight: 800;
}
.btn-sheet-detail::after { border: none; }

.summary-modal {
    margin: auto 32rpx;
    background: $mf-grad-hero;
    border: 2rpx solid $mf-border-luxe;
    border-radius: 38rpx;
    padding: 36rpx 28rpx;
    display: flex;
    flex-direction: column;
    align-items: center;
    box-shadow: $mf-glow-gold;
}
.sum-badge {
    font-size: 22rpx;
    font-weight: 800;
    color: $mf-gold-bright;
    letter-spacing: 3rpx;
    margin-bottom: 8rpx;
}
.sum-title {
    font-size: 38rpx;
    font-weight: 800;
    color: $mf-text;
    margin-bottom: 24rpx;
}
.sum-grid {
    width: 100%;
    display: flex;
    gap: 12rpx;
    margin-bottom: 18rpx;
}
.sum-cell {
    flex: 1;
    background-color: $mf-bg;
    border: 2rpx solid $mf-border;
    border-radius: 20rpx;
    padding: 18rpx 10rpx;
    display: flex;
    flex-direction: column;
    align-items: center;
}
.sum-val {
    font-size: 30rpx;
    font-weight: 800;
    color: $mf-gold-bright;
    font-variant-numeric: tabular-nums;
}
.sum-lbl {
    font-size: 20rpx;
    color: $mf-text-muted;
    margin-top: 6rpx;
}
.cardio-extra {
    width: 100%;
    background-color: $mf-cardio-bg;
    border: 1px solid rgba(255, 107, 53, 0.45);
    border-radius: 14rpx;
    padding: 10rpx 16rpx;
    margin-bottom: 16rpx;
    text-align: center;
}
.cardio-extra-txt {
    font-size: 22rpx;
    font-weight: 700;
    color: $mf-cardio-bright;
}
.pr-box {
    width: 100%;
    background-color: $mf-gold-soft;
    border: 2rpx solid $mf-border;
    border-radius: 18rpx;
    padding: 16rpx 18rpx;
    margin-bottom: 20rpx;
}
.pr-head {
    display: block;
    font-size: 23rpx;
    font-weight: 800;
    color: $mf-gold-bright;
    margin-bottom: 8rpx;
}
.pr-item {
    display: block;
    font-size: 22rpx;
    color: $mf-text;
    line-height: 1.5;
}
.sum-muscle-row {
    display: flex;
    gap: 28rpx;
    margin-bottom: 24rpx;
    padding: 14rpx 28rpx;
    background-color: $mf-anatomy-bg;
    border: 2rpx solid $mf-border-subtle;
    border-radius: 22rpx;
}
.sum-svg {
    width: 112rpx;
    height: 224rpx;
}
.btn-sum-ok {
    width: 100%;
    height: 88rpx;
    line-height: 88rpx;
    border-radius: $mf-radius-pill;
    background: $mf-grad-gold-shine;
    color: $mf-text-on-gold;
    font-size: 29rpx;
    font-weight: 800;
    box-shadow: $mf-glow-gold;
}
.btn-sum-ok::after { border: none; }
</style>
