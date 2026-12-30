import { FALLBACK_FONT, type Design } from './design'

export type FontStyle = 'r' | 'b' | 'i' | 'bi' | 'sc'
const url = (id: string, s: FontStyle) => new URL(`fonts/${id}-${s}.ttf`, document.baseURI).href
const faces = new Map<string, Promise<void>>()

function face(id: string, s: FontStyle): Promise<void> {
  const key = `${id}-${s}`
  let p = faces.get(key)
  if (!p) {
    const f = new FontFace(s === 'sc' ? id + '-sc' : id, `url("${url(id, s)}")`, { weight: s === 'b' || s === 'bi' ? '700' : '400', style: s === 'i' || s === 'bi' ? 'italic' : 'normal' })
    p = f.load().then(() => { document.fonts.add(f) }, e => { faces.delete(key); throw e })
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

const bytes = new Map<string, Promise<ArrayBuffer>>()
export function fontBytes(id: string, s: FontStyle): Promise<ArrayBuffer> {
  const key = `${id}-${s}`
  let p = bytes.get(key)
  if (!p) {
    p = fetch(url(id, s)).then(r => { if (!r.ok) throw new Error(`Font ${key} did not load (${r.status})`); return r.arrayBuffer() })
    p.catch(() => bytes.delete(key))
    bytes.set(key, p)
  }
  return p
}
