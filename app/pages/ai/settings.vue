<template>
    <scroll-view scroll-y class="page">
        <view class="intro-banner">
            <text class="intro-title">国内最新大模型直连 · 安全零中转</text>
            <text class="intro-desc">
                已精简剔除老旧型号，只保留各厂商最新最强旗舰与轻快性价比模型。填入你自己的 Key 即可一键拉取线上最新模型并手动切换，Key 仅存手机本地。
            </text>
        </view>

        <!-- 任务路由选择 -->
        <view class="card">
            <view class="card-head">
                <view class="gold-bar"></view>
                <text class="card-title">默认模型分工</text>
            </view>
            <view class="route-row">
                <view class="route-copy">
                    <text class="route-lbl">📷 拍照识餐（原生多模态）</text>
                    <text class="route-sub">当前：{{ cfg.activeVisionProvider === 'deepseek' ? `DeepSeek · ${cfg.providers.deepseek.visionModel}` : `阿里云 · ${cfg.providers.aliyun.visionModel}` }}</text>
                </view>
                <view class="seg">
                    <text
                        class="seg-btn"
                        :class="{ active: cfg.activeVisionProvider === 'aliyun' }"
                        @click="setVisionProvider('aliyun')"
                    >阿里云</text>
                    <text
                        class="seg-btn"
                        :class="{ active: cfg.activeVisionProvider === 'deepseek' }"
                        @click="setVisionProvider('deepseek')"
                    >DeepSeek</text>
                </view>
            </view>
            <view class="route-row last">
                <view class="route-copy">
                    <text class="route-lbl">🧠 定制训练计划 &amp; 3D 短板分析</text>
                    <text class="route-sub">当前：{{ cfg.activeTextProvider === 'deepseek' ? `DeepSeek · ${cfg.providers.deepseek.textModel}` : `阿里云 · ${cfg.providers.aliyun.textModel}` }}</text>
                </view>
                <view class="seg">
                    <text
                        class="seg-btn"
                        :class="{ active: cfg.activeTextProvider === 'aliyun' }"
                        @click="setTextProvider('aliyun')"
                    >阿里云</text>
                    <text
                        class="seg-btn"
                        :class="{ active: cfg.activeTextProvider === 'deepseek' }"
                        @click="setTextProvider('deepseek')"
                    >DeepSeek</text>
                </view>
            </view>
        </view>

        <!-- 厂商 1：阿里云百炼（通义 Qwen4 / Qwen3.8 / Qwen3.7） -->
        <view class="card vendor-card">
            <view class="vendor-head">
                <view class="vendor-title-col">
                    <text class="vendor-name">阿里云百炼（DashScope）</text>
                    <text class="vendor-tag">精选最新梯队：最强 Qwen4-Max / 次旗舰 Qwen3.8-Max / 均衡 Qwen3.7-Plus / 轻快 Qwen3.8-Flash</text>
                </view>
            </view>

            <text class="field-lbl">API Key（sk- 开头）</text>
            <view class="key-row">
                <input
                    v-model="cfg.providers.aliyun.apiKey"
                    :password="!showAliyunKey"
                    class="key-input"
                    placeholder="粘贴你的阿里云百炼 API Key"
                    placeholder-style="color:#787368"
                />
                <text class="eye-btn" @click="showAliyunKey = !showAliyunKey">{{ showAliyunKey ? '隐藏' : '显示' }}</text>
            </view>

            <view class="action-row">
                <button class="btn-outline" :loading="loadingProvider === 'aliyun'" @click="syncModels('aliyun')">
                    🔄 同步百炼最新模型{{ cfg.providers.aliyun.cachedModels.length ? `（已滤新 ${cfg.providers.aliyun.cachedModels.length} 个）` : '' }}
                </button>
                <button class="btn-save-mini" @click="saveNow">保存</button>
            </view>

            <!-- 手动选择视觉识餐模型 -->
            <text class="field-lbl mt">📷 手动选择「拍照识餐」视觉模型</text>
            <picker
                :range="aliyunVisionLabels"
                :value="aliyunVisionIndex"
                @change="onPickAliyunVision"
            >
                <view class="picker-box">
                    <text class="picker-val">{{ cfg.providers.aliyun.visionModel || '请选择视觉模型' }}</text>
                    <text class="picker-arrow">点击切换 ▾</text>
                </view>
            </picker>
            <scroll-view scroll-x class="chip-scroll" :show-scrollbar="false">
                <view class="chip-row">
                    <text
                        v-for="m in aliyunVisionModels.slice(0, 8)"
                        :key="m.id"
                        class="model-chip"
                        :class="{ active: cfg.providers.aliyun.visionModel === m.id }"
                        @click="selectModel('aliyun', 'visionModel', m.id)"
                    >{{ m.id }}</text>
                </view>
            </scroll-view>

            <!-- 手动选择文本计划/分析模型 -->
            <text class="field-lbl mt">🧠 手动选择「训练计划 &amp; 3D 分析」文本模型</text>
            <picker
                :range="aliyunTextLabels"
                :value="aliyunTextIndex"
                @change="onPickAliyunText"
            >
                <view class="picker-box">
                    <text class="picker-val">{{ cfg.providers.aliyun.textModel || '请选择文本模型' }}</text>
                    <text class="picker-arrow">点击切换 ▾</text>
                </view>
            </picker>
            <scroll-view scroll-x class="chip-scroll" :show-scrollbar="false">
                <view class="chip-row">
                    <text
                        v-for="m in aliyunTextModels.slice(0, 10)"
                        :key="m.id"
                        class="model-chip"
                        :class="{ active: cfg.providers.aliyun.textModel === m.id }"
                        @click="selectModel('aliyun', 'textModel', m.id)"
                    >{{ m.id }}</text>
                </view>
            </scroll-view>

            <text class="custom-lbl">也可手动输入任意百炼模型 ID（如刚上线的新模型）：</text>
            <view class="custom-row">
                <input
                    v-model="cfg.providers.aliyun.textModel"
                    class="custom-input"
                    placeholder="文本模型 ID"
                    placeholder-style="color:#787368"
                />
                <input
                    v-model="cfg.providers.aliyun.visionModel"
                    class="custom-input"
                    placeholder="视觉模型 ID"
                    placeholder-style="color:#787368"
                />
            </view>
        </view>

        <!-- 厂商 2：DeepSeek 官方 -->
        <view class="card vendor-card">
            <view class="vendor-head">
                <view class="vendor-title-col">
                    <text class="vendor-name">DeepSeek 官方 API</text>
                    <text class="vendor-tag">精选最新双档：旗舰 deepseek-v4-pro（最强推理+多模态）+ 轻快 deepseek-flash（V4.1-Flash 极速省钱）</text>
                </view>
            </view>

            <text class="field-lbl">API Key（sk- 开头）</text>
            <view class="key-row">
                <input
                    v-model="cfg.providers.deepseek.apiKey"
                    :password="!showDeepseekKey"
                    class="key-input"
                    placeholder="粘贴你的 DeepSeek 官方 API Key"
                    placeholder-style="color:#787368"
                />
                <text class="eye-btn" @click="showDeepseekKey = !showDeepseekKey">{{ showDeepseekKey ? '隐藏' : '显示' }}</text>
            </view>

            <view class="action-row">
                <button class="btn-outline" :loading="loadingProvider === 'deepseek'" @click="syncModels('deepseek')">
                    🔄 同步 DeepSeek 最新模型{{ cfg.providers.deepseek.cachedModels.length ? `（已滤新 ${cfg.providers.deepseek.cachedModels.length} 个）` : '' }}
                </button>
                <button class="btn-save-mini" @click="saveNow">保存</button>
            </view>

            <text class="field-lbl mt">📷 手动选择「拍照识餐」视觉模型</text>
            <picker
                :range="deepseekVisionLabels"
                :value="deepseekVisionIndex"
                @change="onPickDeepseekVision"
            >
                <view class="picker-box">
                    <text class="picker-val">{{ cfg.providers.deepseek.visionModel || 'deepseek-flash' }}</text>
                    <text class="picker-arrow">点击切换 ▾</text>
                </view>
            </picker>
            <view class="chip-row wrap">
                <text
                    v-for="m in deepseekVisionModels"
                    :key="m.id"
                    class="model-chip"
                    :class="{ active: cfg.providers.deepseek.visionModel === m.id }"
                    @click="selectModel('deepseek', 'visionModel', m.id)"
                >{{ m.id }}</text>
            </view>

            <text class="field-lbl mt">🧠 手动选择「训练计划 &amp; 3D 分析」文本模型</text>
            <picker
                :range="deepseekTextLabels"
                :value="deepseekTextIndex"
                @change="onPickDeepseekText"
            >
                <view class="picker-box">
                    <text class="picker-val">{{ cfg.providers.deepseek.textModel || 'deepseek-v4-pro' }}</text>
                    <text class="picker-arrow">点击切换 ▾</text>
                </view>
            </picker>
            <view class="chip-row wrap">
                <text
                    v-for="m in deepseekTextModels"
                    :key="m.id"
                    class="model-chip"
                    :class="{ active: cfg.providers.deepseek.textModel === m.id }"
                    @click="selectModel('deepseek', 'textModel', m.id)"
                >{{ m.id }}</text>
            </view>
            <text class="custom-lbl">也可手动输入 DeepSeek 新上线模型 ID：</text>
            <view class="custom-row">
                <input
                    v-model="cfg.providers.deepseek.textModel"
                    class="custom-input"
                    placeholder="文本模型 ID"
                    placeholder-style="color:#787368"
                />
                <input
                    v-model="cfg.providers.deepseek.visionModel"
                    class="custom-input"
                    placeholder="视觉模型 ID"
                    placeholder-style="color:#787368"
                />
            </view>
        </view>

        <button class="btn-main-save" @click="saveAndBack">✓ 保存全部 AI 模型配置</button>
        <view class="bottom-spacer"></view>
    </scroll-view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import {
    getAiConfig,
    saveAiConfig,
    getProviderModelsList,
    fetchProviderModels,
} from '../../services/aiService.js'

const cfg = ref(getAiConfig())
const showAliyunKey = ref(false)
const showDeepseekKey = ref(false)
const loadingProvider = ref('')
const modelTick = ref(0)

const aliyunVisionModels = computed(() => {
    void modelTick.value
    return getProviderModelsList('aliyun', 'vision')
})
const aliyunTextModels = computed(() => {
    void modelTick.value
    return getProviderModelsList('aliyun', 'text')
})
const deepseekVisionModels = computed(() => {
    void modelTick.value
    return getProviderModelsList('deepseek', 'vision')
})
const deepseekTextModels = computed(() => {
    void modelTick.value
    return getProviderModelsList('deepseek', 'text')
})

const aliyunVisionLabels = computed(() => aliyunVisionModels.value.map((m) => m.label))
const aliyunTextLabels = computed(() => aliyunTextModels.value.map((m) => m.label))
const deepseekVisionLabels = computed(() => deepseekVisionModels.value.map((m) => m.label))
const deepseekTextLabels = computed(() => deepseekTextModels.value.map((m) => m.label))

const aliyunVisionIndex = computed(() => {
    const idx = aliyunVisionModels.value.findIndex((m) => m.id === cfg.value.providers.aliyun.visionModel)
    return idx >= 0 ? idx : 0
})
const aliyunTextIndex = computed(() => {
    const idx = aliyunTextModels.value.findIndex((m) => m.id === cfg.value.providers.aliyun.textModel)
    return idx >= 0 ? idx : 0
})
const deepseekVisionIndex = computed(() => {
    const idx = deepseekVisionModels.value.findIndex((m) => m.id === cfg.value.providers.deepseek.visionModel)
    return idx >= 0 ? idx : 0
})
const deepseekTextIndex = computed(() => {
    const idx = deepseekTextModels.value.findIndex((m) => m.id === cfg.value.providers.deepseek.textModel)
    return idx >= 0 ? idx : 0
})

onShow(() => {
    cfg.value = getAiConfig()
    modelTick.value++
})

function setVisionProvider(id) {
    cfg.value.activeVisionProvider = id
    saveAiConfig(cfg.value)
}

function setTextProvider(id) {
    cfg.value.activeTextProvider = id
    saveAiConfig(cfg.value)
}

function selectModel(providerId, field, modelId) {
    cfg.value.providers[providerId][field] = modelId
    saveAiConfig(cfg.value)
    uni.showToast({ title: `已切换：${modelId}`, icon: 'none' })
}

function onPickAliyunVision(e) {
    const item = aliyunVisionModels.value[Number(e.detail.value)]
    if (item) selectModel('aliyun', 'visionModel', item.id)
}
function onPickAliyunText(e) {
    const item = aliyunTextModels.value[Number(e.detail.value)]
    if (item) selectModel('aliyun', 'textModel', item.id)
}
function onPickDeepseekVision(e) {
    const item = deepseekVisionModels.value[Number(e.detail.value)]
    if (item) selectModel('deepseek', 'visionModel', item.id)
}
function onPickDeepseekText(e) {
    const item = deepseekTextModels.value[Number(e.detail.value)]
    if (item) selectModel('deepseek', 'textModel', item.id)
}

async function syncModels(providerId) {
    const key = (cfg.value.providers[providerId].apiKey || '').trim()
    if (!key) {
        uni.showToast({ title: '请先输入该厂商的 API Key', icon: 'none' })
        return
    }
    saveAiConfig(cfg.value)
    loadingProvider.value = providerId
    try {
        const res = await fetchProviderModels(providerId, key)
        cfg.value = getAiConfig()
        modelTick.value++
        uni.showToast({ title: `成功拉取 ${res.total} 个官方模型！`, icon: 'success' })
    } catch (err) {
        uni.showModal({
            title: '拉取模型列表失败',
            content: `${err?.message || '请求失败'}\n\n请核对 API Key 是否有效、余额或网络是否正常。`,
            showCancel: false,
        })
    } finally {
        loadingProvider.value = ''
    }
}

function saveNow() {
    cfg.value.providers.aliyun.apiKey = (cfg.value.providers.aliyun.apiKey || '').trim()
    cfg.value.providers.deepseek.apiKey = (cfg.value.providers.deepseek.apiKey || '').trim()
    saveAiConfig(cfg.value)
    uni.showToast({ title: '已保存到本机', icon: 'success' })
}

function saveAndBack() {
    saveNow()
    setTimeout(() => uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/mine/index' }) }), 350)
}
</script>

<style lang="scss" scoped>
.page {
    min-height: 100vh;
    background-color: $mf-bg;
    padding: 20rpx 26rpx 40rpx;
}
.intro-banner {
    padding: 22rpx;
    border-radius: $mf-radius-lg;
    background: $mf-grad-hero;
    border: 2rpx solid $mf-border-luxe;
    margin-bottom: 22rpx;
}
.intro-title { display: block; font-size: 30rpx; font-weight: 800; color: $mf-gold-bright; }
.intro-desc { display: block; font-size: 22rpx; color: $mf-text-secondary; margin-top: 8rpx; line-height: 1.5; }

.card {
    background: $mf-grad-card-luxe;
    border: 2rpx solid $mf-border-subtle;
    border-radius: $mf-radius-lg;
    padding: 24rpx;
    margin-bottom: 22rpx;
}
.vendor-card { border-color: $mf-border; }
.card-head { display: flex; align-items: center; gap: 10rpx; margin-bottom: 14rpx; }
.gold-bar { width: 8rpx; height: 26rpx; border-radius: 6rpx; background: $mf-grad-gold-shine; }
.card-title { font-size: 28rpx; font-weight: 800; color: $mf-text; }

.route-row {
    display: flex; align-items: center; justify-content: space-between; gap: 14rpx;
    padding: 14rpx 0; border-bottom: 2rpx solid $mf-border-subtle;
}
.route-row.last { border-bottom: none; padding-bottom: 0; }
.route-copy { flex: 1; min-width: 0; }
.route-lbl { display: block; font-size: 24rpx; font-weight: 700; color: $mf-text; }
.route-sub { display: block; font-size: 20rpx; color: $mf-text-muted; margin-top: 4rpx; }
.route-badge {
    font-size: 20rpx; font-weight: 700; padding: 6rpx 14rpx; border-radius: 99rpx;
    background-color: $mf-gold-soft; color: $mf-gold-bright; flex-shrink: 0;
}
.route-badge.ok { background-color: $mf-success-bg; color: $mf-success-text; }
.seg {
    display: flex; padding: 4rpx; border-radius: $mf-radius-pill;
    background-color: $mf-bg; border: 2rpx solid $mf-border-subtle; flex-shrink: 0;
}
.seg-btn {
    padding: 8rpx 18rpx; font-size: 21rpx; font-weight: 700; color: $mf-text-secondary;
    border-radius: $mf-radius-pill;
}
.seg-btn.active { background: $mf-grad-gold-shine; color: $mf-text-on-gold; font-weight: 800; }

.vendor-head { margin-bottom: 16rpx; }
.vendor-name { display: block; font-size: 32rpx; font-weight: 800; color: $mf-gold-bright; }
.vendor-tag { display: block; font-size: 21rpx; color: $mf-text-secondary; margin-top: 6rpx; line-height: 1.45; }

.field-lbl { display: block; font-size: 22rpx; font-weight: 700; color: $mf-text-secondary; margin-bottom: 10rpx; }
.field-lbl.mt { margin-top: 22rpx; }
.key-row {
    display: flex; align-items: center; gap: 10rpx;
    padding: 8rpx 16rpx; border-radius: $mf-radius-sm;
    background-color: $mf-bg; border: 2rpx solid $mf-border-subtle;
}
.key-input { flex: 1; height: 64rpx; font-size: 24rpx; color: $mf-text; }
.eye-btn { font-size: 21rpx; color: $mf-gold-bright; font-weight: 700; padding: 6rpx 10rpx; }

.action-row { display: flex; gap: 12rpx; margin-top: 14rpx; }
.btn-outline {
    flex: 1; margin: 0; height: 68rpx; line-height: 68rpx; border-radius: $mf-radius-pill;
    background-color: $mf-gold-soft; border: 2rpx solid $mf-border;
    color: $mf-gold-bright; font-size: 22rpx; font-weight: 700;
}
.btn-outline::after { border: none; }
.btn-save-mini {
    margin: 0; padding: 0 28rpx; height: 68rpx; line-height: 68rpx; border-radius: $mf-radius-pill;
    background: $mf-grad-gold-shine; color: $mf-text-on-gold; font-size: 23rpx; font-weight: 800; border: none;
}
.btn-save-mini::after { border: none; }

.picker-box {
    display: flex; align-items: center; justify-content: space-between;
    padding: 18rpx 20rpx; border-radius: $mf-radius-sm;
    background-color: $mf-bg; border: 2rpx solid $mf-border;
}
.picker-val { font-size: 25rpx; font-weight: 800; color: $mf-text; }
.picker-arrow { font-size: 21rpx; color: $mf-gold-bright; font-weight: 700; }

.chip-scroll { white-space: nowrap; margin-top: 12rpx; }
.chip-row { display: flex; gap: 10rpx; }
.chip-row.wrap { flex-wrap: wrap; margin-top: 12rpx; }
.model-chip {
    font-size: 20rpx; font-weight: 700; color: $mf-text-secondary;
    background-color: $mf-surface-elevated; border: 2rpx solid $mf-border-subtle;
    padding: 7rpx 16rpx; border-radius: $mf-radius-pill; flex-shrink: 0;
}
.model-chip.active {
    background: $mf-grad-gold-shine; color: $mf-text-on-gold; border-color: transparent; font-weight: 800;
}

.custom-lbl { display: block; font-size: 20rpx; color: $mf-text-muted; margin-top: 16rpx; margin-bottom: 8rpx; }
.custom-row { display: flex; gap: 10rpx; }
.custom-input {
    flex: 1; height: 64rpx; padding: 0 14rpx; border-radius: $mf-radius-sm;
    background-color: $mf-bg; border: 2rpx solid $mf-border-subtle; color: $mf-text; font-size: 22rpx;
}
.tip-note { display: block; font-size: 20rpx; color: $mf-text-muted; margin-top: 14rpx; line-height: 1.5; }

.btn-main-save {
    width: 100%; height: 88rpx; line-height: 88rpx; border-radius: $mf-radius-pill;
    background: $mf-grad-gold-shine; color: $mf-text-on-gold; font-size: 29rpx; font-weight: 800; border: none;
}
.btn-main-save::after { border: none; }
.bottom-spacer { height: 40rpx; }
</style>
