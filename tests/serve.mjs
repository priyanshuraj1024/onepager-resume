import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
export const playwright = () => { try { return require('playwright') } catch { return require('/opt/node-tools/node_modules/playwright') } }
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.ttf': 'font/ttf' }
/** Serves dist/ under a subfolder, as GitHub Pages does. proxy maps a path prefix to another server. */
export const serve = (port, base = '/', { config, proxy = {} } = {}) => new Promise(ok => {
  const s = http.createServer((q, a) => {
    const u = new URL(q.url, 'http://x').pathname
    for (const [k, to] of Object.entries(proxy)) if (u.startsWith(k)) { const t = new URL(to); q.pipe(http.request({ host: t.hostname, port: t.port, path: q.url.slice(k.length) || '/', method: q.method, headers: { ...q.headers, host: t.host } }, r => { a.writeHead(r.statusCode, r.headers); r.pipe(a) })); return }
    if (!u.startsWith(base)) { a.writeHead(404).end(); return }
    const f = path.join('dist', decodeURIComponent(u.slice(base.length)) || 'index.html')
    if (config && f.endsWith('config.json')) { a.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(config)); return }
    fs.readFile(f, (e, d) => e ? a.writeHead(404).end() : a.writeHead(200, { 'content-type': T[path.extname(f)] ?? 'application/octet-stream' }).end(d))
  }).listen(port, () => ok(s))
})
export const checks = () => { const bad = []; return { bad, ok: (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) bad.push(m) } } }
