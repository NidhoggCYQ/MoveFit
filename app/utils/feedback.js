// MoveFit 跨平台训练反馈、原生强震动与后台闹钟式倒计时提醒引擎
// - HarmonyOS NEXT：uni_modules/movefit-reminder -> reminderAgentManager（锁屏闹钟弹窗 + 切后台悬浮横幅）+ alarm 级强震动
// - Android 原生 APK：window.MoveFitAndroid JSBridge -> AlarmManager.setAlarmClock 锁屏弹窗 + 高优横幅 + VibrationEffect 三段强震
// - iPhone PWA / H5：Service Worker + iOS 16.4+ APNs Web Push（Cloudflare Durable Object Alarm 准点远端推送）+ iOS 快捷指令灵动岛联动
// - 其他 App-Plus：uni.createPushMessage 本地通知 + uni.vibrateLong

// #ifdef APP-HARMONY
import {
    requestReminderPermission as hmRequestPerm,
    scheduleRestReminder as hmScheduleReminder,
    cancelRestReminder as hmCancelReminder,
    triggerNativeVibrate as hmNativeVibrate,
    openNotificationSettings as hmOpenSettings,
} from '@/uni_modules/movefit-reminder'
// #endif

let androidDelayTimer = null
let webDelayTimer = null

// ==================== H5 / iOS PWA / Android 原生壳辅助 ====================
// #ifdef H5
const CLIENT_ID_KEY = 'movefit_push_client_id'
let cachedSwReg = null
let cachedPushSub = null
let cachedVapidPub = ''

function getAndroidBridge() {
    try {
        if (typeof window !== 'undefined' && window.MoveFitAndroid) {
            return window.MoveFitAndroid
        }
    } catch (_e) {}
    return null
}

function getOrCreateClientId() {
    try {
        let id = uni.getStorageSync(CLIENT_ID_KEY)
        if (!id || typeof id !== 'string') {
            id = `mf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
            uni.setStorageSync(CLIENT_ID_KEY, id)
        }
        return id
    } catch (_e) {
        return `mf_${Date.now().toString(36)}`
    }
}

function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
    const rawData = atob(base64)
    const outputArray = new Uint8Array(rawData.length)
    for (let i = 0; i < rawData.length; i++) {
        outputArray[i] = rawData.charCodeAt(i)
    }
    return outputArray
}

function detectIosAndStandalone() {
    try {
        const ua = (navigator && navigator.userAgent) || ''
        const isIos = /iP(hone|ad|od)/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
        const isStandalone =
            (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches) ||
            Boolean(navigator && navigator.standalone)
        return { isIos, isStandalone }
    } catch (_e) {
        return { isIos: false, isStandalone: false }
    }
}

async function ensureServiceWorker() {
    if (cachedSwReg) return cachedSwReg
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null
    try {
        const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
        await navigator.serviceWorker.ready
        cachedSwReg = reg
        return reg
    } catch (_e) {
        return null
    }
}

async function fetchVapidPublicKey() {
    if (cachedVapidPub) return cachedVapidPub
    try {
        const res = await fetch('/api/push/public-key', { method: 'GET', cache: 'no-store' })
        if (!res.ok) return ''
        const data = await res.json()
        if (data && data.publicKey) {
            cachedVapidPub = data.publicKey
            return cachedVapidPub
        }
    } catch (_e) {}
    return ''
}

async function ensureWebPushSubscription(askPermission = false) {
    if (typeof Notification === 'undefined') {
        return { enabled: false, sub: null, message: '当前浏览器不支持系统推送通知' }
    }
    const { isIos, isStandalone } = detectIosAndStandalone()
    if (isIos && !isStandalone) {
        return {
            enabled: false,
            sub: null,
            message: '请先在 Safari 点底部「分享 → 添加到主屏幕」，从桌面 MoveFit 图标打开再开启后台通知',
        }
    }

    let perm = Notification.permission
    if (perm !== 'granted') {
        if (!askPermission) {
            return { enabled: false, sub: null, message: '尚未授权系统后台推送通知' }
        }
        try {
            perm = await Notification.requestPermission()
        } catch (_e) {
            perm = 'denied'
        }
    }
    if (perm !== 'granted') {
        return { enabled: false, sub: null, message: '未开启通知权限，请在系统设置中允许 MoveFit 通知' }
    }

    const reg = await ensureServiceWorker()
    if (!reg || !reg.pushManager) {
        return { enabled: true, sub: null, message: '前台浏览器通知已开启（当前环境不支持云端后台推送）' }
    }

    try {
        let sub = await reg.pushManager.getSubscription()
        if (!sub) {
            const pubKey = await fetchVapidPublicKey()
            if (!pubKey) {
                return { enabled: true, sub: null, message: '本地通知已开启（云端推送密钥尚未配置）' }
            }
            sub = await reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(pubKey),
            })
        }
        cachedPushSub = sub
        return { enabled: true, sub, message: '已开启后台锁屏与横幅弹窗推送（切微信/锁屏均可收到）' }
    } catch (err) {
        return { enabled: true, sub: null, message: `本地通知已开启，云端订阅暂不可用：${err?.message || ''}` }
    }
}

// 启动时静默注册 Service Worker 加速离线缓存（Android 原生离线 APK 跳过 SW，直接走本地资产加载）
if (!getAndroidBridge()) {
    ensureServiceWorker()
}
// #endif

function fallbackVibrateLong() {
    try {
        uni.vibrateLong({
            fail: () => {
                try { uni.vibrateShort({}) } catch (_e) {}
            },
        })
    } catch (_e) {}
}

export function triggerSetDoneFeedback(enabled = true) {
    if (!enabled) return
    // #ifdef APP-HARMONY
    try {
        hmNativeVibrate({
            duration: 90,
            fail: () => {
                try { uni.vibrateShort({ type: 'medium' }) } catch (_e) {}
            },
        })
        return
    } catch (_e) {}
    // #endif
    // #ifdef H5
    try {
        const bridge = getAndroidBridge()
        if (bridge && typeof bridge.vibrateShort === 'function') {
            bridge.vibrateShort(75)
            return
        }
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(60)
        }
    } catch (_e) {}
    // #endif
    try {
        uni.vibrateShort({
            type: 'medium',
            fail: () => fallbackVibrateLong(),
        })
    } catch (_e) {}
}

// 组间休息结束三段强力节奏震动（alarm 级马达触感）
export function triggerRestEndFeedback(enabled = true) {
    if (!enabled) return
    // #ifdef H5
    try {
        const bridge = getAndroidBridge()
        if (bridge && typeof bridge.vibrateRestEnd === 'function') {
            bridge.vibrateRestEnd()
            return
        }
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate([420, 180, 420, 180, 560])
        }
    } catch (_e) {}
    // #endif
    const pulse = (ms) => {
        // #ifdef APP-HARMONY
        try {
            hmNativeVibrate({
                duration: ms,
                fail: () => fallbackVibrateLong(),
            })
            return
        } catch (_e) {}
        // #endif
        fallbackVibrateLong()
    }
    pulse(420)
    setTimeout(() => pulse(420), 620)
    setTimeout(() => pulse(560), 1240)
}

// 请求系统通知与后台闹钟提醒权限（返回 Promise<{ enabled, message }>）
export function requestBackgroundReminderPermission() {
    return new Promise((resolve) => {
        // #ifdef APP-HARMONY
        try {
            hmRequestPerm({
                success: (res) => resolve({ enabled: Boolean(res?.enabled), message: res?.message || '' }),
                fail: (err) => resolve({ enabled: false, message: String(err?.message || err || '授权请求失败') }),
            })
            return
        } catch (err) {
            resolve({ enabled: false, message: String(err?.message || err) })
            return
        }
        // #endif
        // #ifdef H5
        const bridge = getAndroidBridge()
        if (bridge && typeof bridge.requestReminderPermission === 'function') {
            let settled = false
            const done = (enabled, message) => {
                if (settled) return
                settled = true
                try { delete window.__movefitOnAndroidPermResult } catch (_e) {}
                resolve({ enabled: Boolean(enabled), message: String(message || '') })
            }
            window.__movefitOnAndroidPermResult = (enabled, message) => done(enabled, message)
            setTimeout(() => {
                const hasPerm = typeof bridge.hasReminderPermission === 'function' ? Boolean(bridge.hasReminderPermission()) : true
                done(hasPerm, hasPerm ? '已授权安卓后台闹钟与锁屏弹窗提醒' : '请在系统设置中允许 MoveFit 发送通知')
            }, 15000)
            try {
                bridge.requestReminderPermission()
            } catch (err) {
                done(false, String(err?.message || '权限请求失败'))
            }
            return
        }
        ensureWebPushSubscription(true)
            .then((r) => resolve({ enabled: Boolean(r.enabled), message: r.message || '' }))
            .catch((err) => resolve({ enabled: false, message: String(err?.message || '权限请求失败') }))
        return
        // #endif
        // #ifdef APP-PLUS
        resolve({ enabled: true, message: '已就绪本地定时通知' })
        // #endif
    })
}

// 预约系统后台倒计时提醒（鸿蒙原生后台代理 / iPhone PWA Cloudflare 远端定时 APNs 推送 / Android 本地通知）
export function scheduleBackgroundRestReminder(seconds, exerciseName = '') {
    const sec = Math.max(1, Math.round(Number(seconds) || 0))
    const title = 'MoveFit · 组间休息结束'
    const content = exerciseName
        ? `「${exerciseName}」休息时间到了，该继续下一组了！`
        : '休息时间到了，该继续下一组训练了！'

    return new Promise((resolve) => {
        // #ifdef APP-HARMONY
        try {
            hmScheduleReminder({
                seconds: sec,
                title,
                content,
                success: (res) => resolve({ ok: true, reminderId: res?.reminderId ?? 0 }),
                fail: (err) => resolve({ ok: false, error: String(err?.message || err || '') }),
            })
            return
        } catch (err) {
            resolve({ ok: false, error: String(err?.message || err) })
            return
        }
        // #endif

        // #ifdef APP-PLUS
        if (androidDelayTimer) clearTimeout(androidDelayTimer)
        androidDelayTimer = setTimeout(() => {
            try {
                if (typeof uni.createPushMessage === 'function') {
                    uni.createPushMessage({
                        title,
                        content,
                        sound: 'none',
                        cover: true,
                    })
                }
            } catch (_e) {}
        }, sec * 1000)
        resolve({ ok: true, reminderId: 1 })
        // #endif

        // #ifdef H5
        const bridge = getAndroidBridge()
        if (bridge && typeof bridge.scheduleRestReminder === 'function') {
            try {
                const ok = Boolean(bridge.scheduleRestReminder(sec, title, content))
                resolve({ ok, reminderId: ok ? 1 : 0, mode: 'android_native' })
            } catch (err) {
                resolve({ ok: false, error: String(err?.message || err) })
            }
            return
        }
        if (webDelayTimer) {
            clearTimeout(webDelayTimer)
            webDelayTimer = null
        }
        ;(async () => {
            const subState = cachedPushSub
                ? { enabled: true, sub: cachedPushSub }
                : await ensureWebPushSubscription(false)

            if (subState.sub) {
                try {
                    const resp = await fetch('/api/push/schedule', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        keepalive: true,
                        body: JSON.stringify({
                            clientId: getOrCreateClientId(),
                            subscription: subState.sub.toJSON(),
                            seconds: sec,
                            title,
                            body: content,
                            url: '/#/pages/workout/active',
                        }),
                    })
                    if (resp.ok) {
                        resolve({ ok: true, reminderId: 1, mode: 'webpush' })
                        return
                    }
                } catch (_e) {}
            }

            // 离线或未配置云端推送时的本地浏览器通知兜底
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                webDelayTimer = setTimeout(() => {
                    try {
                        new Notification(title, { body: content, icon: '/static/icons/icon_192.png' })
                    } catch (_e) {}
                }, sec * 1000)
                resolve({ ok: true, reminderId: 1, mode: 'local' })
                return
            }
            resolve({ ok: false, error: subState.message || '请先开启后台弹窗通知权限' })
        })()
        // #endif
    })
}

// 取消已预约的系统后台倒计时提醒（提前跳过、调整时间、或前台准点归零时调用）
export function cancelBackgroundRestReminder() {
    // #ifdef APP-HARMONY
    try {
        hmCancelReminder({})
    } catch (_e) {}
    // #endif
    if (androidDelayTimer) {
        clearTimeout(androidDelayTimer)
        androidDelayTimer = null
    }
    if (webDelayTimer) {
        clearTimeout(webDelayTimer)
        webDelayTimer = null
    }
    // #ifdef H5
    try {
        const bridge = getAndroidBridge()
        if (bridge && typeof bridge.cancelRestReminder === 'function') {
            bridge.cancelRestReminder()
            return
        }
        const clientId = getOrCreateClientId()
        fetch('/api/push/cancel', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            keepalive: true,
            body: JSON.stringify({ clientId }),
        }).catch(() => {})
    } catch (_e) {}
    // #endif
}

// iPhone 快捷指令联动系统原生时钟/灵动岛倒计时（地下室无网真闹钟兜底）
export function openIosShortcutTimer(seconds = 90) {
    const sec = Math.max(5, Math.round(Number(seconds) || 90))
    // #ifdef H5
    const shortcutName = encodeURIComponent('MoveFit休息计时')
    const url = `shortcuts://run-shortcut?name=${shortcutName}&input=text&text=${sec}`
    try {
        location.href = url
    } catch (_e) {}
    // #endif
}

export function isWebPwaEnv() {
    // #ifdef H5
    return !getAndroidBridge()
    // #endif
    // #ifndef H5
    return false
    // #endif
}

// 一键打开系统通知设置（供用户核查「允许通知 + 横幅 + 锁屏通知 + 无声纯震」）
export function openDeviceNotificationSettings() {
    // #ifdef APP-HARMONY
    try {
        hmOpenSettings({
            fail: () => {
                uni.showModal({
                    title: '请手动打开系统通知设置',
                    content: '前往手机「设置 → 通知和状态栏 → MoveFit」，打开「允许通知」「横幅通知」「锁屏通知」，即可在锁屏和刷抖音时纯震弹窗。',
                    showCancel: false,
                })
            },
        })
        return
    } catch (_e) {}
    // #endif

    // #ifdef H5
    const bridge = getAndroidBridge()
    if (bridge && typeof bridge.openNotificationSettings === 'function') {
        try {
            bridge.openNotificationSettings()
            return
        } catch (_e) {}
    }
    uni.showModal({
        title: 'iPhone / 浏览器纯震弹窗设置指南',
        content: '1) 请确保已通过 Safari「分享 → 添加到主屏幕」打开 MoveFit 并允许通知；\n2) 打开 iPhone 侧边静音拨片，或到「设置 → 通知 → MoveFit」保留横幅与锁屏、关闭声音，即可纯震动弹窗（注：iOS 网页推送如强制静默会连震动一起关闭，请通过系统通知开关控制声音）。',
        showCancel: false,
    })
    // #endif
}
