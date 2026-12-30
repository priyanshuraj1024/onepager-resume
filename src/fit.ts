import type { Resume } from './model'
import type { Design } from './design'
import { layout } from './measure'

const at = (d: Design, t: number): Design => {
  const mix = (a: number, b: number) => Math.round((a + (b - a) * t) * 100) / 100
  return { ...d, gapSec: mix(d.gapSec, Math.min(d.gapSec, 3)), gapEntry: mix(d.gapEntry, Math.min(d.gapEntry, 1.5)), gapBullet: mix(d.gapBullet, Math.min(d.gapBullet, 0.3)),
    lh: mix(d.lh, Math.min(d.lh, 1.1)), mx: mix(d.mx, Math.min(d.mx, 10)), my: mix(d.my, Math.min(d.my, 7)), size: mix(d.size, Math.min(d.size, d.font === 'eb-garamond' || d.font === 'crimson' ? 9.6 : 8.7)) }
}
const grow = (d: Design, t: number): Design => {
  const mix = (a: number, b: number) => Math.round((a + (b - a) * t) * 100) / 100
  return { ...d, gapSec: mix(d.gapSec, Math.max(d.gapSec, 16)), gapEntry: mix(d.gapEntry, Math.max(d.gapEntry, 10)), gapBullet: mix(d.gapBullet, Math.max(d.gapBullet, 4)), lh: mix(d.lh, Math.max(d.lh, 1.38)), size: mix(d.size, Math.max(d.size, 11.2)) }
}
/** Shrinks only as much as needed, or opens the spacing up when there is room to spare. */
export async function fitOnePage(r: Resume): Promise<{ design: Design; ok: boolean; changed: boolean }> {
  const try1 = async (d: Design) => (await layout({ ...r, design: d })).pages === 1
  const base = await layout(r)
  if (base.pages === 1) {
    if (base.fill > 0.9) return { design: r.design, ok: true, changed: false }
    let lo = 0, hi = 1
    if (await try1(grow(r.design, 1))) lo = 1
    else for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (await try1(grow(r.design, m))) lo = m; else hi = m }
    return { design: grow(r.design, lo), ok: true, changed: lo > 0 }
  }
  if (!(await try1(at(r.design, 1)))) return { design: r.design, ok: false, changed: false }
  let lo = 0, hi = 1
  for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (await try1(at(r.design, m))) hi = m; else lo = m }
  return { design: at(r.design, hi), ok: true, changed: true }
}
