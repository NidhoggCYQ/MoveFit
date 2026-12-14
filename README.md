<div align="center">
  <img src="app/static/logo.png" alt="MoveFit Logo" width="120" height="120" style="border-radius: 24px;" />
  <h1>MoveFit</h1>
  <p><strong>旗舰黑金跨平台离线健身训练应用 · 1002 个全量动作 &amp; 601 份 3D 动图 · 360° 3D 肌肉热力图 · AI 识餐</strong></p>
  <p>
    <a href="https://movefit.cyqapp.top"><img src="https://img.shields.io/badge/iOS%20PWA-%E5%9C%A8%E7%BA%BF%E7%9B%B4%E8%BF%9E%E4%BD%93%E9%AA%8C-D4AF37?style=for-the-badge" alt="iOS PWA" /></a>
    <a href="https://github.com/NidhoggCYQ/MoveFit/releases/latest"><img src="https://img.shields.io/badge/Android%20APK-v0.4.0%20%E7%9B%B4%E6%8E%A5%E4%B8%8B%E8%BD%BD-1E2430?style=for-the-badge&logo=android&logoColor=D4AF37" alt="Android APK" /></a>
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
前往右侧 [**Releases (`v0.4.0`)**](https://github.com/NidhoggCYQ/MoveFit/releases/latest) 直接下载 **`MoveFit-v0.4.0-android.apk`**（约 60 MB，另附 `.zip` 压缩包方便微信转发）：

- **100% 离线内置**全部 1002 个动作、601 份 3D 动态 WebP 与 360° 3D 肌肉网格模型，装完无网秒开、不耗流量；
- 内置 Android 原生 `AlarmManager.setAlarmClock` 精确后台闹钟与 `USAGE_ALARM` 纯震动静音通道（零响铃声不扰人），锁屏/切微信/刷短视频照样准点弹窗震动；
- 兼容 `v0.3.0` 同签名原地覆盖升级，历史记录无缝保留；首次使用进入底部 **「我的」→ 授权后台弹窗通知**，点「5 秒后台闹钟测试」即可验收。

---

### 📱 华为纯血鸿蒙 NEXT（HarmonyOS 5 / 6）
- **零门槛立即用**：华为浏览器打开 `https://movefit.cyqapp.top` → 添加至桌面；
- **原生满血版（含鸿蒙系统 `reminderAgentManager` 后台锁屏闹钟与 `alarm` 级强震动）**：参考下方 [鸿蒙本地编译指南](#1-harmonyos-next纯血鸿蒙-5--6编译运行)，使用 HBuilderX + DevEco 签名安装到真机即可。

> 更多全阵营分发与数据迁移说明详见 [docs/分享与安装指南.md](docs/分享与安装指南.md)。

---

## ✨ 核心特性（v0.4.0）

- **全量 8 大部位 1002 个离线动作 + 601 份 3D 动态 WebP**
  - 覆盖 **胸（153）、背（184）、腿（181）、肩（149）、手臂（136）、核心（94）、臀部（69）、有氧（36）**，完整补齐主流商用健身房动作（绳索面拉、哑铃阿诺德推举、龙门架夹胸、悍马机、直臂下压、史密斯/哈克深蹲、保加利亚分腿蹲、提踵、农夫行走等）；
  - 有氧全面覆盖 **跑步机跑步、跑步机爬坡走、爬坡机 / 登山机（StairMaster）、椭圆机、动感单车、划船机、滑雪机、战绳、跳绳、波比跳** 等，并融入每日力量分化支持每周有氧目标打卡；
  - 支持 **中文名 + 俗称别名 + 全拼 + 首字母秒搜**（如输入 `glwt` 秒搜杠铃卧推、`ml` 秒搜面拉、`ppj` 秒搜爬坡机）。
- **首页四大分化卡片 + 每日体重 + 防忘点完成**
  - 首页主打 **练胸（胸）/ 练背（背）/ 练肩（肩）/ 练腿（腿）** 四大标志卡片，支持将有氧直接融入每日计划；
  - 首页内置 **每日体重快捷记录（精确至 0.01 kg）** 与趋势追踪，联动计算蛋白质 / 碳水 / 脂肪 / 热量每日营养目标；
  - 内置 **长时间无操作自动结束训练** 机制（超时自动校准至最后完成组 + 2 分钟结算，0 组静默丢弃），彻底杜绝忘点完成导致时长异常。
- **360° 全身 3D 肌肉热力图 + AI 短板分析**
  - 基于解剖级 3D 人体肌群模型，离线渲染可 **360° 自由旋转、双指缩放、部位点击透视** 的全身肌肉视图；
  - 支持切换 **本周 / 本月 / 全部** 周期，按有效训练组数与容量动态呈现由暗灰到炙红的热力梯度，直观查看已练部位与薄弱盲区，并支持一键触发 AI 弱项诊断与补强建议。
- **国内 AI 拍照识餐 &amp; 专属计划定制（BYOK 零中转）**
  - 支持接入 **阿里云百炼（通义千问 Qwen4 / Qwen3.8 / DeepSeek-V4）** 与 **DeepSeek 官方** 最新主力及轻快模型梯队；
  - API Key 仅存储在本地设备并直连厂商官方接口，支持 **拍照/选图识别早中晚餐宏量营养素**，以及结合身高、体重、体脂目标与器械条件一键生成/微调周训练计划。
- **三端纯震动静音（零响铃）后台锁屏提醒**
  - **HarmonyOS NEXT**：独立 UTS 原生插件 [`app/uni_modules/movefit-reminder`](app/uni_modules/movefit-reminder)，接入 `backgroundTaskManager` 短时保活 + `reminderAgentManager` 静音音频绑定 + `alarm` 级三段强震动；
  - **Android 原生 APK**：独立 Kotlin 原生壳 [`android-apk/`](android-apk)，接入 `AlarmManager.setAlarmClock` + `FullScreenIntent` 锁屏弹窗 + 独立纯震动静音通知通道（`USAGE_ALARM` 三段强震）；
  - **iPhone PWA**：零第三方依赖的 Cloudflare Workers + SQLite Durable Object Alarm 定时后端 [`cloudflare-pwa/`](cloudflare-pwa)，纯 Web Crypto API 实现 RFC 8291 (`aes128gcm`) + RFC 8292 (`ES256` VAPID) 推送至苹果 APNs。
- **黑金旗舰视觉 &amp; 完整本地隐私闭环**
  - 曜石黑 `#07090D` + 流光香槟金 `#D4AF37` 暗黑设计，防启动白屏；
  - 数据 100% 存储在设备本地，支持 **「我的 → 导出/导入 JSON 备份」** 跨鸿蒙/安卓/苹果无缝换机。

---

## 🏗️ 仓库目录结构

```text
MoveFit/
├── app/                          # uni-app (Vue 3) 跨端核心前端与全量离线动作资产
│   ├── data/exercises.json       # 8 大部位 1002 个动作（含中文、别名、肌群 ID 与拼音检索）
│   ├── static/anims/             # 601+ 份去重 360×360 3D 动态 WebP
│   ├── static/thumbs/            # 动作缩略图
│   ├── static/muscle3d/          # 360° 3D 肌肉热力图离线网格模型与视图
│   ├── pages/                    # 首页、训练、饮食、3D 肌肉、AI 设置、动作库、计划、历史、统计、我的
│   ├── uni_modules/movefit-reminder/  # HarmonyOS NEXT 原生后台纯震闹钟与能力 UTS 插件
│   └── harmony-configs/          # 纯血鸿蒙图标、静音提醒音频、暗黑启动色与权限配置
├── android-apk/                  # Android 原生 Kotlin 壳工程（WebViewAssetLoader + 纯震 AlarmManager）
├── cloudflare-pwa/               # Cloudflare Workers + SQLite Durable Object Web Push 后端
├── tools/                        # 动作库扩充、3D 网格烘焙、WebP 优化与拼音增强脚本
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
- 360° 全身 3D 肌肉解剖网格资产（[`app/static/muscle3d/`](app/static/muscle3d/)）衍生自开源模型 **Heatsy Body Model**（DDDEV LTD, 2026，源自 **Z-Anatomy** 与 **BodyParts3D**），遵循 [**CC BY-SA 4.0**](https://creativecommons.org/licenses/by-sa/4.0/) 许可协议，完整署名与变更声明见 [`app/static/muscle3d/ATTRIBUTION.txt`](app/static/muscle3d/ATTRIBUTION.txt)。
- 本项目其余源码基于 [**MIT License**](LICENSE) 开源，欢迎 Star、Fork 与二次开发！
