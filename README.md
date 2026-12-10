<div align="center">
  <img src="app/static/logo.png" alt="MoveFit Logo" width="120" height="120" style="border-radius: 24px;" />
  <h1>MoveFit</h1>
  <p><strong>旗舰黑金跨平台离线健身训练应用 · 891 个全量动作 &amp; 510 份 3D 动态指导</strong></p>
  <p>
    <a href="https://movefit.cyqapp.top"><img src="https://img.shields.io/badge/iOS%20PWA-%E5%9C%A8%E7%BA%BF%E7%9B%B4%E8%BF%9E%E4%BD%93%E9%AA%8C-D4AF37?style=for-the-badge" alt="iOS PWA" /></a>
    <a href="https://github.com/NidhoggCYQ/MoveFit/releases/latest"><img src="https://img.shields.io/badge/Android%20APK-v0.3.0%20%E7%9B%B4%E6%8E%A5%E4%B8%8B%E8%BD%BD-1E2430?style=for-the-badge&logo=android&logoColor=D4AF37" alt="Android APK" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-07090D?style=for-the-badge" alt="MIT License" /></a>
  </p>
  <p>支持 <strong>HarmonyOS NEXT（纯血鸿蒙 5/6）</strong> · <strong>Android / 鸿蒙 4.x</strong> · <strong>iPhone（iOS 16.4+ PWA）</strong></p>
  <p>零注册登录 · 零广告追踪 · 数据 100% 本地私密存储 · 支持 JSON 一键迁移备份</p>
</div>

---

## 🚀 立即下载与安装使用

### 🍎 iPhone（iOS 16.4+）—— 免审核 30 秒装到桌面（支持锁屏弹窗）
直接用 **iPhone 自带 Safari 浏览器**打开（请勿仅在微信内置浏览器中使用）：

👉 **https://movefit.cyqapp.top**

1. 点击 Safari 底部中间的 **「分享（方框向上箭头）」→「添加到主屏幕」→「添加」**，桌面即出现黑金 **MoveFit** 图标；
2. **从桌面刚刚添加的图标打开 MoveFit**，进入底部 **「我的」→ 开启后台弹窗通知 → 允许**；
3. 点击 **「5 秒后台弹窗测试」** 并立刻锁屏或切回其他 App，5 秒后即可收到苹果系统级推送通知横幅与震动提醒；
4. 健身房地下室无信号时，组间休息卡片内还内置了 **「同步启动 iPhone 灵动岛系统闹钟」** 无网兜底入口。

---

### 🤖 Android 手机 &amp; 华为鸿蒙 4.2 及以下 —— 直接下载离线安装包
前往右侧 [**Releases (`v0.3.0`)**](https://github.com/NidhoggCYQ/MoveFit/releases/latest) 直接下载 **`MoveFit-v0.3.0-android.apk`**（约 51 MB）：

- **100% 离线内置**全部 891 个动作与 510 份 3D 动态 WebP，装完无网秒开、不耗流量；
- 内置 Android 原生 `AlarmManager.setAlarmClock` 精确后台闹钟与 `VibrationEffect` 三段强震动，锁屏/切微信照样准点弹窗提醒；
- 安装后首次进入底部 **「我的」→ 授权后台弹窗通知**，点「5 秒后台闹钟测试」即可验收集成闹钟体验。

---

### 📱 华为纯血鸿蒙 NEXT（HarmonyOS 5 / 6）
- **零门槛立即用**：华为浏览器打开 `https://movefit.cyqapp.top` → 添加至桌面；
- **原生满血版（含鸿蒙系统 `reminderAgentManager` 后台锁屏闹钟与 `alarm` 级强震动）**：参考下方 [鸿蒙本地编译指南](#1-harmonyos-next纯血鸿蒙-5--6编译运行)，使用 HBuilderX + DevEco 签名安装到真机即可。

> 更多全阵营分发与数据迁移说明详见 [docs/分享与安装指南.md](docs/分享与安装指南.md)。

---

## ✨ 核心特性

- **全量 8 大部位 891 个离线动作 + 510 份 3D 动态 WebP**
  - 覆盖 **胸（143）、背（167）、腿（160）、肩（137）、手臂（120）、核心（80）、臀部（55）、有氧（29）**；
  - 有氧全面覆盖 **跑步机跑步、跑步机爬坡走、爬坡机 / 登山机（StairMaster）、椭圆机、动感单车、划船机、滑雪机、战绳、跳绳、波比跳** 等，支持专属「坡度/档位 + 分钟」打卡与时长 PR 统计；
  - 支持 **中文名 + 全拼 + 首字母秒搜**（如输入 `glwt` 秒搜杠铃卧推、`pbj` 秒搜跑步机、`ppj` 秒搜爬坡机）。
- **三端原生级组间休息后台弹窗 &amp; 强震动提醒**
  - **HarmonyOS NEXT**：独立 UTS 原生插件 [`app/uni_modules/movefit-reminder`](app/uni_modules/movefit-reminder)，接入 `@kit.BackgroundTasksKit`（`reminderAgentManager`）、`@kit.NotificationKit` 与 `@kit.SensorServiceKit`；
  - **Android 原生 APK**：独立 Kotlin 原生壳 [`android-apk/`](android-apk)，接入 `AlarmManager.setAlarmClock` + `FullScreenIntent` 锁屏弹窗 + `AudioAttributes.USAGE_ALARM` 三段强震；
  - **iPhone PWA**：零第三方依赖的 Cloudflare Workers + SQLite Durable Object Alarm 定时后端 [`cloudflare-pwa/`](cloudflare-pwa)，纯 Web Crypto API 实现 RFC 8291 (`aes128gcm`) + RFC 8292 (`ES256` VAPID) 推送至苹果 APNs。
- **黑金旗舰视觉 &amp; 完整训练闭环**
  - 曜石黑 `#07090D` + 流光香槟金 `#D4AF37` 暗黑设计，防启动白屏；
  - 内置 5 套经典分化模板、自由编辑计划、实时训练打卡（重量/次数/RPE/自动 PR 徽章）、训练日历与容量趋势统计、人体前/背面 SVG 肌群热力图；
  - 数据 100% 存储在设备本地，支持 **「我的 → 导出/导入 JSON 备份」** 跨鸿蒙/安卓/苹果无缝换机。

---

## 🏗️ 仓库目录结构

```text
MoveFit/
├── app/                          # uni-app (Vue 3) 跨端核心前端与全量离线动作资产
│   ├── data/exercises.json       # 8 大部位 891 个动作（含中文、肌群 ID 与拼音检索）
│   ├── static/anims/             # 510 份去重 360×360 3D 动态 WebP
│   ├── static/thumbs/            # 510 张 180px 动作缩略图
│   ├── pages/                    # 首页、训练打卡、动作库、计划、历史、统计、我的
│   ├── uni_modules/movefit-reminder/  # HarmonyOS NEXT 原生后台闹钟与强震 UTS 插件
│   └── harmony-configs/          # 纯血鸿蒙图标、暗黑启动色与权限配置
├── android-apk/                  # Android 原生 Kotlin 壳工程（WebViewAssetLoader + AlarmManager）
├── cloudflare-pwa/               # Cloudflare Workers + SQLite Durable Object Web Push 后端
├── tools/                        # 动作库扩充、3D 动图转 WebP 与拼音增强脚本
└── docs/                         # 分享安装指南与设计文档
```

---

## 🛠️ 开发者构建与自部署指南

### 1. HarmonyOS NEXT（纯血鸿蒙 5 / 6）编译运行
1. 安装 **HBuilderX（5.38+）** 与 **DevEco Studio / HarmonyOS SDK**；
2. 用 HBuilderX 打开 `app/` 目录，在 `app/harmony-configs/build-profile.json5` 配置你自己的鸿蒙调试/发布签名；
3. 连接鸿蒙真机，点击 **运行 → 运行到手机或模拟器 → 运行到鸿蒙设备** 即可安装原生版。

### 2. Android 原生 APK 本地编译
1. 准备 **JDK 17/21**、**Android SDK（API 35）** 与 **Gradle 8.11+**；
2. 将 `app/` 打包为生产 H5 静态资源输出至 `android-apk/app/src/main/assets/web/`；
3. 在 `android-apk/local.properties` 配置你的 `sdk.dir`，如需正式签名可创建 `android-apk/keystore.properties`（已在 `.gitignore` 中忽略）；
4. 在 `android-apk/` 目录下运行：
   ```bash
   gradle assembleRelease
   ```
   产物输出位于 `android-apk/app/build/outputs/apk/release/app-release.apk`。

### 3. Cloudflare Workers iOS PWA + 定时 Web Push 自部署（免费套餐可用）
1. 将 `app/` 构建出的生产 H5 静态包（含 `manifest.webmanifest` 与 `sw.js`）输出至 `cloudflare-pwa/dist-assets/`；
2. 按需修改 [`cloudflare-pwa/wrangler.jsonc`](cloudflare-pwa/wrangler.jsonc) 中的 `routes`（填入你的自定义域名或直接删除该字段以使用免费 `*.workers.dev`）；
3. 进入 `cloudflare-pwa/` 安装依赖并部署：
   ```bash
   cd cloudflare-pwa
   npm install
   npx wrangler login
   npx wrangler deploy
   ```
4. 生成一组 P-256 ECDSA VAPID 密钥对写入本地 `.secrets.json`（格式 `{"VAPID_PUBLIC_KEY":"...","VAPID_PRIVATE_JWK":"..."}`，切勿提交至 Git），运行：
   ```bash
   npx wrangler secret bulk .secrets.json
   ```
5. 运行 `npm run test:crypto` 可在本地校验 RFC 8291/8292 Web Push 端到端加解密逻辑。

---

## 🙏 开源致谢 &amp; 许可协议

- 动作库结构与 3D 示范参考了开源健身数据集社区资源（`ExerciseGymGifsDB`、`exercises-dataset`、`gym-exercise-guide`），在此致谢各位开源贡献者。
- 本项目源码基于 [**MIT License**](LICENSE) 开源，欢迎 Star、Fork 与二次开发！
