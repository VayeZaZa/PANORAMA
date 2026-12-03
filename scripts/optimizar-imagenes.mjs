/* Convierte las ilustraciones de sector (PNG grandes generados por diseño) a WebP con transparencia, más livianos.
   Usa Edge/Chrome sin ventana (lienzo del navegador), así no requiere instalar nada.
   Origen: diseno/sectores-png/<id>.png y diseno/sectores-png/chat/<id>.png  →  assets/sectores/<id>.webp y assets/sectores/chat/<id>.webp
   Uso: node scripts/optimizar-imagenes.mjs */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync, mkdtempSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'diseno', 'sectores-png'), OUT = join(ROOT, 'assets', 'sectores');
const BROWSERS = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'];
const exe = BROWSERS.find(existsSync);
if (!exe) throw new Error('No se encontró Edge ni Chrome');

const jobs = [];
for (const [dir, out, width] of [[SRC, OUT, 1152], [join(SRC, 'chat'), join(OUT, 'chat'), 1500]]) {
  if (!existsSync(dir)) continue;
  mkdirSync(out, { recursive: true });
  for (const f of readdirSync(dir).filter(f => f.endsWith('.png'))) jobs.push({ src: join(dir, f), dst: join(out, f.replace(/\.png$/, '.webp')), width });
}

const profile = mkdtempSync(join(tmpdir(), 'pp-img-'));
const port = 9340;
const browser = spawn(exe, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const wait = ms => new Promise(r => setTimeout(r, ms));
try {
  let targets;
  for (let t = 0; t < 40 && !targets; t++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await wait(250); } }
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => (ws.onopen = r));
  let id = 0; const pending = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data); if (pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
  const ev = expression => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })); });
  for (const j of jobs) {
    const data = 'data:image/png;base64,' + readFileSync(j.src).toString('base64');
    const r = await ev(`(async () => { const img = new Image(); img.src = ${JSON.stringify(data)}; await img.decode();
      const w = Math.min(${j.width}, img.naturalWidth), h = Math.round(img.naturalHeight * w / img.naturalWidth);
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
      x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, h); return c.toDataURL('image/webp', 0.86); })()`);
    const url = r.result?.result?.value;
    if (!url?.startsWith('data:image/webp')) throw new Error('No se pudo convertir ' + j.src);
    const buf = Buffer.from(url.split(',')[1], 'base64');
    writeFileSync(j.dst, buf);
    console.log(j.dst.replace(ROOT, '.'), Math.round(buf.length / 1024) + ' KB');
  }
  ws.close();
} finally {
  browser.kill(); await wait(600);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
