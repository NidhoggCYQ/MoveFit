<template>
  <view class="mine">
    <text class="title">我的</text>

    <view class="honors">
      <view class="brand">
        <image src="/static/logo.png" class="brand-logo" mode="aspectFill" />
        <view class="brand-details">
          <text class="brand-name">MoveFit</text>
          <text class="version-badge">v0.4.0 旗舰黑金版</text>
        </view>
      </view>
      <view class="honors-footer">
        <view class="honors-metric"><text class="honors-value">{{ summary.uniqueDays }} 天</text><text class="honors-label">累计训练天数</text></view>
        <view class="honors-metric"><text class="honors-value">{{ displayWeight(summary.monthVolume, settings.unit) }} {{ settings.unit }}</text><text class="honors-label">本月总容量</text></view>
        <view class="honors-metric"><text class="honors-value">{{ summary.totalSets }} 组</text><text class="honors-label">累计完成组数</text></view>
        <view class="honors-metric"><text class="honors-value honors-cardio">{{ summary.totalCardioMin }} 分钟</text><text class="honors-label">累计有氧时长</text></view>
      </view>
    </view>

    <!-- 3D 肌肉热力视图 & 国内 AI 助手入口卡 -->
    <view class="card feature-card">
      <text class="section-title">3D 解剖视图 &amp; AI 智能教练</text>
      <button class="data-action" @tap="goMuscle3D">
        <view class="action-copy">
          <text class="row-title">🌐 360° 全身 3D 肌肉热力图</text>
          <text class="row-help">周/月实绩与计划切换 · 越练越红 · AI 肌群短板分析</text>
        </view>
        <text class="arrow">›</text>
      </button>
      <button class="data-action" @tap="goDiet">
        <view class="action-copy">
          <text class="row-title">🥗 AI 拍照识餐 &amp; 专属计划定制</text>
          <text class="row-help">识别碳水/蛋白/热量 · 按体重身高生成训练与饮食方案</text>
        </view>
        <text class="arrow">›</text>
      </button>
      <button class="data-action" @tap="goAiSettings">
        <view class="action-copy">
          <text class="row-title">🤖 国内 AI 模型与 API Key 设置</text>
          <text class="row-help">{{ aiStatusText }}</text>
        </view>
        <text class="arrow">›</text>
      </button>
    </view>

    <view class="card">
      <text class="section-title">训练设置</text>
      <view class="settings-row">
        <text class="row-title">重量单位</text>
        <view class="segment">
          <button v-for="unit in units" :key="unit" class="segment-button" :class="{ selected: settings.unit === unit }" @tap="updateSetting('unit', unit)">{{ unit }}</button>
        </view>
      </view>
      <view class="settings-row">
        <view class="action-copy">
          <text class="row-title">默认组间休息</text>
          <text v-if="!restOptions.includes(settings.defaultRestSec)" class="row-help">当前 {{ settings.defaultRestSec }} 秒</text>
        </view>
        <view class="segment">
          <button v-for="duration in restOptions" :key="duration" class="segment-button" :class="{ selected: settings.defaultRestSec === duration }" @tap="updateSetting('defaultRestSec', duration)">{{ duration }}s</button>
        </view>
      </view>
      <view class="settings-row">
        <view class="action-copy">
          <text class="row-title">忘点完成自动结束</text>
          <text class="row-help">无操作超时后自动校准结算时长</text>
        </view>
        <view class="segment">
          <button v-for="opt in idleOptions" :key="opt.val" class="segment-button" :class="{ selected: settings.autoFinishIdleMin === opt.val }" @tap="updateSetting('autoFinishIdleMin', opt.val)">{{ opt.label }}</button>
        </view>
      </view>
      <view class="settings-row last-row">
        <view class="action-copy">
          <text class="row-title">休息结束纯震动（全端静音）</text>
          <text class="row-help">仅强震弹窗，绝不播放响铃声</text>
        </view>
        <switch :key="switchVersion" :checked="settings.vibrateOnRestEnd" color="#D4AF37" @change="changeVibration" />
      </view>
    </view>

    <view class="card reminder-card">
      <text class="section-title">锁屏 / 刷抖音后台纯震弹窗</text>
      <view class="permission-status" :class="{ 'permission-enabled': reminderPermission.enabled }">
        <view class="status-dot" />
        <text class="permission-text">{{ reminderPermission.message }}</text>
      </view>
      <button class="gold-button permission-button" :loading="reminderAction === 'permission'" :disabled="!!reminderAction" @tap="authorizeReminder">检查并授权后台纯震弹窗权限</button>
      <view class="reminder-actions">
        <button class="outline-button" :loading="reminderAction === 'test'" :disabled="!!reminderAction" @tap="testBackgroundReminder">5 秒后台纯震测试</button>
        <button class="outline-button" @tap="testVibration">立即测纯震动</button>
      </view>
      <button class="outline-button sys-settings-btn" @tap="openSystemNotificationSettings">打开系统通知设置（确认开启横幅 + 锁屏通知）</button>
    </view>

    <view class="card share-card">
      <button class="data-action share-action" @tap="shareOpen = true">
        <view class="action-copy">
          <text class="row-title">分享 MoveFit 给朋友</text>
          <text class="row-help">查看安卓、鸿蒙和 iPhone 安装方式</text>
        </view>
        <text class="arrow">›</text>
      </button>
    </view>

    <view class="card">
      <text class="section-title">数据管理</text>
      <button class="data-action" :disabled="exporting" @tap="exportBackup">
        <view class="action-copy"><text class="row-title">导出 JSON 备份</text><text class="row-help">含训练历史、模板、体重与饮食（不含 AI Key）</text></view>
        <text class="arrow">›</text>
      </button>
      <button class="data-action" @tap="openImport">
        <view class="action-copy"><text class="row-title">导入 JSON 恢复 / 专属方案包</text><text class="row-help">粘贴此前导出的 MoveFit 备份或专属配置</text></view>
        <text class="arrow">›</text>
      </button>
    </view>

    <view class="about">
      <text class="about-version">MoveFit v0.4.0 · 1002 全量动作 · 601 份离线 3D 动图 · 360° 3D 肌肉图</text>
      <text class="credits">开源致谢：ExerciseGymGifsDB、exercises-dataset、gym-exercise-guide、body-muscles 与 Heatsy Body Model（Z-Anatomy / BodyParts3D，CC BY-SA 4.0）。</text>
    </view>

    <view v-if="shareOpen" class="overlay" @tap="shareOpen = false">
      <view class="dialog share-dialog" role="dialog" aria-label="分享 MoveFit 给朋友" @tap.stop>
        <text class="dialog-title">分享 MoveFit 给朋友</text>
        <scroll-view class="share-guide" scroll-y :show-scrollbar="false">
          <view v-for="platform in sharePlatforms" :key="platform.name" class="share-option">
            <text class="share-platform">{{ platform.name }}</text>
            <text class="share-instructions">{{ platform.instructions }}</text>
          </view>
        </scroll-view>
        <view class="dialog-actions"><button class="gold-button dialog-button" @tap="shareOpen = false">完成</button></view>
      </view>
    </view>

    <view v-if="backupMode" class="overlay" @tap="closeBackup">
      <view class="dialog" role="dialog" :aria-label="backupMode === 'import' ? '导入 JSON 恢复' : '备份 JSON'" @tap.stop>
        <text class="dialog-title">{{ backupMode === 'import' ? '导入 JSON 恢复' : '备份 JSON' }}</text>
        <text class="dialog-description">{{ backupMode === 'import' ? '导入会更新训练设置、模板、身体档案、体重与饮食，并按记录 ID 合并训练历史。' : '系统未能访问剪贴板。可在下方选中并复制完整备份。' }}</text>
        <textarea
          v-model="backupText"
          class="backup-input"
          placeholder="在此粘贴 MoveFit 备份 JSON"
          placeholder-class="backup-placeholder"
          :maxlength="-1"
          :disabled="importing"
        />
        <text v-if="backupError" class="backup-error" role="alert">{{ backupError }}</text>
        <view class="dialog-actions">
          <button class="outline-button dialog-button" :disabled="importing" @tap="closeBackup">{{ backupMode === 'import' ? '取消' : '关闭' }}</button>
          <button v-if="backupMode === 'import'" class="gold-button dialog-button" :loading="importing" :disabled="importing" @tap="importBackup">确认恢复</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { BODY_PARTS } from '../../services/exerciseService.js'
import { displayWeight, getProfileSummary } from '../../services/workoutService.js'
import { storageRepo } from '../../repositories/storageRepo.js'
import { getActiveTextEndpoint, getActiveVisionEndpoint } from '../../services/aiService.js'
import {
  requestBackgroundReminderPermission,
  scheduleBackgroundRestReminder,
  triggerRestEndFeedback,
  openDeviceNotificationSettings,
} from '../../utils/feedback.js'

const units = ['kg', 'lb']
const restOptions = [60, 90, 120]
const idleOptions = [
  { label: '45m', val: 45 },
  { label: '60m', val: 60 },
  { label: '90m', val: 90 },
  { label: '关', val: 0 },
]
const defaultSettings = { unit: 'kg', defaultRestSec: 90, vibrateOnRestEnd: true, autoFinishIdleMin: 60 }
const sharePlatforms = [
  { name: '安卓 · APK 原生离线包', instructions: '把 MoveFit-v0.4.0-android.apk 发给朋友。安装后进入「我的」授权通知与精确闹钟，即可锁屏/刷抖音纯震动弹窗。' },
  { name: '鸿蒙 5 / 6 · 真机调试或邀测', instructions: '通过 USB 或 AGC 邀测安装；请在手机「设置 → 通知和状态栏 → MoveFit」确认打开允许通知、横幅与锁屏通知。' },
  { name: 'iPhone 与全平台 · PWA 网址', instructions: '访问 https://movefit.cyqapp.top，在 Safari 点底部「分享 → 添加到主屏幕」后打开并授权通知；开启侧边静音拨片或在系统通知里关闭 MoveFit 声音即可纯震动弹窗。' },
]

const settings = ref({ ...defaultSettings })
const summary = ref({ uniqueDays: 0, monthVolume: 0, totalSets: 0, totalCardioMin: 0 })
const reminderPermission = ref({ enabled: false, message: '尚未检查设备通知与横幅权限' })
const reminderAction = ref('')
const shareOpen = ref(false)
const switchVersion = ref(0)
const backupMode = ref('')
const backupText = ref('')
const backupError = ref('')
const exporting = ref(false)
const importing = ref(false)
const aiTextEp = ref(getActiveTextEndpoint())
const aiVisionEp = ref(getActiveVisionEndpoint())

const aiStatusText = computed(() => {
  const parts = []
  if (aiVisionEp.value.ready) parts.push(`识餐:${aiVisionEp.value.model}`)
  if (aiTextEp.value.ready) parts.push(`计划:${aiTextEp.value.model}`)
  return parts.length ? `已配置（${parts.join(' / ')}）` : '尚未填写阿里云百炼或 DeepSeek API Key'
})

onShow(refreshProfile)

function refreshProfile() {
  settings.value = { ...defaultSettings, ...storageRepo.getSettings() }
  summary.value = getProfileSummary()
  aiTextEp.value = getActiveTextEndpoint()
  aiVisionEp.value = getActiveVisionEndpoint()
}

function goMuscle3D() {
  uni.navigateTo({ url: '/pages/muscle3d/index' })
}
function goDiet() {
  uni.navigateTo({ url: '/pages/diet/index' })
}
function goAiSettings() {
  uni.navigateTo({ url: '/pages/ai/settings' })
}

function updateSetting(key, value) {
  if (settings.value[key] === value) return
  const next = { ...settings.value, [key]: value }
  try {
    storageRepo.saveSettings(next)
    settings.value = next
  } catch (error) {
    if (key === 'vibrateOnRestEnd') switchVersion.value++
    uni.showToast({ title: '设置保存失败', icon: 'none' })
  }
}

function changeVibration(event) {
  updateSetting('vibrateOnRestEnd', event.detail.value)
}

async function readReminderPermission() {
  try {
    const { enabled, message } = await requestBackgroundReminderPermission()
    reminderPermission.value = { enabled, message: message || (enabled ? '已开启纯震动后台弹窗通知' : '请在设备设置中开启通知与横幅') }
    return enabled
  } catch (error) {
    reminderPermission.value = { enabled: false, message: '权限检查失败，请重试' }
    return false
  }
}

async function authorizeReminder() {
  if (reminderAction.value) return
  reminderAction.value = 'permission'
  try {
    await readReminderPermission()
  } finally {
    reminderAction.value = ''
  }
}

function openSystemNotificationSettings() {
  openDeviceNotificationSettings()
}

function reminderTestMessage(mode = '') {
  // #ifdef APP-HARMONY
  return '已预约 5 秒后纯震动提醒！请立刻切回桌面、刷抖音或锁屏，验证顶部横幅与纯震动（无响铃声）。\n\n若未弹出横幅，请点下方「打开系统通知设置」开启 MoveFit 的横幅与锁屏通知开关！'
  // #endif
  // #ifdef H5
  if (mode === 'android_native') {
    return '已预约 5 秒后安卓纯震动提醒！请立刻切去刷抖音或锁屏，感受纯震动弹窗（绝不响铃）。'
  }
  if (mode === 'webpush') {
    return '已预约 5 秒后云端推送！请立刻切后台或锁屏查收通知（iPhone 请开侧边静音键或在系统通知设置里关闭 MoveFit 声音即可纯震）。'
  }
  return '已预约 5 秒后发送本地通知。请确认系统已允许通知权限。'
  // #endif
  // #ifdef APP-PLUS
  return '已预约 5 秒后的本地通知。'
  // #endif
}

async function testBackgroundReminder() {
  if (reminderAction.value) return
  reminderAction.value = 'test'
  try {
    await readReminderPermission()
    const result = await scheduleBackgroundRestReminder(5, '杠铃卧推')
    if (!result.ok) {
      uni.showModal({ title: '提醒预约失败', content: result.error || '请检查系统通知权限后重试。', showCancel: false })
      return
    }
    uni.showModal({ title: '5 秒后台纯震测试', content: reminderTestMessage(result.mode), showCancel: false, confirmColor: '#9E7B1F' })
  } catch (error) {
    uni.showToast({ title: '提醒预约失败，请重试', icon: 'none' })
  } finally {
    reminderAction.value = ''
  }
}

function testVibration() {
  triggerRestEndFeedback(true)
  uni.showToast({ title: '已发起三段纯震动测试', icon: 'none' })
}

function exportBackup() {
  if (exporting.value) return
  exporting.value = true
  try {
    const json = storageRepo.exportBackupJson()
    uni.setClipboardData({
      data: json,
      showToast: false,
      success: () => uni.showToast({ title: '完整 JSON 已复制', icon: 'success' }),
      fail: () => {
        backupText.value = json
        backupError.value = ''
        backupMode.value = 'export'
      },
      complete: () => { exporting.value = false },
    })
  } catch (error) {
    exporting.value = false
    uni.showToast({ title: '生成备份失败', icon: 'none' })
  }
}

function openImport() {
  backupText.value = ''
  backupError.value = ''
  backupMode.value = 'import'
}

function closeBackup() {
  if (importing.value) return
  backupMode.value = ''
  backupText.value = ''
  backupError.value = ''
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
function isText(value) {
  return typeof value === 'string' && value.trim().length > 0
}
function hasItems(value, check) {
  return Array.isArray(value) && value.every(check)
}
function isNumber(value) {
  return (typeof value === 'number' || isText(value)) && Number.isFinite(Number(value)) && Number(value) >= 0
}
function validExerciseSets(item) {
  return isObject(item) && isText(item.exerciseId) && hasItems(item.sets, (set) => (
    isObject(set) && isNumber(set.weight) && isNumber(set.reps)
  ))
}
function validMuscles(muscles) {
  return muscles === undefined || (isObject(muscles) && hasItems(muscles.primary, isText) && hasItems(muscles.secondary, isText))
}
function validCustomExercise(item) {
  return isObject(item) && isText(item.id) && isText(item.name) && BODY_PARTS.includes(item.bodyPart) && isText(item.equipment)
    && ['weight_reps', 'reps', 'time'].includes(item.metricType)
}
function isSessionDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}
function validSession(session) {
  return isObject(session) && isText(session.id) && isSessionDate(session.date)
    && typeof (session.startAt ?? '') === 'string' && typeof (session.title ?? '') === 'string'
    && hasItems(session.exercises, (item) => validExerciseSets(item) && validMuscles(item.bodyMuscleIds)
      && typeof (item.name ?? '') === 'string' && item.sets.every((set) => typeof set.completed === 'boolean'))
}

function validateBackup(data) {
  if (!isObject(data) || data.app !== 'MoveFit' || data.schemaVersion !== 1) {
    return '请选择 MoveFit 导出的版本 1 备份或专属配置。'
  }
  if (data.settings !== undefined) {
    const preferences = data.settings
    const restSec = preferences?.defaultRestSec
    const validRest = Number.isInteger(restSec) && restSec >= 10 && restSec <= 600
    if (!isObject(preferences) || !units.includes(preferences.unit) || !validRest || typeof preferences.vibrateOnRestEnd !== 'boolean') {
      return '备份里的训练设置格式不正确。'
    }
  }
  if (data.templates !== undefined && !hasItems(data.templates, (item) => isObject(item) && isText(item.id) && isText(item.name) && hasItems(item.items, validExerciseSets))) {
    return '备份里的训练模板格式不正确。'
  }
  if (data.customExercises !== undefined && !hasItems(data.customExercises, validCustomExercise)) {
    return '备份里的自定义动作格式不正确。'
  }
  if (data.favorites !== undefined && !hasItems(data.favorites, isText)) {
    return '备份里的收藏格式不正确。'
  }
  if (data.sessions !== undefined && !hasItems(data.sessions, validSession)) {
    return '备份里的训练历史格式不正确。'
  }
  return ''
}

function importBackup() {
  if (importing.value) return
  const json = backupText.value.trim()
  if (!json) {
    backupError.value = '请先粘贴完整备份 JSON。'
    return
  }
  let data
  try {
    data = JSON.parse(json)
  } catch (error) {
    backupError.value = 'JSON 无法读取，请重新复制完整备份。'
    return
  }
  backupError.value = validateBackup(data)
  if (backupError.value) return

  importing.value = true
  try {
    storageRepo.importBackupJson(json)
  } catch (error) {
    backupError.value = '恢复时无法写入本地存储。请检查可用空间后重试。'
    return
  } finally {
    importing.value = false
  }
  refreshProfile()
  closeBackup()
  uni.showToast({ title: '配置与备份已恢复', icon: 'success' })
}
</script>

<style lang="scss" scoped>
.mine { min-height: 100vh; padding: 24rpx 28rpx 36rpx; background: $mf-grad-obsidian; color: $mf-text; }
.title { display: block; margin-bottom: 22rpx; font-size: 52rpx; font-weight: 800; line-height: 1.15; }
.honors { padding: 26rpx; border: 2rpx solid $mf-border-luxe; border-radius: $mf-radius-xl; background: $mf-grad-hero; box-shadow: $mf-glow-gold; }
.brand { display: flex; align-items: center; }
.brand-logo { display: block; flex: 0 0 112rpx; width: 112rpx; height: 112rpx; border: 2rpx solid $mf-border-luxe; border-radius: $mf-radius-md; box-shadow: $mf-glow-gold; background-color: $mf-bg; }
.brand-details { min-width: 0; margin-left: 23rpx; }
.brand-name { display: block; color: $mf-text; font-size: 62rpx; font-weight: 800; line-height: 1.05; }
.version-badge { display: inline-block; margin-top: 10rpx; padding: 5rpx 13rpx; border: 2rpx solid $mf-border; border-radius: $mf-radius-pill; background-color: $mf-gold-soft; color: $mf-gold-bright; font-size: 20rpx; font-weight: 600; }
.section-title { display: block; font-size: 31rpx; font-weight: 700; line-height: 1.3; }
.honors-footer { display: flex; flex-wrap: wrap; margin-top: 23rpx; border-top: 2rpx solid $mf-border; }
.honors-metric { flex: 0 0 50%; min-width: 0; padding: 15rpx 10rpx 12rpx 0; }
.honors-metric:nth-child(even) { padding-left: 18rpx; border-left: 2rpx solid $mf-border; }
.honors-metric:nth-child(n + 3) { border-top: 2rpx solid $mf-border; }
.honors-value, .honors-label { display: block; }
.honors-value { color: $mf-gold-bright; font-size: 41rpx; font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1.2; overflow-wrap: anywhere; }
.honors-cardio { color: $mf-cardio-bright; }
.honors-label { margin-top: 5rpx; color: $mf-text-muted; font-size: 22rpx; }
.card { margin-top: 20rpx; padding: 22rpx; border: 2rpx solid $mf-border-subtle; border-radius: $mf-radius-lg; background: $mf-grad-card-luxe; box-shadow: $mf-glow-card; }
.feature-card { border-color: $mf-border-luxe; }
.card .section-title { margin-bottom: 5rpx; }
.settings-row { display: flex; align-items: center; justify-content: space-between; min-height: 89rpx; padding: 10rpx 0; border-bottom: 2rpx solid $mf-border-subtle; }
.settings-row.last-row { border-bottom: none; padding-bottom: 0; }
.row-title { display: block; color: $mf-text; font-size: 26rpx; font-weight: 600; }
.row-help { display: block; margin-top: 6rpx; color: $mf-text-muted; font-size: 21rpx; }
.segment { display: flex; flex-shrink: 0; padding: 4rpx; border: 2rpx solid $mf-border-subtle; border-radius: $mf-radius-pill; background-color: $mf-bg; }
.segment-button, .outline-button, .gold-button, .data-action { margin: 0; padding: 0; border: 0; font: inherit; }
.segment-button::after, .outline-button::after, .gold-button::after, .data-action::after { border: 0; }
.segment-button { padding: 0 15rpx; border-radius: $mf-radius-pill; background: transparent; color: $mf-text-secondary; font-size: 21rpx; line-height: 50rpx; }
.segment-button.selected { background: $mf-grad-gold-shine; color: $mf-text-on-gold; font-weight: 800; }
.outline-button, .gold-button { padding: 0 21rpx; border-radius: $mf-radius-pill; font-size: 23rpx; font-weight: 700; line-height: 64rpx; }
.outline-button { border: 2rpx solid $mf-border; background-color: $mf-gold-soft; color: $mf-gold-bright; }
.gold-button { background: $mf-grad-gold-shine; color: $mf-text-on-gold; }
.reminder-card { border-color: $mf-border; }
.permission-status { display: flex; align-items: flex-start; margin: 14rpx 0; padding: 11rpx 13rpx; border-radius: $mf-radius-sm; background-color: $mf-gold-soft; }
.permission-status.permission-enabled { background-color: $mf-success-bg; color: $mf-success-text; }
.permission-text { flex: 1; min-width: 0; color: $mf-text-secondary; font-size: 22rpx; line-height: 1.45; overflow-wrap: anywhere; }
.permission-enabled .permission-text { color: $mf-success-text; }
.status-dot { flex: 0 0 9rpx; height: 9rpx; margin: 11rpx 9rpx 0 0; border-radius: 50%; background-color: $mf-gold; }
.permission-enabled .status-dot { background-color: $mf-success; }
.permission-button { width: 100%; }
.reminder-actions { display: flex; margin-top: 12rpx; }
.reminder-actions .outline-button { flex: 1; padding: 0 8rpx; }
.reminder-actions .outline-button + .outline-button { margin-left: 10rpx; }
.sys-settings-btn { width: 100%; margin-top: 12rpx; font-size: 21rpx; }
.reminder-card button[disabled] { opacity: .65; }
.data-action { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 16rpx 0; border-radius: 0; background: transparent; line-height: 1.3; text-align: left; }
.data-action + .data-action { border-top: 2rpx solid $mf-border-subtle; }
.share-card { border-color: $mf-border-feature; background: $mf-grad-hero; }
.share-action { padding: 5rpx 0; }
.action-copy { flex: 1; min-width: 0; }
.arrow { margin-left: 12rpx; color: $mf-gold-bright; font-size: 38rpx; line-height: 1; }
.about { padding: 27rpx 17rpx 0; text-align: center; }
.about-version, .credits { display: block; }
.about-version { color: $mf-text-secondary; font-size: 22rpx; font-weight: 700; line-height: 1.5; }
.credits { margin-top: 8rpx; color: $mf-text-subtle; font-size: 20rpx; line-height: 1.5; overflow-wrap: anywhere; }
.overlay { position: fixed; z-index: 20; top: 0; right: 0; bottom: 0; left: 0; display: flex; align-items: center; justify-content: center; padding: 24rpx; background-color: rgba(8, 9, 9, .78); }
.dialog { width: 100%; max-width: 690rpx; padding: 24rpx; border: 2rpx solid $mf-border-feature; border-radius: $mf-radius-xl; background: $mf-grad-card-luxe; box-shadow: $mf-glow-card; }
.share-dialog { border-color: $mf-border-luxe; }
.share-guide { height: 465rpx; max-height: 56vh; margin-top: 15rpx; }
.share-option { padding: 15rpx 14rpx; border: 2rpx solid $mf-border-subtle; border-radius: $mf-radius-sm; background-color: $mf-surface; }
.share-option + .share-option { margin-top: 10rpx; }
.share-platform, .share-instructions { display: block; }
.share-platform { color: $mf-gold-bright; font-size: 25rpx; font-weight: 700; }
.share-instructions { margin-top: 5rpx; color: $mf-text-secondary; font-size: 23rpx; line-height: 1.5; }
.dialog-title, .dialog-description, .backup-error { display: block; }
.dialog-title { font-size: 33rpx; font-weight: 800; }
.dialog-description { margin-top: 8rpx; color: $mf-text-secondary; font-size: 23rpx; line-height: 1.5; }
.backup-input { width: 100%; height: 276rpx; box-sizing: border-box; margin-top: 14rpx; padding: 15rpx; border: 2rpx solid $mf-border-subtle; border-radius: $mf-radius-sm; background-color: $mf-bg; color: $mf-text; font-size: 24rpx; line-height: 1.5; }
.backup-placeholder { color: $mf-text-muted; }
.backup-error { margin-top: 8rpx; color: $mf-danger-text; font-size: 22rpx; line-height: 1.4; }
.dialog-actions { display: flex; justify-content: flex-end; margin-top: 16rpx; }
.dialog-button + .dialog-button { margin-left: 10rpx; }
</style>
