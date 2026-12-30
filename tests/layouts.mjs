// Makes a PDF from every layout in a real browser and checks it against the on-screen page:
// same picture, same text, one page, nothing outside the paper. Needs poppler (pdftoppm, pdftotext).
// Usage: node tests/layouts.mjs [out dir]
import { createRequire } from 'node:module'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { createServer } from 'vite'
const require = createRequire(import.meta.url)
let pw; try { pw = require('playwright') } catch { pw = require('/opt/node-tools/node_modules/playwright') }
const out = process.argv[2] ?? 'tests/out'; fs.mkdirSync(out, { recursive: true })
const srv = await createServer({ server: { port: 5199 }, logLevel: 'error' }); await srv.listen()
const b = await pw.chromium.launch(), bad = []
const open = async () => { const pg = await b.newPage({ viewport: { width: 1000, height: 1300 } }); pg.on('pageerror', e => bad.push('page error: ' + e.message)); await pg.goto('http://localhost:5199/dev/bench.html'); await pg.waitForFunction(() => window.ready); return pg }
const pages = await Promise.all([1, 2, 3, 4].map(open)), ids = await pages[0].evaluate(() => app.D.TEMPLATES.map(t => t.id)), n = ids.length; let worst = [0, '']
await Promise.all(pages.map(async pg => {
  for (let id; (id = ids.shift());) {
    const r = await pg.evaluate(async id => {
      const { M, D, P } = app, t = D.templateById(id), s = M.sampleContent()
      const r = M.normalise({ ...s, sections: D.orderSections(s.sections, t.order), design: t.d }, D.fixDesign)
      if (t.d.photo) { const c = document.createElement('canvas'); c.width = 300; c.height = 360; const g = c.getContext('2d'); g.fillStyle = '#9bb'; g.fillRect(0, 0, 300, 360); g.fillStyle = '#456'; g.fillRect(50, 130, 200, 230); r.basics.photo = c.toDataURL('image/jpeg') }
      const l = await P.layout(r), p = await P.makePdf(r); let q = ''; for (const x of p.bytes) q += String.fromCharCode(x)
      const o = document.getElementById('o'); o.innerHTML = l.html
      const W = o.firstElementChild.getBoundingClientRect().width, over = [...o.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > W + 1 || e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline').map(e => e.className)
      for (const h of o.querySelectorAll('.ht')) { const g = document.createRange(); g.selectNodeContents(h); const a = g.getBoundingClientRect(), z = h.closest('.sec').querySelector('.bd').getBoundingClientRect(); if (a.right > z.left + 1 && a.bottom > z.top + 4 && a.top < z.bottom) over.push('heading over text: ' + h.textContent) }
      return { pages: l.pages, pp: p.pages, missing: p.missing, over, pdf: btoa(q) }
    }, id)
    const f = `${out}/${id}`; fs.writeFileSync(f + '.pdf', Buffer.from(r.pdf, 'base64'))
    await pg.screenshot({ path: f + '.png', clip: { x: 0, y: 0, width: 794, height: 1123 } })
    execFileSync('pdftoppm', ['-r', '96', '-png', '-singlefile', f + '.pdf', f + '_pdf'])
    const diff = await pg.evaluate(async ([a, b]) => { // blurred difference, so antialiasing does not count
      const px = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = new OffscreenCanvas(198, 280), g = c.getContext('2d'); g.drawImage(i, 0, 0, 794, 1123, 0, 0, 198, 280); return g.getImageData(0, 0, 198, 280).data }
      const [x, y] = [await px(a), await px(b)]; let m = 0; for (let i = 0; i < x.length; i += 4) m = Math.max(m, Math.abs(x[i] - y[i])); return m
    }, [fs.readFileSync(f + '.png', 'base64'), fs.readFileSync(f + '_pdf.png', 'base64')])
    if (diff > worst[0]) worst = [diff, id]
    const text = execFileSync('pdftotext', ['-raw', f + '.pdf', '-']).toString().replace(/\s+/g, ' ')
    const say = m => bad.push(`${id}: ${m}`)
    if (r.pages !== 1 || r.pp !== 1) say(`${r.pages} pages`)
    if (r.missing.length) say('missing characters ' + r.missing)
    if (r.over.length) say('overflow in ' + [...new Set(r.over)])
    if (diff > 90) say(`PDF differs from screen (${diff})`)
    for (const s of ['asha.verma@example.com', '+91 98765 43210', 'Southern Institute of Technology', 'Cut checkout API latency from 480 ms to 190 ms by adding a Redis cache and removing N+1 queries', 'budget of ₹60,000', 'Solved 600+ problems on LeetCode']) if (!text.includes(s)) say(`text not readable: ${s}`)
  }
}))
await b.close(); await srv.close()
console.log(`${n} layouts, worst screen/PDF difference ${worst[0]}/255 (${worst[1]})`); if (bad.length) { console.log(bad.join('\n')); process.exit(1) }
