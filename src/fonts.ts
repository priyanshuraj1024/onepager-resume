import { FALLBACK_FONT, type Design } from './design'

export type FontStyle = 'r' | 'b' | 'i' | 'bi' | 'sc'
const url = (id: string, s: FontStyle) => new URL(`fonts/${id}-${s}.ttf`, document.baseURI).href
const faces = new Map<string, Promise<void>>()

function face(id: string, s: FontStyle): Promise<void> {
  const key = `${id}-${s}`
  let p = faces.get(key)
  if (!p) {
    p = fontBytes(id, s).then(b => new FontFace(s === 'sc' ? id + '-sc' : id, b, { weight: s === 'b' || s === 'bi' ? '700' : '400', style: s === 'i' || s === 'bi' ? 'italic' : 'normal' }).load()).then(f => { document.fonts.add(f) }, e => { faces.delete(key); throw e })
    faces.set(key, p)
  }
  return p
}
export async function loadFonts(d: Pick<Design, 'font'>): Promise<void> {
  const want: Promise<void>[] = []
  for (const id of new Set([d.font, FALLBACK_FONT])) for (const s of ['r', 'b', 'i', 'bi'] as const) want.push(face(id, s))
  if (d.font === 'latin-modern') want.push(face('latin-modern', 'sc'))
  await Promise.all(want)
}

const pause = (ms: number) => new Promise(r => setTimeout(r, ms))
/** Tries three times, because one lost request on a weak connection should not leave the page blank. */
async function fetchFont(key: string, u: string): Promise<ArrayBuffer> {
  for (let n = 0; ; n++) {
    try { const r = await fetch(u); if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.arrayBuffer() }
    catch { if (n === 2) throw new Error(`The font ${key} did not load. Check your connection and try again.`); await pause(500 * 3 ** n) }
  }
}
const bytes = new Map<string, Promise<ArrayBuffer>>()
export function fontBytes(id: string, s: FontStyle): Promise<ArrayBuffer> {
  const key = `${id}-${s}`
  let p = bytes.get(key)
  if (!p) {
    p = fetchFont(key, url(id, s))
    p.catch(() => bytes.delete(key))
    bytes.set(key, p)
  }
  return p
}
