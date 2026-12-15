// ينسخ المكتبات من node_modules إلى vendor/ (شغّل: npm install && npm run setup)
import { mkdirSync, copyFileSync } from 'node:fs';

const map = [
  ['node_modules/pdf-lib/dist/pdf-lib.min.js', 'vendor/pdf-lib.min.js'],
  ['node_modules/pdfjs-dist/build/pdf.min.js', 'vendor/pdf.min.js'],
  ['node_modules/pdfjs-dist/build/pdf.worker.min.js', 'vendor/pdf.worker.min.js'],
  ['node_modules/jszip/dist/jszip.min.js', 'vendor/jszip.min.js'],
  ['node_modules/file-saver/dist/FileSaver.min.js', 'vendor/FileSaver.min.js'],
];
mkdirSync('vendor', { recursive: true });
for (const [from, to] of map) {
  copyFileSync(from, to);
  console.log('✓', to);
}
