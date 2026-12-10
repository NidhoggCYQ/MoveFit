// 三端通用人体肌肉 SVG 渲染器（零 DOM 依赖，直接生成 data:image/svg+xml 给 <image>）
// 兼容 HarmonyOS NEXT / Android / iOS / H5
import { FRONT_MUSCLES, BACK_MUSCLES } from './bodyMusclesData.js'

const NON_MUSCLE_IDS = new Set([
    'head', 'face', 'head-back', 'knee-left', 'knee-right',
    'knee-back-left', 'knee-back-right', 'elbow-left', 'elbow-right',
    'hand-left', 'hand-right', 'hand-back-left', 'hand-back-right',
    'foot-left', 'foot-right', 'foot-back-left', 'foot-back-right'
])

/**
 * 4 档暖色发力热力色阶（低 → 高）
 * @param {number} intensity 0-10
 * @param {boolean} dark 是否黑金深色模式
 */
export function getHeatColor(intensity, dark = true) {
    if (!intensity || intensity <= 0) {
        return dark ? '#2A3140' : '#DCE3EE'
    }
    if (intensity <= 3) return '#FDE047'
    if (intensity <= 5) return '#F59E0B'
    if (intensity <= 7) return '#F97316'
    return '#EF4444'
}

/**
 * 构建正/背面人体肌肉 SVG 字符串
 * @param {'FRONT'|'BACK'} view
 * @param {Record<string, number>} intensityMap 肌肉 ID -> 0..10 强度
 * @param {boolean} dark
 */
export function buildMuscleSvg(view = 'FRONT', intensityMap = {}, dark = true) {
    const isFront = view === 'FRONT'
    const list = isFront ? FRONT_MUSCLES : BACK_MUSCLES
    const viewBox = isFront ? '0 0 35 93' : '37 0 35 93'
    const strokeColor = dark ? '#0B0D11' : '#FFFFFF'
    const bodyBase = dark ? '#202633' : '#CBD5E1'

    const paths = list.map((m) => {
        const val = intensityMap[m.id] || 0
        const fill = val > 0
            ? getHeatColor(val, dark)
            : (NON_MUSCLE_IDS.has(m.id) ? bodyBase : (dark ? '#2E3646' : '#DDE4EF'))
        const opacity = val > 0 ? '0.96' : '0.92'
        return `<path d="${m.d}" fill="${fill}" fill-opacity="${opacity}" stroke="${strokeColor}" stroke-width="0.28" stroke-linejoin="round"/>`
    }).join('')

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="140" height="372">${paths}</svg>`
}

/**
 * 转为三端 <image :src="..." /> 可直接渲染的 Data URI
 */
export function buildMuscleSvgDataUri(view = 'FRONT', intensityMap = {}, dark = true) {
    const svg = buildMuscleSvg(view, intensityMap, dark)
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}

/**
 * 快捷构造单动作发力映射（主发力 9，协同肌 5）
 */
export function buildExerciseIntensity(primaryIds = [], secondaryIds = []) {
    const map = {}
    secondaryIds.forEach((id) => { map[id] = 5 })
    primaryIds.forEach((id) => { map[id] = 9 })
    return map
}
