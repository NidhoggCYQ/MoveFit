// 使用 pinyin-pro 为 app/data/exercises.json 预计算全部动作（含 aliases 俗称别名）的全拼与拼音首字母
// App 运行期零依赖、零计算延迟，鸿蒙 / 安卓 / iOS 三端通用
const fs = require('fs');
const { pinyin } = require('C:/Users/asus/.gemini/antigravity/brain/1ce56719-36ef-4e93-9231-e937bfa1bb38/scratch/pinyin_tool/node_modules/pinyin-pro');

const jsonPath = 'E:/USERS/Desktop/MoveFit/app/data/exercises.json';
const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

function toPinyinPair(text) {
    if (!text) return '';
    const full = pinyin(text, { toneType: 'none', type: 'array' }).join('').toLowerCase().replace(/[^a-z0-9]/g, '');
    const first = pinyin(text, { pattern: 'first', toneType: 'none', type: 'array' }).join('').toLowerCase().replace(/[^a-z0-9]/g, '');
    return `${first} ${full}`.trim();
}

for (const ex of data.exercises) {
    const parts = [toPinyinPair(ex.name)];
    if (Array.isArray(ex.aliases)) {
        for (const al of ex.aliases) {
            const p = toPinyinPair(al);
            if (p && !parts.includes(p)) parts.push(p);
        }
    }
    ex.pinyin = parts.filter(Boolean).join(' ');
}

fs.writeFileSync(jsonPath, JSON.stringify(data), 'utf8');
console.log('Enriched pinyin (+aliases) for', data.exercises.length, 'exercises. Size:', (fs.statSync(jsonPath).size / 1024).toFixed(1), 'KB');
console.log('Sample ex_070:', data.exercises.find(e => e.id === 'ex_070')?.name, '=>', data.exercises.find(e => e.id === 'ex_070')?.aliases, '|', data.exercises.find(e => e.id === 'ex_070')?.pinyin);
console.log('Sample last:', data.exercises[data.exercises.length - 1]?.id, data.exercises[data.exercises.length - 1]?.name);
