import { type Entry, type Field, type Resume, type Section, dateRange, entryBlank, kindOf, parseInline, safeUrl, sectionBlank, shortUrl } from './model'
import { type Design, type Line, FALLBACK_FONT, FONTS, parseArr } from './design'

export const PX = 96 / 72
export const pageSize = (d: Design) => d.paper === 'letter' ? { w: 816, h: 1056 } : { w: 793.7, h: 1122.52 }
const mm = (v: number) => (v * 96) / 25.4

export const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

/* ---------- colour ---------- */
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
export const mix = (h: string, to: string, t: number) => '#' + rgb(h).map((c, i) => Math.round(c + (rgb(to)[i] - c) * t).toString(16).padStart(2, '0')).join('')
export const luminance = (h: string) => { const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
export const onColor = (h: string) => (luminance(h) > 0.36 ? '#111111' : '#ffffff')

/* ---------- icons, one filled path each so the PDF can draw them ---------- */
const ICONS: Record<string, string> = {
  phone: 'M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24 11.4 11.4 0 0 0 3.57.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02z',
  mail: 'M2 5h20v1.6l-10 6.2L2 6.6zM2 8.8l10 6.2 10-6.2V19H2z',
  pin: 'M12 2C8 2 5 5 5 9c0 5.2 7 13 7 13s7-7.8 7-13c0-4-3-7-7-7zM12 6.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 1 1 0-5z',
  link: 'M3.9 12a3.1 3.1 0 0 1 3.1-3.1h4V7H7a5 5 0 0 0 0 10h4v-1.9H7A3.1 3.1 0 0 1 3.9 12zM8 13h8v-2H8zM17 7h-4v1.9h4a3.1 3.1 0 0 1 0 6.2h-4V17h4a5 5 0 0 0 0-10z',
  linkedin: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452z',
  github: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
}
const icon = (k: string) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k]}"/></svg>`

/* ---------- text ---------- */
const inline = (s: string) => parseInline(s.trim()).map(r => {
  const t = esc(r.t)
  if (r.href) return `<a href="${esc(r.href)}">${t}</a>`
  return r.b ? `<b>${t}</b>` : r.i ? `<i>${t}</i>` : t
}).join('')

/** Real small capitals for Latin Modern, drawn ones for other fonts. The underlying letters stay normal. */
function cased(s: string, c: Design['headCase'], d: Design, bold: boolean): string {
  if (c === 'upper') return `<span class="up">${esc(s)}</span>`
  if (c === 'normal') return esc(s)
  if (d.font === 'latin-modern' && !bold) return `<span class="lmsc">${esc(s)}</span>`
  return s.split(/(\p{Ll}+)/u).map((p, i) => (i % 2 ? `<span class="lc">${esc(p)}</span>` : esc(p))).join('')
}

/* ---------- entries ---------- */
const FIXED: Partial<Record<Section['type'], string>> = {
  certifications: 'title,org|date', publications: 'title|date/org|link', profiles: 'title,score|link', custom: 'title|date/org,tech,score|loc',
}
export const arrFor = (type: Section['type'], d: Design): string =>
  FIXED[type] ?? (type === 'education' ? d.edu : type === 'projects' ? d.proj : d.exp)

const A = (url: string, text: string) => { const h = safeUrl(url); return h ? `<a href="${esc(h)}">${text}</a>` : text }
export const linkText = (u: string) => /github\.com|gitlab\.com|bitbucket\.org/i.test(u) ? 'Code' : shortUrl(u).split('/')[0]

function field(e: Entry, k: Field, hasLink: boolean, type: Section['type']): string {
  switch (k) {
    case 'title': return e.title.trim() && (hasLink || !e.url ? inline(e.title) : A(e.url, inline(e.title)))
    case 'org': return e.org.trim() && inline(e.org)
    case 'loc': return e.loc.trim() && inline(e.loc)
    case 'score': return e.score.trim() && inline(e.score)
    case 'tech': return e.tech.trim() && inline(e.tech)
    case 'date': return esc(dateRange(e))
    case 'link': return [e.url, e.url2].filter(u => safeUrl(u)).map((u, i) =>
      `<span class="lk">${A(u, esc(type === 'projects' ? (i || !/github|gitlab|bitbucket/i.test(u) ? 'Live' : 'Code') : shortUrl(u)))}</span>`).join('<span class="sp"> · </span>')
  }
}
const SEP: Record<string, string> = { '|': ' | ', ',': ', ', '·': ' · ', '–': ' – ' }

function entryHead(e: Entry, lines: Line[], sep: string, type: Section['type']): string {
  const hasLink = lines.some(l => [...l.l, ...l.r].includes('link'))
  const cell = (ks: Field[]) => ks.map(k => ({ k, h: field(e, k, hasLink, type) })).filter(x => x.h)
    .map((x, i) => `${i ? `<span class="sp">${SEP[sep]}</span>` : ''}<span class="f f-${x.k}${i ? ' nx' : ''}">${x.h}</span>`).join('')
  let n = 0
  return lines.map(l => {
    const a = cell(l.l), b = cell(l.r)
    if (!a && !b) return ''
    n++
    return `<div class="ln l${n}"><span class="lf">${a}</span>${b ? `<span class="rt">${b}</span>` : ''}</div>`
  }).join('')
}
const bulletRow = (html: string, d: Design, ref = '') =>
  `<div class="bl" data-atom${ref}>${d.bullet ? `<span class="bu">${d.bullet}</span>` : ''}<span class="bt">${html}</span></div>`

function entryHTML(s: Section, e: Entry, d: Design): string {
  const own = d.entry !== 'flat' && ['education', 'experience', 'projects', 'leadership', 'custom'].includes(s.type)
  let lines = parseArr(arrFor(s.type, d)), left = ''
  const bullets = e.bullets.filter(b => b.trim())
  if (own && d.entry === 'dateLeft') {
    lines = lines.map(l => ({ l: l.l.filter(f => f !== 'date'), r: l.r.filter(f => f !== 'date') }))
    left = `<div class="dl f-date">${esc(dateRange(e))}</div>`
  }
  const head = entryHead(e, lines, d.sep, s.type)
  const keep = bullets.length ? ' data-keep' : ''
  const inner = `${head || left ? `<div class="eh" data-atom${keep}>${left}${own && d.entry === 'timeline' ? '<div class="dot"></div>' : ''}${head}</div>` : ''}${bullets.map(b => bulletRow(inline(b), d)).join('')}`
  return `<div class="en${own ? ' en-' + d.entry : ''}" data-e="${s.id}/${e.id}">${inner}</div>`
}

/* ---------- sections ---------- */
const split = (s: string) => s.split(/,(?![^(]*\))/).map(x => x.trim()).filter(Boolean)
function skillsHTML(s: Section, d: Design, side: boolean): string {
  const rows = s.skills.filter(r => r.items.trim())
  const lab = (r: { label: string }) => r.label.trim() ? `<b>${esc(r.label.trim())}</b>` : ''
  const mode = side && (d.skills === 'table' || d.skills === 'grid' || d.skills === 'para') ? 'bullets' : d.skills
  if (mode === 'chips') return rows.map(r => `<div class="chrow" data-atom>${lab(r) ? `<div class="chl">${lab(r)}</div>` : ''}<div class="chs">${split(r.items).map(i => `<span class="ch">${esc(i)}</span>`).join(' ')}</div></div>`).join('')
  if (mode === 'table') return rows.map(r => `<div class="tr" data-atom><div class="tl">${lab(r)}</div><div class="tv">${inline(r.items)}</div></div>`).join('')
  if (mode === 'grid') return `<div class="gr" data-atom style="grid-template-columns:repeat(${Math.min(rows.length, 4) || 1},minmax(0,1fr))">${rows.map(r => `<div>${lab(r) ? `<div>${lab(r)}</div>` : ''}<div>${inline(r.items)}</div></div>`).join('')}</div>`
  if (mode === 'para') return `<div class="tx" data-atom>${rows.map(r => `${lab(r) ? lab(r) + ': ' : ''}${inline(r.items)}`).join('<span class="sp">; </span>')}</div>`
  if (mode === 'bullets') return side
    ? rows.map(r => `<div class="ss" data-atom>${lab(r) ? `<div>${lab(r)}</div>` : ''}<div>${inline(r.items)}</div></div>`).join('')
    : rows.map(r => bulletRow(`${lab(r) ? lab(r) + ': ' : ''}${inline(r.items)}`, d)).join('')
  return rows.map(r => `<div class="tx" data-atom>${lab(r) ? lab(r) + ': ' : ''}${inline(r.items)}</div>`).join('')
}
function sectionHTML(s: Section, d: Design, side = false): string {
  const kind = kindOf(s)
  let body = ''
  if (kind === 'text') body = s.text.split(/\n+/).filter(t => t.trim()).map(t => `<div class="tx" data-atom>${inline(t)}</div>`).join('')
  else if (kind === 'skills') body = skillsHTML(s, d, side)
  else if (kind === 'list') {
    const items = s.list.filter(t => t.trim())
    body = !side && s.type !== 'achievements' ? `<div class="tx" data-atom>${items.map(inline).join(', ')}</div>` : items.map(t => bulletRow(inline(t), d)).join('')
  } else body = s.entries.filter(e => !e.hidden && !entryBlank(e)).map(e => entryHTML(s, e, d)).join('')
  return `<section class="sec sec-${kind}" data-e="${s.id}">${heading(s.title, d)}<div class="bd">${body}</div></section>`
}
const heading = (t: string, d: Design) =>
  `<div class="hd hd-${d.heading}" data-atom data-keep>${d.heading === 'lines' ? '<i class="hl"></i>' : ''}<h2 class="ht">${cased(t, d.headCase, d, d.headBold)}</h2>${d.heading === 'lines' ? '<i class="hl"></i>' : ''}${d.heading === 'short' ? '<i class="hs"></i>' : ''}</div>`

/* ---------- header ---------- */
function contacts(r: Resume, d: Design, stacked = false): string {
  const b = r.basics, out: string[] = []
  const add = (ic: string, text: string, href = '') => {
    const t = `${d.icons ? icon(ic) : ''}<span class="ct${href && ic !== 'phone' && d.underline ? ' un' : ''}">${esc(text)}</span>`
    out.push(`<span class="ci">${href ? `<a href="${esc(href)}">${t}</a>` : t}</span>`)
  }
  if (b.phone.trim()) add('phone', b.phone.trim(), 'tel:' + b.phone.replace(/[^\d+]/g, ''))
  if (b.email.trim()) add('mail', b.email.trim(), 'mailto:' + b.email.trim())
  if (b.location.trim()) add('pin', b.location.trim())
  for (const l of b.links) {
    const h = safeUrl(l.url)
    if (h) add(/linkedin\.com/i.test(h) ? 'linkedin' : /github\.com/i.test(h) ? 'github' : 'link', l.label.trim() || shortUrl(l.url), h)
  }
  if (stacked) return out.map(x => `<div class="cs">${x}</div>`).join('')
  return out.join(d.contactSep === ' ' ? '<span class="sp cg"> </span>' : `<span class="sp"> ${d.contactSep} </span>`)
}
function headerHTML(r: Resume, d: Design, o: Opts, contactInside: boolean): string {
  const b = r.basics
  const name = b.name.trim() || (o.placeholder ? 'Your Name' : '')
  const nm = `<h1 class="nm">${cased(name, d.nameCase, d, true)}</h1>`
  const role = d.showRole && b.role.trim() ? `<div class="rl">${esc(b.role.trim())}</div>` : ''
  const con = contactInside ? `<div class="co">${contacts(r, d) || (o.placeholder ? 'phone | email | linkedin | github' : '')}</div>` : ''
  const ph = d.photo && b.photo && contactInside ? `<img class="ph" src="${b.photo}" alt="">` : ''
  return `<header class="hdr h-${d.header}" data-e="basics">${ph}<div class="nb">${nm}${role}${d.header === 'split' || d.header === 'inline' || d.header === 'stack' ? '' : con}</div>${d.header === 'split' || d.header === 'inline' || d.header === 'stack' ? con : ''}</header>`
}

/* ---------- the document ---------- */
export interface Opts { placeholder?: boolean }
export function docHTML(r: Resume, d: Design = r.design, o: Opts = {}): string {
  const secs = r.sections.filter(s => !s.hidden && !sectionBlank(s))
  const two = d.layout === 'left' || d.layout === 'right' || d.layout === 'split'
  if (!two) return wrap(d, `<div class="pg flow">${headerHTML(r, d, o, true)}${secs.map(s => sectionHTML(s, d)).join('')}</div>`)
  const side = secs.filter(s => d.side.includes(s.type)), main = secs.filter(s => !d.side.includes(s.type))
  const filled = (d.tone === 'tint' || d.tone === 'solid') && d.layout !== 'split' && d.header !== 'banner' && d.header !== 'bannerCenter'
  const sideTop = filled
    ? `${d.photo && r.basics.photo ? `<img class="ph" src="${r.basics.photo}" alt="">` : ''}<section class="sec" data-e="basics">${heading('Contact', d)}<div class="bd" data-atom>${contacts(r, d, true)}</div></section>` : ''
  const hdr = headerHTML(r, d, o, !filled)
  return wrap(d, `${filled ? '' : `<div class="top">${hdr}</div>`}<div class="cols c-${d.layout} t-${d.tone}"><div class="sidebg"></div><div class="main flow">${filled ? hdr : ''}${main.map(s => sectionHTML(s, d)).join('')}</div><div class="side flow">${sideTop}${side.map(s => sectionHTML(s, d, true)).join('')}</div></div>`)
}
export function letterHTML(r: Resume): string {
  const d: Design = { ...r.design, layout: 'single' }, l = r.letter
  const para = (s: string) => s.trim() ? `<div class="lp" data-atom>${s.split('\n').map(inline).join('<br>')}</div>` : ''
  return wrap(d, `<div class="pg flow">${headerHTML(r, d, {}, true)}<div class="letter" data-e="letter">${para(l.date)}${para([l.to, l.company].filter(x => x.trim()).join('\n'))}${l.body.split(/\n\s*\n/).map(para).join('')}${para([l.signoff, r.basics.name].filter(x => x.trim()).join('\n'))}</div></div>`)
}
function wrap(d: Design, inner: string): string {
  const { w } = pageSize(d), on = onColor(d.accent)
  const lite = luminance(d.accent) > 0.3 ? mix(d.accent, '#000000', 0.45) : d.accent // keeps coloured text readable on white
  const v: Record<string, string> = {
    width: w + 'px', 'font-family': `'${d.font}','${FALLBACK_FONT}',${FONTS.find(f => f.id === d.font)?.serif ? 'serif' : 'sans-serif'}`,
    'font-size': d.size * PX + 'px', 'line-height': String(d.lh), '--ac': lite, '--bg': d.accent, '--on': on, '--tint': mix(d.accent, '#ffffff', 0.9),
    '--mx': mm(d.mx) + 'px', '--my': mm(d.my) + 'px', '--ns': d.nameSize + 'em', '--hs': d.headSize + 'em', '--hw': d.headBold ? '700' : '400',
    '--in': d.indent * 96 + 'px', '--gs': d.gapSec * PX + 'px', '--ge': d.gapEntry * PX + 'px', '--gb': d.gapBullet * PX + 'px',
  }
  const cls = ['rz', d.colorName && 'cn', d.colorHead && 'chd', d.colorTitle && 'ctt', d.justify && 'jus', 'ds-' + d.dateStyle, d.layout === 'gutter' && 'gut'].filter(Boolean).join(' ')
  return `<div class="${cls}" style="${esc(Object.entries(v).map(([a, b]) => `${a}:${b}`).join(';'))}">${inner}</div>`
}

export const DOC_CSS = `
.rz{position:relative;color:#000;background:transparent;font-kerning:normal;font-variant-ligatures:none;font-style:normal;font-weight:400;text-align:left;letter-spacing:0;word-spacing:0;text-transform:none;hyphens:none;-webkit-text-size-adjust:none;text-size-adjust:none;font-synthesis:none;overflow-wrap:anywhere}
.rz *{box-sizing:border-box;margin:0;padding:0;font-size:inherit;line-height:inherit}
.rz b{font-weight:700}.rz i{font-style:italic}.rz a{color:inherit;text-decoration:none}
.rz .lmsc{font-family:'latin-modern-sc','latin-modern'}.rz .up,.rz .lc{text-transform:uppercase}.rz .lc{font-size:.8em}
.rz .pg{padding:var(--my) var(--mx)}
.rz .nm{font-size:var(--ns);font-weight:700;line-height:1.12}
.rz .rl{font-size:1.15em;margin-top:.1em}
.rz .co{margin-top:.25em}.rz .ci{white-space:nowrap}.rz .sp{white-space:normal}.rz .cg{word-spacing:.7em}
.rz .un{border-bottom:.7px solid currentColor}
.rz .ic{width:.95em;height:.95em;fill:currentColor;vertical-align:-.12em;margin-right:.35em;display:inline-block}
.rz .ph{width:7.4em;height:8.6em;object-fit:cover;display:block;flex:none}
.rz .hdr{margin-bottom:calc(var(--gs)*.35)}
.rz .h-center,.rz .h-ruled,.rz .h-boxed,.rz .h-bannerCenter{text-align:center}
.rz .h-center .ph,.rz .h-boxed .ph,.rz .h-ruled .ph,.rz .h-bannerCenter .ph{margin:0 auto .5em}
.rz .h-left,.rz .h-banner{display:flex;gap:1.2em;align-items:center}
.rz .h-right{text-align:right;display:flex;flex-direction:row-reverse;gap:1.2em;align-items:center}
.rz .h-split{display:flex;justify-content:space-between;align-items:flex-end;gap:2em}.rz .h-split .nb{flex:1 1 auto}.rz .h-split .co{text-align:right;flex:0 1 auto;max-width:54%}
.rz .h-inline{display:flex;justify-content:space-between;align-items:baseline;gap:1.5em}.rz .h-inline .nb{flex:none;display:flex;align-items:baseline;gap:.8em}.rz .h-inline .co{text-align:right;margin:0}
.rz .h-stack .co{margin-top:.35em;border-top:.7px solid #000;padding-top:.3em}
.rz .h-ruled .nm{border-top:1px solid currentColor;border-bottom:1px solid currentColor;padding:.12em 0 .16em;margin-bottom:.15em}
.rz .h-boxed{border:1px solid #000;padding:.7em 1em .8em}
.rz .h-banner,.rz .h-bannerCenter{background:var(--bg);color:var(--on);margin:calc(var(--my)*-1) calc(var(--mx)*-1) var(--gs);padding:calc(var(--my)*.9) var(--mx) calc(var(--my)*.8)}
.rz.cn .hdr:not(.h-banner):not(.h-bannerCenter) .nm{color:var(--ac)}
.rz .sec{margin-top:var(--gs)}.rz .bd{padding-left:var(--in)}
.rz .hd{margin-bottom:.32em;position:relative}
.rz .ht{font-size:var(--hs);font-weight:var(--hw);line-height:1.2;flex:0 1 auto}
.rz.chd .hd{color:var(--ac)}
.rz .hd-rule{border-bottom:.7px solid currentColor}.rz .hd-thick{border-bottom:1.6px solid currentColor}
.rz .hd-double{border-bottom:2.6px double currentColor}.rz .hd-dotted{border-bottom:1.2px dotted currentColor}
.rz .hd-ruleTop{border-top:.7px solid currentColor;padding-top:.15em}
.rz .hd-center{border-bottom:.7px solid currentColor;text-align:center}
.rz .hd-sandwich{border-top:.7px solid currentColor;border-bottom:.7px solid currentColor;padding:.12em 0 .14em}
.rz .hd-bar{border-left:3px solid var(--ac);padding-left:.55em}
.rz .hd-strip{background:var(--tint);padding:.12em .5em .16em}
.rz .hd-fill{background:var(--bg);color:var(--on)!important;padding:.12em .5em .16em}
.rz .hd-box{border:.8px solid currentColor;padding:.1em .5em .14em}
.rz .hd-lines{display:flex;align-items:center;gap:.8em;justify-content:center}.rz .hl{flex:1 1 0;height:.7px;background:currentColor;display:block;min-width:0}
.rz .hs{display:block;width:2.4em;height:2.2px;background:var(--ac);margin-top:.15em}
.rz .en+.en{margin-top:var(--ge)}
.rz .ln{display:flex;justify-content:space-between;gap:1.2em;align-items:baseline}
.rz .lf{flex:1 1 auto;min-width:0}.rz .rt{flex:0 1 auto;max-width:50%;text-align:right}
.rz .l1{font-size:1.1em}.rz .l1 .lf .f:first-child{font-weight:700}
.rz .l2 .f,.rz .l3 .f{font-style:italic}.rz .l1 .f-tech{font-style:italic;font-size:.91em}
.rz .l1 .nx{font-size:.955em}.rz .l1 .lk{font-size:.91em}
.rz .f-date{white-space:nowrap}.rz .lk{white-space:nowrap}
.rz .lk a{border-bottom:.6px solid currentColor}
.rz.ctt .l1 .lf .f:first-child{color:var(--ac)}
.rz.ds-plain .f-date{font-style:normal}.rz.ds-italic .f-date{font-style:italic}.rz.ds-bold .f-date{font-weight:700;font-style:normal}.rz.ds-accent .f-date{color:var(--ac);font-style:normal}
.rz.ds-plain .l2 .f-loc,.rz.ds-accent .l2 .f-loc{font-style:normal}
.rz .bl{display:flex;margin-top:var(--gb);padding-left:2.2em}.rz .bu{flex:none;width:.95em;margin-left:-.95em;font-size:1em}.rz .bt{flex:1 1 auto;min-width:0}
.rz .sec-list .bl,.rz .sec-skills .bl{padding-left:.95em}
.rz .eh+.bl{margin-top:calc(var(--gb)*.6)}
.rz.jus .bt,.rz.jus .tx,.rz.jus .lp{text-align:justify}
.rz .sec-skills .tx+.tx,.rz .tr+.tr{margin-top:calc(var(--gb)*.35)}
.rz .tr{display:flex;gap:1em}.rz .tl{flex:none;width:8.5em}.rz .tv{flex:1 1 auto;min-width:0}
.rz .gr{display:grid;gap:.4em 1.4em}
.rz .chrow+.chrow{margin-top:.45em}.rz .chl{margin-bottom:.2em}.rz .chs{display:flex;flex-wrap:wrap;gap:.3em .4em}
.rz .ch{border:.7px solid #8a8a8a;border-radius:3px;padding:.02em .5em .08em;font-size:.94em}
.rz .ss+.ss{margin-top:.5em}
.rz .en-dateLeft{padding-left:11em}.rz .en-dateLeft .eh{position:relative}.rz .dl{position:absolute;left:-11em;width:10.6em;top:.08em}
.rz .en-dateLeft .bl{padding-left:.95em}
.rz .en-timeline{border-left:1.2px solid var(--ac);padding-left:1.2em;margin-left:.35em;padding-bottom:.15em}.rz .en-timeline .eh{position:relative}
.rz .dot{position:absolute;left:calc(-1.2em - 4.3px);top:.42em;width:7.4px;height:7.4px;border-radius:50%;background:var(--ac)}
.rz .en-timeline .bl{padding-left:.95em}
.rz.gut .sec{padding-left:9.5em;position:relative}.rz.gut .hd{margin-left:-9.5em;height:0;margin-bottom:0;border-bottom:0;border-left:0;background:none;padding:0 calc(100% + .5em) 0 0}.rz.gut .bd{padding-left:0;min-height:2.5em}.rz.gut .sec-entries .bd{padding-top:0}
.rz .top{padding:var(--my) var(--mx) 0}
.rz .cols{display:flex;position:relative;align-items:flex-start}.rz .c-left{flex-direction:row-reverse}
.rz .main,.rz .side{position:relative;padding:var(--my) var(--mx);min-width:0}
.rz .main{flex:1 1 0}.rz .side{flex:0 0 33%}.rz .c-split .side{flex:0 0 50%}
.rz .top+.cols>.flow{padding-top:calc(var(--gs)*.6)}
.rz .c-left .main{padding-left:calc(var(--mx)*.8)}.rz .c-left .side{padding-right:calc(var(--mx)*.6)}
.rz .c-right .main,.rz .c-split .main{padding-right:calc(var(--mx)*.8)}.rz .c-right .side,.rz .c-split .side{padding-left:calc(var(--mx)*.6)}
.rz .sidebg{position:absolute;top:0;height:100%;width:33%}.rz .c-left .sidebg{left:0}.rz .c-right .sidebg{right:0}
.rz .t-tint .sidebg{background:var(--tint)}.rz .t-solid .sidebg{background:var(--bg)}.rz .c-split .sidebg{display:none}
.rz .c-left.t-line .sidebg{border-right:.8px solid #9a9a9a}.rz .c-right.t-line .sidebg{border-left:.8px solid #9a9a9a}
.rz .t-solid .side{color:var(--on)}.rz.chd .t-solid .side .hd{color:var(--on)}.rz .t-solid .side .hs{background:var(--on)}.rz .t-solid .side .hd-bar{border-color:var(--on)}.rz .t-solid .side .f{color:var(--on)!important}
.rz .side .ln{display:block}.rz .side .lf,.rz .side .rt{display:block;max-width:none;text-align:left}.rz .side .bl{padding-left:.95em}
.rz .side .flow>.sec:first-child,.rz .flow>.sec:first-child{margin-top:0}
.rz .side .ph{margin-bottom:1em}.rz .cs+.cs{margin-top:.3em}.rz .side .cs .ci{white-space:normal}.rz .side .bd{padding-left:0}
.rz .side .en-dateLeft{padding-left:0}.rz .side .dl{position:static;width:auto}
.rz .side .en-timeline{border-left:0;padding-left:0;margin-left:0}.rz .side .dot{display:none}
.rz .top+.cols>.flow>.sec:first-child{margin-top:calc(var(--gs)*.4)}
.rz .letter{margin-top:1.6em;font-size:1.05em;line-height:1.45}.rz .lp+.lp{margin-top:.95em}
`

/** Moves blocks that would straddle a page edge onto the next page. Returns the page count. */
export function paginate(root: HTMLElement, d: Design): number {
  const { h } = pageSize(d), my = mm(d.my)
  const top0 = () => root.getBoundingClientRect().top
  root.querySelectorAll('.brk').forEach(n => n.remove())
  // a separator that would dangle at the end of a wrapped contact line is dropped
  root.querySelectorAll<HTMLElement>('.co .sp').forEach(s => {
    const a = s.previousElementSibling, b = s.nextElementSibling
    if (a && b && b.getBoundingClientRect().top - a.getBoundingClientRect().top > 4) s.textContent = ' '
  })
  let bottom = 0
  root.querySelectorAll<HTMLElement>('.flow').forEach(flow => {
    const atoms = [...flow.querySelectorAll<HTMLElement>('[data-atom]')]
    for (let i = 0; i < atoms.length; i++) {
      let j = i
      while (atoms[j].dataset.keep !== undefined && j < atoms.length - 1) j++
      const base = top0(), t = atoms[i].getBoundingClientRect().top - base, b = atoms[j].getBoundingClientRect().bottom - base
      const page = Math.floor((t + 0.5) / h), limit = (page + 1) * h - my
      const next = (page + 1) * h + my
      if (b > limit + 0.5 && t > page * h + my + 1 && b - t < h - 2 * my) {
        const s = document.createElement('div')
        s.className = 'brk'; s.style.height = next - t + 'px'
        atoms[i].parentElement!.insertBefore(s, atoms[i])
        const off = atoms[i].getBoundingClientRect().top - top0() - next
        s.style.height = Math.max(0, next - t - off) + 'px'
      }
      bottom = Math.max(bottom, atoms[i].getBoundingClientRect().bottom - top0())
    }
  })
  const hdr = root.querySelector('.hdr')
  if (hdr) bottom = Math.max(bottom, hdr.getBoundingClientRect().bottom - top0())
  const pages = Math.max(1, Math.ceil((bottom - 1) / h))
  root.style.height = pages * h + 'px'
  const cols = root.querySelector<HTMLElement>('.cols'), bg = root.querySelector<HTMLElement>('.sidebg')
  if (cols && bg) {
    const ct = cols.getBoundingClientRect().top - top0()
    bg.style.height = pages * h - ct - (d.tone === 'line' ? my : 0) + 'px'
  }
  return pages
}
