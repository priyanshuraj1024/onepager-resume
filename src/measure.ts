import { docHTML, letterHTML, pageSize, paginate } from './render'
import { loadFonts } from './fonts'
import type { Resume } from './model'

export function mount(html: string): { host: HTMLElement; root: HTMLElement; done: () => void } {
  const host = document.createElement('div')
  host.style.cssText = 'position:absolute;left:-20000px;top:0;visibility:hidden;contain:layout style'
  host.setAttribute('aria-hidden', 'true')
  host.innerHTML = html
  document.body.appendChild(host)
  return { host, root: host.firstElementChild as HTMLElement, done: () => host.remove() }
}
export type DocKind = 'resume' | 'letter'
export const htmlFor = (r: Resume, kind: DocKind, placeholder = false) => kind === 'letter' ? letterHTML(r) : docHTML(r, r.design, { placeholder })

export async function layout(r: Resume, kind: DocKind = 'resume', placeholder = false): Promise<{ html: string; pages: number; fill: number }> {
  await loadFonts(r.design)
  const m = mount(htmlFor(r, kind, placeholder))
  const pages = paginate(m.root, r.design)
  const { h } = pageSize(r.design)
  const top = m.root.getBoundingClientRect().top
  let bottom = 0
  m.root.querySelectorAll('[data-atom],.hdr').forEach(a => { bottom = Math.max(bottom, a.getBoundingClientRect().bottom - top) })
  const html = m.host.innerHTML
  m.done()
  return { html, pages, fill: bottom / h }
}
