const fs = require('fs');
let s = fs.readFileSync('yapayzeka.js', 'utf8');
if (s.includes('askExtra')) { console.log('Zaten yamalı.'); process.exit(); }
let fail = 0;
const rep = (a, b) => { if (!s.includes(a)) { console.log('BULUNAMADI:', a.slice(0, 70)); fail++; return; } s = s.replace(a, () => b); };
const extra = fs.readFileSync('/tmp/extra.txt', 'utf8');
rep("async function ask(list, level) {", extra + "async function ask(list, level) {");
rep("  for (const model of MODELS) {\n    for (const thinking", "  for (const model of MODELS) {\n    if ((bad.get('g:' + model) || 0) > Date.now()) continue;\n    for (const thinking");
rep("        console.error('[YAPAYZEKA]', e.message);\n        if (e.status === 400 && thinking) continue;", "        console.error('[YAPAYZEKA]', e.message);\n        if (e.status === 429) bad.set('g:' + model, Date.now() + 300000);\n        if (e.status === 400 && thinking) continue;");
rep("  }\n  return '';\n}\n\nconst clean", "  }\n  return await askExtra(list, level);\n}\n\nconst clean");
if (fail) { console.log('HATA: dosya değişmedi.'); process.exit(1); }
fs.writeFileSync('yapayzeka.js', s);
console.log('Yama uygulandı.');
