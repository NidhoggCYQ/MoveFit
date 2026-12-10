<template>
  <view class="editor">
    <view class="content">
      <view class="heading">
        <text class="title">新增动作</text>
        <text class="subtitle">保存到动作库，之后可加入今日训练。</text>
      </view>

      <view class="card">
        <view class="field">
          <text class="label">动作名称 <text class="required">必填</text></text>
          <input v-model="name" class="input" :placeholder="bodyPart === '有氧' ? '例如：跑步机间歇走' : '例如：单臂哑铃划船'" placeholder-class="placeholder" :maxlength="60" :disabled="saving" />
        </view>
        <view class="field">
          <text class="label">训练部位</text>
          <view class="choices">
            <button v-for="part in BODY_PARTS" :key="part" class="choice" :class="{ selected: bodyPart === part, 'choice-cardio': part === '有氧' }" :disabled="saving" @tap="selectPart(part)">{{ part }}</button>
          </view>
        </view>
        <view class="field">
          <text class="label">器械</text>
          <view class="choices">
            <button v-for="item in EQUIPMENT_ORDER" :key="item" class="choice" :class="{ selected: equipment === item, 'choice-cardio': item === '有氧器械' }" :disabled="saving" @tap="equipment = item">{{ item }}</button>
          </view>
        </view>
        <view class="field">
          <text class="label">计量方式</text>
          <view class="choices">
            <button v-for="option in metrics" :key="option.value" class="choice" :class="{ selected: metricType === option.value, 'choice-cardio': option.value === 'time' }" :disabled="saving" @tap="metricType = option.value">{{ option.label }}</button>
          </view>
        </view>
      </view>

      <view class="card">
        <text class="label">动作要点</text>
        <textarea v-model="tips" class="textarea" placeholder="每行写一条，例如：拉起时保持背部稳定。" placeholder-class="placeholder" :maxlength="1000" :disabled="saving" />
      </view>

      <view class="card media-card">
        <text class="label">演示图</text>
        <view v-if="preview" class="preview">
          <image :src="preview" class="preview-image" mode="aspectFit" />
        </view>
        <text v-else class="subtitle media-note">可从相册添加一张动作示意图。</text>
        <view class="media-actions">
          <button class="secondary-button" :disabled="choosing || saving" @tap="selectImage">{{ preview ? '从相册换图' : '从相册选图' }}</button>
          <button v-if="preview" class="remove-button" :disabled="choosing || saving" @tap="removeImage">移除图片</button>
        </view>
      </view>
    </view>

    <view class="dock">
      <button class="primary-button" :loading="saving" :disabled="choosing || saving || saved" @tap="save">保存动作</button>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { addCustomExercise, BODY_PARTS, EQUIPMENT_ORDER } from '../../services/exerciseService.js'

const metrics = [
  { label: '重量 × 次数', value: 'weight_reps' },
  { label: '仅次数', value: 'reps' },
  { label: '时长（分钟）', value: 'time' },
]

const name = ref('')
const bodyPart = ref(BODY_PARTS[0])
const equipment = ref('哑铃')
const metricType = ref('weight_reps')
const tips = ref('')
const preview = ref('')
const choosing = ref(false)
const saving = ref(false)
const saved = ref(false)
let storedImage = ''

function selectPart(part) {
  if (part === bodyPart.value) return
  const wasCardio = bodyPart.value === '有氧'
  bodyPart.value = part
  if (part === '有氧') {
    equipment.value = '有氧器械'
    metricType.value = 'time'
  } else if (wasCardio && equipment.value === '有氧器械' && metricType.value === 'time') {
    equipment.value = '哑铃'
    metricType.value = 'weight_reps'
  }
}

function selectImage() {
  if (choosing.value || saving.value) return
  choosing.value = true
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['album'],
    success: ({ tempFilePaths }) => {
      const path = tempFilePaths?.[0]
      if (!path) return
      storedImage = ''
      preview.value = path
    },
    fail: (error) => {
      if (!String(error?.errMsg || '').includes('cancel')) {
        uni.showToast({ title: '无法读取相册图片', icon: 'none' })
      }
    },
    complete: () => { choosing.value = false },
  })
}

function removeImage() {
  preview.value = ''
  storedImage = ''
}

function persistImage(path) {
  // #ifdef H5
  return new Promise((resolve, reject) => {
    uni.request({
      url: path,
      responseType: 'arraybuffer',
      dataType: 'text',
      success: ({ data, header, statusCode }) => {
        try {
          const mime = String(header?.['content-type'] || header?.['Content-Type'] || '').split(';')[0].trim()
          if (statusCode !== 200 || !data?.byteLength || !/^image\/[\w.+-]+$/i.test(mime)) {
            throw new Error('无法读取图片数据')
          }
          resolve(`data:${mime};base64,${uni.arrayBufferToBase64(data)}`)
        } catch (error) {
          reject(error)
        }
      },
      fail: reject,
    })
  })
  // #endif
  // #ifndef H5
  return new Promise((resolve, reject) => {
    uni.saveFile({ tempFilePath: path, success: ({ savedFilePath }) => resolve(savedFilePath), fail: reject })
  })
  // #endif
}

async function save() {
  if (choosing.value || saving.value || saved.value) return
  const cleanName = name.value.trim()
  if (!cleanName) {
    uni.showToast({ title: '请输入动作名称', icon: 'none' })
    return
  }
  saving.value = true
  let errorMessage = '动作保存失败，请重试'
  try {
    if (preview.value && !storedImage) {
      errorMessage = '图片保存失败，请重新选图'
      storedImage = await persistImage(preview.value)
      preview.value = storedImage
    }
    errorMessage = '动作保存失败，请重试'
    addCustomExercise({
      name: cleanName,
      bodyPart: bodyPart.value,
      equipment: equipment.value,
      metricType: metricType.value,
      tips: tips.value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
      mediaThumb: storedImage,
      mediaAnim: storedImage,
    })
    saved.value = true
    uni.showToast({ title: '动作已保存', icon: 'success' })
    uni.navigateBack({ fail: () => uni.reLaunch({ url: '/pages/exercise/index' }) })
  } catch (error) {
    uni.showToast({ title: errorMessage, icon: 'none' })
  } finally {
    saving.value = false
  }
}
</script>

<style lang="scss" scoped>
.editor { min-height: 100vh; background: $mf-grad-obsidian; color: $mf-text; }
.content { padding: 26rpx 28rpx 146rpx; padding-bottom: calc(146rpx + env(safe-area-inset-bottom)); }
.heading { padding: 0 3rpx 26rpx; }
.title, .subtitle, .label { display: block; }
.title { font-size: 52rpx; font-weight: 800; line-height: 1.15; }
.subtitle { margin-top: 9rpx; color: $mf-text-muted; font-size: 24rpx; line-height: 1.5; }
.card { margin-bottom: 18rpx; padding: 24rpx; border: 2rpx solid $mf-border-subtle; border-radius: $mf-radius-lg; background: $mf-grad-card-luxe; box-shadow: $mf-glow-card; }
.media-card { background: $mf-grad-hero; border-color: $mf-border-feature; }
.field + .field { margin-top: 24rpx; padding-top: 20rpx; border-top: 2rpx solid $mf-border-subtle; }
.label { font-size: 28rpx; font-weight: 700; line-height: 1.35; }
.required { margin-left: 8rpx; color: $mf-gold-bright; font-size: 20rpx; font-weight: 500; }
.input, .textarea { display: block; width: 100%; box-sizing: border-box; margin-top: 13rpx; padding: 14rpx 18rpx; border: 2rpx solid $mf-border-subtle; border-radius: $mf-radius-sm; background-color: $mf-bg; color: $mf-text; font-size: 26rpx; }
.input { height: 76rpx; }
.textarea { height: 192rpx; line-height: 1.55; }
.placeholder { color: $mf-text-muted; }
.choices { display: flex; flex-wrap: wrap; margin-top: 12rpx; margin-bottom: -8rpx; }
.choice, .secondary-button, .remove-button, .primary-button { margin: 0; padding: 0; border: 0; font: inherit; }
.choice::after, .secondary-button::after, .remove-button::after, .primary-button::after { border: 0; }
.choice { margin: 0 8rpx 8rpx 0; padding: 0 20rpx; border: 2rpx solid $mf-border-subtle; border-radius: $mf-radius-pill; background-color: $mf-bg; color: $mf-text-secondary; font-size: 23rpx; line-height: 58rpx; }
.choice.selected { border-color: $mf-border-luxe; background: $mf-grad-gold-shine; color: $mf-text-on-gold; font-weight: 700; }
.choice-cardio { border-color: $mf-cardio-bg; background-color: $mf-cardio-bg; color: $mf-cardio-bright; }
.choice-cardio.selected { border-color: $mf-cardio; background: $mf-grad-cardio; }
.media-note { margin-top: 10rpx; }
.preview { width: 100%; height: 300rpx; margin-top: 14rpx; overflow: hidden; border: 2rpx solid $mf-border; border-radius: 28rpx; background-color: #FFFFFF; }
.preview-image { display: block; width: 100%; height: 100%; }
.media-actions { display: flex; align-items: center; flex-wrap: wrap; margin-top: 14rpx; }
.secondary-button, .remove-button { padding: 0 20rpx; border-radius: $mf-radius-pill; font-size: 24rpx; line-height: 62rpx; }
.secondary-button { border: 2rpx solid $mf-border; background-color: $mf-gold-soft; color: $mf-gold-bright; }
.remove-button { margin-left: 8rpx; background: transparent; color: $mf-text-secondary; }
.dock { position: fixed; z-index: 2; right: 0; bottom: 0; left: 0; padding: 16rpx 28rpx 18rpx; padding-bottom: calc(18rpx + env(safe-area-inset-bottom)); border-top: 2rpx solid $mf-border-subtle; background-color: $mf-surface; }
.primary-button { width: 100%; border-radius: 24rpx; background: $mf-grad-gold-shine; box-shadow: $mf-glow-gold; color: $mf-text-on-gold; font-size: 28rpx; font-weight: 800; line-height: 84rpx; }
.primary-button[disabled] { opacity: .62; }
</style>
