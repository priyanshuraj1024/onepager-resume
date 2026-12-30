/* Turns the laid-out page into a real PDF: vector shapes, embedded fonts, selectable text in reading
   order, live links. It reads positions from the browser, so the file matches the preview. */
import { PDFDocument, PDFName, PDFString, PDFOperator, PDFNumber, PDFHexString, PDFArray, rgb, type PDFFont, type PDFPage, type PDFImage } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { pageSize, paginate } from './render'
import { type DocKind, htmlFor, mount } from './measure'
import { fontBytes, loadFonts, type FontStyle } from './fonts'
import { FALLBACK_FONT } from './design'
import type { Resume } from './model'

const K = 72 / 96

type RGBA = [number, number, number, number]
const parseColor = (c: string): RGBA => {
  const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0]
  if (c.startsWith('color(srgb')) return [m[0], m[1], m[2], m[3] ?? 1]
  return [m[0] / 255, m[1] / 255, m[2] / 255, m[3] ?? 1]
}
const col = (c: RGBA) => rgb(c[0], c[1], c[2])

interface FontRef { key: string; id: string; pdf: PDFFont; fk: any }

export interface PdfResult { bytes: Uint8Array; pages: number; missing: string[] }

export async function makePdf(r: Resume, kind: DocKind = 'resume'): Promise<PdfResult> {
  await loadFonts(r.design)
  const pdf = await PDFDocument.create()
  pdf.registerFontkit(fontkit as any)
  const who = r.basics.name.trim() || 'Resume'
  pdf.setTitle(kind === 'letter' ? `${who} - Cover letter` : `${who} - Resume`, { showInWindowTitleBar: true })
  pdf.setAuthor(who); pdf.setCreator('Onepager'); pdf.setProducer('Onepager'); pdf.setLanguage('en')
  const { w: W, h: H } = pageSize(r.design)
  const m = mount(htmlFor(r, kind))
  const missing = new Set<string>()
  try {
    const n = paginate(m.root, r.design)
    const base = m.root.getBoundingClientRect()
    const pages = Array.from({ length: n }, () => pdf.addPage([W * K, H * K]))

    const fonts = new Map<string, FontRef>()
    const getFont = async (id: string, st: FontStyle) => {
      const key = `${id}-${st}`
      if (!fonts.has(key)) {
        const p = await pdf.embedFont(await fontBytes(id, st), { subset: false })
        fonts.set(key, { key, id, pdf: p, fk: (p as any).embedder.font })
      }
      return fonts.get(key)!
    }
    // Load what the page uses before drawing, so drawing itself stays in document order.
    const styleOf = (cs: CSSStyleDeclaration): [string, FontStyle] => {
      const id = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim()
      if (id.endsWith('-sc')) return [id.slice(0, -3), 'sc']
      const b = Number(cs.fontWeight) >= 600, i = cs.fontStyle === 'italic'
      return [id, b && i ? 'bi' : b ? 'b' : i ? 'i' : 'r']
    }
    const tw = document.createTreeWalker(m.root, NodeFilter.SHOW_TEXT)
    const need = new Set<string>()
    while (tw.nextNode()) {
      const [id, st] = styleOf(getComputedStyle(tw.currentNode.parentElement!))
      need.add(id + '|' + st); need.add(FALLBACK_FONT + '|' + (st === 'sc' ? 'r' : st))
    }
    for (const k of need) { const [id, st] = k.split('|'); if (!fonts.has(`${id}-${st}`)) await getFont(id, st as FontStyle) }

    const pageAt = (y: number) => Math.min(n - 1, Math.max(0, Math.floor(y / H)))
    const rect = (x: number, y: number, w: number, h: number, c: RGBA) => {
      if (w <= 0 || h <= 0 || c[3] === 0) return
      for (let p = pageAt(y); p <= pageAt(y + h - 0.01); p++) {
        const y0 = Math.max(y, p * H), y1 = Math.min(y + h, (p + 1) * H)
        if (y1 > y0) pages[p].drawRectangle({ x: x * K, y: (H - (y1 - p * H)) * K, width: w * K, height: (y1 - y0) * K, color: col(c) })
      }
    }
    const roundPath = (w: number, h: number, q: number) => `M${q} 0H${w - q}A${q} ${q} 0 0 1 ${w} ${q}V${h - q}A${q} ${q} 0 0 1 ${w - q} ${h}H${q}A${q} ${q} 0 0 1 0 ${h - q}V${q}A${q} ${q} 0 0 1 ${q} 0Z`

    const usedFonts = new Map<PDFPage, Map<string, PDFName>>()
    const fontName = (pg: PDFPage, f: FontRef) => {
      let mp = usedFonts.get(pg); if (!mp) usedFonts.set(pg, mp = new Map())
      let nm = mp.get(f.key); if (!nm) { nm = pg.node.newFontDictionary(f.key.replace(/[^a-z]/gi, ''), f.pdf.ref); mp.set(f.key, nm) }
      return nm
    }
    const num = (v: number) => PDFNumber.of(Math.round(v * 1000) / 1000)
    const op = (name: string, ...a: any[]) => PDFOperator.of(name as any, a)

    /** One run of text on one line. words[] carry the x the browser gave them. */
    const drawRun = (words: { t: string; x: number }[], y: number, size: number, f: FontRef, fb: FontRef, c: RGBA, ls: number) => {
      const p = pageAt(y), pg = pages[p]
      const upem = f.fk.unitsPerEm
      // split into same-font chunks: characters the font lacks go to the fallback font
      type Chunk = { f: FontRef; x: number; ops: (string | number)[] }
      const chunks: Chunk[] = []
      let cur: Chunk | null = null, pen = 0
      const hex4 = (g: number) => g.toString(16).padStart(4, '0')
      const push = (ref: FontRef, text: string) => {
        const u = ref.fk.unitsPerEm
        const run = ref.fk.layout(text, { kern: true, liga: false, clig: false })
        if (!cur || cur.f !== ref) { cur = { f: ref, x: pen, ops: [] }; chunks.push(cur) }
        run.glyphs.forEach((g: any, i: number) => {
          cur!.ops.push(hex4(g.id))
          const adv = (run.positions[i].xAdvance / u) * size + ls, nat = (g.advanceWidth / u) * size
          if (Math.abs(adv - nat) > 0.002) cur!.ops.push(-((adv - nat) / size) * 1000)
          pen += adv
        })
      }
      words.forEach((wd, i) => {
        if (i === 0) pen = wd.x
        else {
          // real space glyph, then nudge to where the browser put the next word
          const sp = f.fk.glyphForCodePoint(32), nat = (sp.advanceWidth / upem) * size
          if (!cur || cur.f !== f) { cur = { f, x: pen, ops: [] }; chunks.push(cur) }
          cur.ops.push(hex4(sp.id)); const d = wd.x - (pen + nat)
          if (Math.abs(d) > 0.005) cur.ops.push(-(d / size) * 1000)
          pen = wd.x
        }
        let buf = '', ref: FontRef = f
        const flush = () => { if (buf) push(ref, buf); buf = '' }
        for (const ch of wd.t) {
          const cp = ch.codePointAt(0)!
          let use = f
          if (!f.fk.hasGlyphForCodePoint(cp)) { if (fb.fk.hasGlyphForCodePoint(cp)) use = fb; else { missing.add(ch); continue } }
          if (use !== ref) { flush(); ref = use }
          buf += ch
        }
        flush()
      })
      for (const ch of chunks) {
        const arr = PDFArray.withContext(pdf.context)
        let hx = ''
        for (const o of ch.ops) { if (typeof o === 'string') hx += o; else { if (hx) arr.push(PDFHexString.of(hx)); hx = ''; arr.push(num(o)) } }
        if (hx) arr.push(PDFHexString.of(hx))
        if (!arr.size()) continue
        pg.pushOperators(op('BT'), op('rg', num(c[0]), num(c[1]), num(c[2])), op('Tf', fontName(pg, ch.f), num(size * K)),
          op('Tm', num(1), num(0), num(0), num(1), num(ch.x * K), num((H - (y - p * H)) * K)), op('TJ', arr), op('ET'))
      }
    }

    const links: { p: number; x: number; y: number; w: number; h: number; href: string }[] = []
    const images: { el: HTMLImageElement; x: number; y: number; w: number; h: number }[] = []

    const drawText = (node: Text) => {
      const el = node.parentElement!, cs = getComputedStyle(el)
      const raw = node.data
      if (!raw.trim()) return
      const [id, st] = styleOf(cs), f = fonts.get(`${id}-${st}`)!, fb = fonts.get(`${FALLBACK_FONT}-${st === 'sc' ? 'r' : st}`)!
      const size = parseFloat(cs.fontSize), asc = Math.round((f.fk.hhea.ascent / f.fk.unitsPerEm) * size)
      const ls = parseFloat(cs.letterSpacing) || 0, up = cs.textTransform === 'uppercase', color = parseColor(cs.color)
      const range = document.createRange()
      let line: { t: string; x: number }[] = [], ly = NaN
      const flush = () => { if (line.length) drawRun(line, ly, size, f, fb, color, ls); line = [] }
      const add = (t: string, q: DOMRect) => {
        const y = q.top - base.top + asc
        if (!(Math.abs(y - ly) < 1)) { flush(); ly = y }
        line.push({ t: up ? t.toUpperCase() : t, x: q.left - base.left })
      }
      for (const mt of raw.matchAll(/\S+/g)) {
        const a = mt.index!, z = a + mt[0].length
        range.setStart(node, a); range.setEnd(node, z)
        const rs = [...range.getClientRects()].filter(q => q.width > 0)
        if (!rs.length) continue
        if (rs.every(q => Math.abs(q.top - rs[0].top) < 1)) { add(mt[0], rs[0]); continue }
        // a long word that the browser broke across lines
        let part = '', pr: DOMRect | null = null
        for (let i = a; i < z;) {
          const ch = String.fromCodePoint(raw.codePointAt(i)!)
          range.setStart(node, i); range.setEnd(node, i + ch.length)
          const q = range.getBoundingClientRect()
          if (pr && Math.abs(q.top - pr.top) > 1) { add(part, pr); part = ''; pr = null }
          pr ??= q; part += ch; i += ch.length
        }
        if (pr) add(part, pr)
      }
      flush()
    }

    const drawBox = (el: Element) => {
      const cs = getComputedStyle(el)
      if (cs.display === 'none') return
      const bg = parseColor(cs.backgroundColor)
      const sides = (['Top', 'Right', 'Bottom', 'Left'] as const).map(s => ({
        w: parseFloat((cs as any)[`border${s}Width`]) || 0, st: (cs as any)[`border${s}Style`] as string, c: parseColor((cs as any)[`border${s}Color`]) }))
      const has = sides.some(s => s.w > 0 && s.st !== 'none')
      if (!has && bg[3] === 0) return
      const rects = cs.display === 'inline' ? [...el.getClientRects()] : [el.getBoundingClientRect()]
      const radius = Math.min(parseFloat(cs.borderTopLeftRadius) * (cs.borderTopLeftRadius.endsWith('%') ? rects[0].width / 100 : 1) || 0, rects[0].width / 2, rects[0].height / 2)
      for (const q of rects) {
        const x = q.left - base.left, y = q.top - base.top, w = q.width, h = q.height
        if (radius > 0) {
          const p = pageAt(y), o = { x: x * K, y: (H - (y - p * H)) * K, scale: K }
          if (bg[3]) pages[p].drawSvgPath(roundPath(w, h, radius), { ...o, color: col(bg) })
          if (has) { const b = sides[0].w; pages[p].drawSvgPath(roundPath(w - b, h - b, Math.max(0, radius - b / 2)), { ...o, x: (x + b / 2) * K, y: (H - (y + b / 2 - p * H)) * K, borderColor: col(sides[0].c), borderWidth: b }) }
          continue
        }
        rect(x, y, w, h, bg)
        const line = (i: number, bx: number, by: number, bw: number, bh: number) => {
          const s = sides[i]
          if (!s.w || s.st === 'none') return
          if (s.st === 'dotted') { for (let k = bx; k < bx + bw; k += s.w * 2) rect(k, by, Math.min(s.w, bx + bw - k), bh, s.c); return }
          if (s.st === 'double') { const t = Math.max(0.7, s.w / 3); rect(bx, by, bw, t, s.c); rect(bx, by + bh - t, bw, t, s.c); return }
          rect(bx, by, bw, bh, s.c)
        }
        line(0, x, y, w, sides[0].w); line(2, x, y + h - sides[2].w, w, sides[2].w)
        line(3, x, y, sides[3].w, h); line(1, x + w - sides[1].w, y, sides[1].w, h)
      }
    }

    const walk = (el: Element) => {
      if (el instanceof HTMLImageElement) {
        const q = el.getBoundingClientRect()
        images.push({ el, x: q.left - base.left, y: q.top - base.top, w: q.width, h: q.height }); return
      }
      if (el instanceof SVGElement) {
        const q = el.getBoundingClientRect(), y = q.top - base.top, p = pageAt(y), d = el.querySelector('path')?.getAttribute('d')
        if (d) pages[p].drawSvgPath(d, { x: (q.left - base.left) * K, y: (H - (y - p * H)) * K, scale: (q.width / 24) * K, color: col(parseColor(getComputedStyle(el).color)) })
        return
      }
      if (el !== m.root) drawBox(el)
      if (el instanceof HTMLAnchorElement) for (const q of el.getClientRects()) {
        const y = q.top - base.top, p = pageAt(y)
        links.push({ p, x: (q.left - base.left) * K, y: (H - (y + q.height - p * H)) * K, w: q.width * K, h: q.height * K, href: el.getAttribute('href')! })
      }
      for (const c of el.childNodes) { if (c instanceof Text) drawText(c); else if (c instanceof Element) walk(c) }
    }
    walk(m.root)

    for (const im of images) {
      const embedded = await embedCover(pdf, im.el, im.w, im.h), p = pageAt(im.y)
      pages[p].drawImage(embedded, { x: im.x * K, y: (H - (im.y + im.h - p * H)) * K, width: im.w * K, height: im.h * K })
    }
    for (const l of links) {
      const ref = pdf.context.register(pdf.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [l.x, l.y, l.x + l.w, l.y + l.h], Border: [0, 0, 0], F: 4,
        A: { Type: 'Action', S: 'URI', URI: PDFString.of(encodeURI(decodeSafe(l.href)).replace(/[()\\]/g, c => '%' + c.charCodeAt(0).toString(16))) } }))
      pages[l.p].node.addAnnot(ref)
    }
    pdf.catalog.set(PDFName.of('PageMode'), PDFName.of('UseNone'))
    return { bytes: await pdf.save(), pages: n, missing: [...missing] }
  } finally { m.done() }
}
const decodeSafe = (u: string) => { try { return decodeURI(u) } catch { return u } }

async function embedCover(pdf: PDFDocument, img: HTMLImageElement, w: number, h: number): Promise<PDFImage> {
  await img.decode().catch(() => {})
  const s = 4, c = document.createElement('canvas')
  c.width = Math.round(w * s); c.height = Math.round(h * s)
  const k = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight), dw = img.naturalWidth * k, dh = img.naturalHeight * k
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)
  g.drawImage(img, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh)
  return pdf.embedJpg(c.toDataURL('image/jpeg', 0.92))
}
