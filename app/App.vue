<script>
import { checkAndAutoFinishWorkout } from './services/workoutService.js'
import { storageRepo } from './repositories/storageRepo.js'
import { LOCAL_PERSONAL_SEED } from './data/localPersonalSeed.js'

const SEED_FLAG_KEY = 'movefit_v1_personal_seed_v040'

function applyLocalPersonalSeedOnce() {
    if (!LOCAL_PERSONAL_SEED) return
    try {
        if (uni.getStorageSync(SEED_FLAG_KEY)) return
        storageRepo.importBackupJson(JSON.stringify(LOCAL_PERSONAL_SEED))
        uni.setStorageSync(SEED_FLAG_KEY, '1')
        console.log('[MoveFit] 已一次性应用本机私有专属训练与饮食方案')
    } catch (e) {
        console.warn('[MoveFit] 应用本机私有方案失败:', e)
    }
}

export default {
    onLaunch() {
        console.log('[MoveFit] v0.4.0 旗舰黑金版启动')
        applyLocalPersonalSeedOnce()
        try {
            checkAndAutoFinishWorkout()
        } catch (_e) {}
    },
    onShow() {
        try {
            checkAndAutoFinishWorkout()
        } catch (_e) {}
    },
    onHide() {},
}
</script>

<style lang="scss">
page {
    background-color: $mf-bg;
    color: $mf-text;
    font-family: -apple-system, BlinkMacSystemFont, "HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif;
}
view, text, scroll-view, button, input, textarea {
    box-sizing: border-box;
}
</style>
