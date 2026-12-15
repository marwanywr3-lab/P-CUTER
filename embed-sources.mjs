// يضمّن ملفات المشروع النصية داخل src/project-files.js ليبني التطبيق ملف ZIP بنفسه
import { readFileSync, writeFileSync } from 'node:fs';

const files = [
  'index.html', 'package.json', 'README.md', '.gitignore',
  'src/App.js', 'src/styles.css',
  'scripts/copy-vendor.mjs', 'scripts/embed-sources.mjs',
];
const map = {};
for (const f of files) map[f] = readFileSync(f, 'utf8');
writeFileSync('src/project-files.js', 'window.__PROJECT_FILES__ = ' + JSON.stringify(map) + ';\n');
console.log(`✓ embedded ${files.length} files`);
