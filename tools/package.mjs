// Builds one self-contained HTML file that opens directly from disk.
import { build } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const result = await build({
  root,
  logLevel: 'warn',
  build: {
    write: false,
    outDir: 'dist-single',
    cssCodeSplit: false,
    modulePreload: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    chunkSizeWarningLimit: 3000,
    rolldownOptions: {
      input: path.join(root, 'src/main.ts'),
      output: { format: 'iife', codeSplitting: false },
    },
  },
});
const outputs = (Array.isArray(result) ? result : [result]).flatMap(r => r.output);
const scripts = outputs.filter(o => o.type === 'chunk');
if (scripts.length !== 1) throw new Error('Expected one script, got ' + scripts.length);
const css = outputs.filter(o => o.type === 'asset' && o.fileName.endsWith('.css')).map(o => String(o.source)).join('\n');
const extra = outputs.filter(o => o.type === 'asset' && !o.fileName.endsWith('.css'));
if (extra.length) throw new Error('Unexpected external assets: ' + extra.map(o => o.fileName).join(', '));
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const js = scripts[0].code.replace(/<\/script/gi, '<\\/script');
html = html.replace('<script type="module" src="/src/main.ts"></script>', '');
html = html.replace('</head>', () => '<style>' + css.replace(/<\/style/gi, '<\\/style') + '</style>\n</head>');
html = html.replace('</body>', () => '<script>' + js + '</script>\n</body>');
fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
fs.writeFileSync(path.join(root, 'play.html'), html);
fs.writeFileSync(path.join(root, 'docs/index.html'), html);
console.log('Wrote play.html and docs/index.html (' + Buffer.byteLength(html) + ' bytes)');
