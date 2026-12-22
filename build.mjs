// รวมทุกอย่าง (โค้ด + CSS + ฟอนต์) เป็น HTML ไฟล์เดียว เปิดได้เลยไม่ต้องต่อเน็ต
import { build } from 'esbuild';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(root, 'veggie-island.html');
const b64 = (p) => fs.readFileSync(p).toString('base64');
const RANGE = {
  thai: 'U+02D7,U+0303,U+0331,U+0E01-0E5B,U+200C-200D,U+25CC',
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
};
const FONTS = [
  ['Mitr', 'mitr', 400],
  ['Mitr', 'mitr', 500],
  ['Mitr', 'mitr', 600],
  ['Mali', 'mali', 600],
  ['Mali', 'mali', 700],
];

function fontCss() {
  let s = '';
  for (const [fam, pkg, w] of FONTS)
    for (const sub of ['thai', 'latin']) {
      const f = path.join(root, `node_modules/@fontsource/${pkg}/files/${pkg}-${sub}-${w}-normal.woff2`);
      if (fs.existsSync(f))
        s += `@font-face{font-family:'${fam}';font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${b64(f)}) format('woff2');unicode-range:${RANGE[sub]}}\n`;
    }
  return s;
}

export async function make({ entry = 'src/main.js', out = OUT, minify = true } = {}) {
  const js = await build({
    entryPoints: [path.join(root, entry)],
    bundle: true,
    minify,
    format: 'iife',
    target: 'es2022',
    write: false,
    logLevel: 'warning',
    legalComments: 'eof',
    loader: { '.svg': 'text' },
  });
  const css = fs.readFileSync(path.join(root, 'src/ui/style.css'), 'utf8');
  const html = fs
    .readFileSync(path.join(root, 'src/index.html'), 'utf8')
    .replace('/*__CSS__*/', () => fontCss() + css)
    .replace('/*__JS__*/', () => js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
  fs.writeFileSync(out, html);
  console.log(`สร้างแล้ว ${path.relative(root, out)}  ${(html.length / 1024 / 1024).toFixed(2)} MB`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (k) => {
    const i = process.argv.indexOf(k);
    return i > 0 ? process.argv[i + 1] : undefined;
  };
  const minify = !process.argv.includes('--dev');
  await make({ entry: arg('--entry'), out: arg('--out'), minify });
  if (process.argv.includes('--serve')) {
    const port = +process.env.PORT || 5173;
    const newest = () => Math.max(...fs.readdirSync(path.join(root, 'src'), { recursive: true }).map((f) => fs.statSync(path.join(root, 'src', f)).mtimeMs));
    let built = newest();
    http
      .createServer(async (q, r) => {
        if (!['/', '/index.html', '/veggie-island.html'].includes(q.url.split('?')[0])) {
          r.statusCode = 404;
          return r.end();
        }
        // แก้โค้ดแล้วรีเฟรชหน้าเว็บได้เลย: ประกอบไฟล์ใหม่เมื่อ src เปลี่ยน
        const t = newest();
        if (t > built) {
          built = t;
          await make({ minify }).catch((e) => console.error(e.message));
        }
        r.setHeader('content-type', 'text/html; charset=utf-8');
        r.setHeader('cache-control', 'no-store');
        r.end(fs.readFileSync(OUT));
      })
      .listen(port, '0.0.0.0', () => console.log('เปิดที่พอร์ต ' + port));
  }
}
