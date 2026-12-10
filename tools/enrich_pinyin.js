// 使用 scratch 中的 pinyin-pro 为 app/static/data/exercises.json 预计算全部 607 个动作的全拼和拼音首字母
// App 运行期零依赖、零计算延迟，鸿蒙 / 安卓 / iOS 三端通用
const fs = require('fs');
const path = require('path');
const { pinyin } = require('C:/Users/asus/.gemini/antigravity/brain/1ce56719-36ef-4e93-9231-e937bfa1bb38/scratch/pinyin_tool/node_modules/pinyin-pro');

const jsonPath = 'E:/USERS/Desktop/MoveFit/app/data/exercises.json';
const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

for (const ex of data.exercises) {
    const full = pinyin(ex.name, { toneType: 'none', type: 'array' }).join('').toLowerCase().replace(/[^a-z0-9]/g, '');
    const first = pinyin(ex.name, { pattern: 'first', toneType: 'none', type: 'array' }).join('').toLowerCase().replace(/[^a-z0-9]/g, '');
    ex.pinyin = `${first} ${full}`;
}

fs.writeFileSync(jsonPath, JSON.stringify(data), 'utf8');
console.log('Enriched pinyin for', data.exercises.length, 'exercises. Size:', (fs.statSync(jsonPath).size / 1024).toFixed(1), 'KB');
console.log('Samples:', data.exercises.slice(0, 5).map(e => `${e.name} => ${e.pinyin}`));
