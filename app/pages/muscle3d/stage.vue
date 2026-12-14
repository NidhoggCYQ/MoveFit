<template>
    <web-view v-if="viewerUrl" :src="viewerUrl" />
</template>

<script setup>
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { getMuscleHeatmapStats, getPlanMuscleHeatmapStats } from '../../services/workoutService.js'
import { build3DMuscleReport } from '../../utils/muscle3dMap.js'

const viewerUrl = ref('')

function buildCompactPayload(mode) {
    const datasets = {
        week_actual: pack('本周实绩', getMuscleHeatmapStats('week'), 'week'),
        month_actual: pack('本月实绩', getMuscleHeatmapStats('month'), 'month'),
        week_plan: pack('每周计划', getPlanMuscleHeatmapStats('week'), 'week'),
        month_plan: pack('每月计划', getPlanMuscleHeatmapStats('month'), 'month'),
    }
    return {
        standalone: true,
        activeMode: mode || 'week_actual',
        datasets,
    }
}

function pack(label, rawStats, period) {
    const r = build3DMuscleReport(rawStats.muscleSets || {}, period)
    return {
        summary: `${label} · 已覆盖 ${r.trainedCount}/${r.totalZones} 块肌群 · ${rawStats.totalSets || 0} 组`,
        compactHeat: r.compactHeat,
        zones: r.zones.map((z) => ({
            key: z.key,
            name: z.name,
            sets: z.sets,
            targetSets: z.targetSets,
            pct: z.pct,
            levelLabel: z.levelLabel,
        })),
    }
}

onLoad((options) => {
    const mode = options?.mode || 'week_actual'
    const payload = buildCompactPayload(mode)
    const encoded = encodeURIComponent(JSON.stringify(payload))
    viewerUrl.value = `/static/muscle3d/viewer.html#payload=${encoded}`
})
</script>
