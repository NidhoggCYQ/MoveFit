<template>
    <view class="page">
        <view class="logo">M</view>
        <text class="title">Hello, Move</text>
        <text class="sub">环境搭建成功 · 运行在 {{ platform }}</text>
        <button class="btn" @click="count++">点我测试：{{ count }}</button>
    </view>
</template>

<script setup>
import { ref } from 'vue'

const count = ref(0)
// 读取当前运行平台，用于确认真机环境
const platform = ref(uni.getSystemInfoSync().osName || 'unknown')
</script>

<style scoped>
.page {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding-top: 200rpx;
}
.logo {
    width: 160rpx;
    height: 160rpx;
    border-radius: 40rpx;
    background-color: #2563EB;
    color: #FFFFFF;
    font-size: 96rpx;
    font-weight: bold;
    display: flex;
    align-items: center;
    justify-content: center;
}
.title {
    margin-top: 48rpx;
    font-size: 48rpx;
    font-weight: bold;
    color: #0F172A;
}
.sub {
    margin-top: 16rpx;
    font-size: 28rpx;
    color: #64748B;
}
.btn {
    margin-top: 64rpx;
    width: 400rpx;
    background-color: #2563EB;
    color: #FFFFFF;
    border-radius: 48rpx;
}
</style>
