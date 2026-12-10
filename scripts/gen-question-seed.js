// src/content/questions.ts içindeki soru havuzundan supabase/seed.sql üretir.
// Kullanım: node scripts/gen-question-seed.js
// Sorular "draft" olarak girer; ilahiyatçı onayından sonra review_status = 'approved' yapılmalı.
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const src = fs.readFileSync(path.join(__dirname, '../src/content/questions.ts'), 'utf8');
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const mod = { exports: {} };
new Function('module', 'exports', 'require', js)(mod, mod.exports, require);
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";

const rows = mod.exports.QUESTIONS.map((x) =>
  `  (${q('q' + String(x.id).padStart(2, '0'))}, ${q(x.category)}, ${q(x.text)}, ${q(JSON.stringify(x.choices))}::jsonb, ${x.correct}, ${q(x.explanation)}, ${q(x.source)}, 'draft')`,
);
const sql = `-- Otomatik üretildi: node scripts/gen-question-seed.js (elle düzenlemeyin)
-- Sorular "draft" girer. Yarışmaya yalnızca review_status = 'approved' sorular alınır.
insert into public.questions (code, category, text, choices, correct_index, explanation, source_ref, review_status)
values
${rows.join(',\n')}
on conflict (code) do update set
  category = excluded.category, text = excluded.text, choices = excluded.choices,
  correct_index = excluded.correct_index, explanation = excluded.explanation, source_ref = excluded.source_ref;
`;
fs.writeFileSync(path.join(__dirname, '../supabase/seed.sql'), sql);
console.log(`${rows.length} soru yazıldı`);
