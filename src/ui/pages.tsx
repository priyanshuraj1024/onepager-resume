import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { type Resume, sampleContent } from '../model'
import { type Template, TEMPLATES, orderSections } from '../design'
import { docHTML, letterHTML, pageSize } from '../render'
import { loadFonts } from '../fonts'
import { type DocKind, layout } from '../measure'

const SAMPLE = sampleContent()
const PHOTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkaD5RDwAEegI/F0ye6QAAAABJRU5ErkJggg=='
export const demo = (t: Template, own?: Resume): Resume => {
  const c = own ?? SAMPLE
  return { v: 1, id: t.id, name: '', updated: 0, jd: '', letter: {} as any, design: t.d, sections: orderSections(c.sections, t.order), basics: t.d.photo && !c.basics.photo ? { ...c.basics, photo: PHOTO } : c.basics }
}

/** A small live drawing of page one. Drawn only while it is near the screen. */
export const Thumb = memo(function Thumb({ r, crop }: { r: Resume; crop?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false), [ready, setReady] = useState(false), [scale, setScale] = useState(0.3)
  const { w: W, h: H } = pageSize(r.design)
  useEffect(() => { const o = new IntersectionObserver(e => setNear(e[e.length - 1].isIntersecting), { rootMargin: '500px' }); o.observe(ref.current!); return () => o.disconnect() }, [])
  useEffect(() => { const el = ref.current!; const f = () => setScale(el.clientWidth / W); f(); const o = new ResizeObserver(f); o.observe(el); return () => o.disconnect() }, [W])
  useEffect(() => { if (!near) return; let live = true; loadFonts(r.design).then(() => live && setReady(true), () => live && setReady(true)); return () => { live = false } }, [near, r.design])
  const html = useMemo(() => (near && ready ? docHTML(r, r.design, { placeholder: true }) : ''), [near, ready, r])
  return <div ref={ref} className="thumb" style={{ aspectRatio: `${W}/${crop ? H * 0.46 : H}` }} aria-hidden="true" inert>
    <div style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: '0 0' }} className="thumbin" dangerouslySetInnerHTML={{ __html: html }} /></div>
})

export interface PageInfo { pages: number; fill: number }
export function Preview({ r, kind, zoom, onInfo, onPick }: { r: Resume; kind: DocKind; zoom: number; onInfo: (i: PageInfo) => void; onPick: (path: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [out, setOut] = useState<{ html: string; pages: number; paper: string } | null>(null), [err, setErr] = useState(''), [fit, setFit] = useState(1)
  const { w: W, h: H } = pageSize(r.design)
  const key = kind === 'letter' ? letterHTML(r) : docHTML(r, r.design, { placeholder: true })
  useEffect(() => {
    let live = true
    const t = setTimeout(() => layout(r, kind, true).then(x => { if (live) { setOut({ html: x.html, pages: x.pages, paper: r.design.paper }); setErr(''); onInfo({ pages: x.pages, fill: x.fill }) } },
      () => live && setErr('The fonts did not load. Check your connection, then reload.')), out ? 90 : 0)
    return () => { live = false; clearTimeout(t) }
  }, [key]) // the drawn page depends only on its HTML
  useEffect(() => { const el = box.current!; const f = () => setFit(Math.min(1.35, Math.max(0.2, (el.clientWidth - 32) / W))); f(); const o = new ResizeObserver(f); o.observe(el); return () => o.disconnect() }, [W])
  const s = fit * zoom
  return <div className="pvw" ref={box}>{err && <p className="alert" role="alert">{err}</p>}
    {out && Array.from({ length: out.pages }, (_, i) => <div key={i} className="sheet" style={{ width: W * s, height: H * s }} role="img" aria-label={`Page ${i + 1} of ${out.pages}`}
      onClick={e => { e.preventDefault(); const el = (e.target as Element).closest<HTMLElement>('[data-e]'); if (el) onPick(el.dataset.e!) }}>
      <div style={{ width: W, height: out.pages * H, transform: `scale(${s}) translateY(${-i * H}px)`, transformOrigin: '0 0' }} dangerouslySetInnerHTML={{ __html: out.html }} /></div>)}
    {out && out.pages > 1 && <p className="pvn">{out.pages} pages</p>}</div>
}
export const COUNT = TEMPLATES.length
