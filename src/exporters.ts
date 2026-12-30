import { type Entry, type Field, type Resume, type Run, type Section, dateRange, entryBlank, kindOf, parseInline, plain, safeUrl, sectionBlank, shortUrl } from './model'
import { parseArr } from './design'
import { DOC_CSS, arrFor, docHTML, esc, linkText } from './render'

const live = (r: Resume) => r.sections.filter(s => !s.hidden && !sectionBlank(s))
const items = (s: Section) => s.entries.filter(e => !e.hidden && !entryBlank(e))
const contactList = (r: Resume) => {
  const b = r.basics
  return [b.phone && { t: b.phone.trim(), h: '' }, b.email && { t: b.email.trim(), h: 'mailto:' + b.email.trim() }, b.location && { t: b.location.trim(), h: '' },
    ...b.links.filter(l => safeUrl(l.url)).map(l => ({ t: l.label.trim() || shortUrl(l.url), h: safeUrl(l.url) }))].filter(Boolean) as { t: string; h: string }[]
}

/** Lines of an entry in the order the chosen layout shows them. */
function rows(e: Entry, s: Section, r: Resume): { l: { k: Field; t: string }[]; r: { k: Field; t: string }[] }[] {
  const val = (k: Field) => k === 'date' ? dateRange(e) : k === 'link' ? [e.url, e.url2].filter(u => safeUrl(u)).join(' ') : (e[k] as string).trim()
  return parseArr(arrFor(s.type, r.design)).map(l => ({ l: l.l.map(k => ({ k, t: val(k) })).filter(x => x.t), r: l.r.map(k => ({ k, t: val(k) })).filter(x => x.t) })).filter(l => l.l.length || l.r.length)
}

/* ---------- plain text and Markdown ---------- */
export function toText(r: Resume): string {
  const out = [r.basics.name, r.basics.role, contactList(r).map(c => c.t).join(' | ')].filter(x => x.trim())
  for (const s of live(r)) {
    out.push('', s.title.toUpperCase())
    const k = kindOf(s)
    if (k === 'text') out.push(plain(s.text.trim()))
    else if (k === 'skills') s.skills.filter(x => x.items.trim()).forEach(x => out.push(`${x.label.trim() ? x.label.trim() + ': ' : ''}${plain(x.items)}`))
    else if (k === 'list') s.list.filter(x => x.trim()).forEach(x => out.push('- ' + plain(x)))
    else items(s).forEach((e, i) => {
      if (i) out.push('')
      rows(e, s, r).forEach(l => out.push([l.l, l.r].map(c => c.map(x => plain(x.t)).join(' | ')).filter(Boolean).join(' | ')))
      e.bullets.filter(b => b.trim()).forEach(b => out.push('- ' + plain(b)))
    })
  }
  return out.join('\n') + '\n'
}
export function toMarkdown(r: Resume): string {
  const c = contactList(r).map(x => (x.h ? `[${x.t}](${x.h})` : x.t)).join(' | ')
  const out = [`# ${r.basics.name || 'Resume'}`, r.basics.role && `**${r.basics.role}**`, c].filter(Boolean) as string[]
  for (const s of live(r)) {
    out.push(`\n## ${s.title}`)
    const k = kindOf(s)
    if (k === 'text') out.push(s.text.trim())
    else if (k === 'skills') s.skills.filter(x => x.items.trim()).forEach(x => out.push(`- ${x.label.trim() ? `**${x.label.trim()}:** ` : ''}${x.items}`))
    else if (k === 'list') s.list.filter(x => x.trim()).forEach(x => out.push('- ' + x))
    else items(s).forEach(e => {
      const show = (x: { k: Field; t: string }) => x.k === 'link' ? x.t.split(' ').map(u => `[${linkText(u)}](${safeUrl(u)})`).join(' · ') : x.t
      rows(e, s, r).forEach((l, i) => {
        const t = [...l.l, ...l.r].map(show).join(' | ')
        out.push(i ? `*${t}*  ` : `\n### ${t}`)
      })
      e.bullets.filter(b => b.trim()).forEach((b, i) => out.push(`${i ? '' : '\n'}- ${b}`))
    })
  }
  return out.join('\n') + '\n'
}

/* ---------- LaTeX, on Jake Gutierrez's MIT template ---------- */
const TEX: Record<string, string> = { '\\': '\\textbackslash{}', '{': '\\{', '}': '\\}', '&': '\\&', '%': '\\%', $: '\\$', '#': '\\#', _: '\\_', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}',
  '₹': 'Rs. ', '→': '$\\rightarrow$', '≈': '$\\approx$', '≤': '$\\leq$', '≥': '$\\geq$', '×': '$\\times$', '−': '$-$', '•': '$\\bullet$', '·': '$\\cdot$', '|': '$|$', '<': '$<$', '>': '$>$', '–': '--', '—': '---', '“': '``', '”': "''", '‘': '`', '’': "'", '…': '\\ldots{}', '"': "''", '\u00a0': '~' }
export const texEsc = (s: string) => s.replace(/(^|[\s(])"(?=\S)/g, '$1“').replace(/[\\{}&%$#_~^₹→≈≤≥×−•·|<>–—“”‘’…"\u00a0]/g, c => TEX[c])
const texUrl = (u: string) => u.replace(/[\\{}\s]/g, c => encodeURIComponent(c)).replace(/([%#&])/g, '\\$1')
const texRuns = (rs: Run[]) => rs.map(x => { const t = texEsc(x.t); return x.href ? `\\href{${texUrl(x.href)}}{\\underline{${t}}}` : x.b ? `\\textbf{${t}}` : x.i ? `\\emph{${t}}` : t }).join('')
const tex = (s: string) => texRuns(parseInline(s.trim()))
export function toLatex(r: Resume): string {
  const d = r.design, sep = { '|': ' $|$ ', ',': ', ', '·': ' $\\cdot$ ', '–': ' -- ' }[d.sep] ?? ', '
  const cell = (c: { k: Field; t: string }[], first: boolean) => c.map((x, i) => {
    const t = x.k === 'link' ? x.t.split(' ').map(u => `\\href{${texUrl(safeUrl(u))}}{\\underline{${texEsc(linkText(u))}}}`).join(' $\\cdot$ ') : tex(x.t)
    return first && i === 0 && x.k !== 'link' ? `\\textbf{${t}}` : first && x.k === 'tech' ? `\\emph{${t}}` : t
  }).join(sep)
  const cc = contactList(r).map(c => c.h ? `\\href{${texUrl(c.h)}}{\\underline{${texEsc(c.t)}}}` : texEsc(c.t)).join(' $|$ ')
  const align = d.header === 'left' || d.header === 'banner' ? 'flushleft' : d.header === 'right' ? 'flushright' : 'center'
  const body: string[] = []
  for (const s of live(r)) {
    const k = kindOf(s)
    body.push(`\n%-----------${s.title.toUpperCase().replace(/[^A-Z0-9 ]/g, '')}-----------\n\\section{${texEsc(s.title)}}`)
    const simple = (xs: string[]) => body.push('  \\begin{itemize}[leftmargin=0.15in, label={}]\n    \\small{\\item{\n' + xs.map(x => '      ' + x).join(' \\\\\n') + '\n    }}\n  \\end{itemize}')
    if (k === 'text') simple(s.text.trim().split(/\n+/).filter(t => t.trim()).map(tex))
    else if (k === 'skills') simple(s.skills.filter(x => x.items.trim()).map(x => `${x.label.trim() ? `\\textbf{${texEsc(x.label.trim())}}{: ` : '{'}${tex(x.items)}}`))
    else if (k === 'list') {
      const xs = s.list.filter(x => x.trim()).map(tex)
      if (s.type === 'achievements') body.push('  \\resumeItemListStart\n' + xs.map(x => `    \\resumeItem{${x}}`).join('\n') + '\n  \\resumeItemListEnd')
      else simple([xs.join(', ')])
    } else {
      body.push('  \\resumeSubHeadingListStart')
      for (const e of items(s)) {
        const ls = rows(e, s, r), arrHasLink = parseArr(arrFor(s.type, d)).some(l => [...l.l, ...l.r].includes('link'))
        const args = ls.map((l, i) => [cell(l.l, i === 0), cell(l.r, false)])
        if (args.length && !arrHasLink && safeUrl(e.url)) { const t = `\\textbf{${tex(e.title)}}`; args[0][0] = args[0][0].replace(t, () => `\\href{${texUrl(safeUrl(e.url))}}{${t}}`) }
        if (args.length === 1) body.push(`    \\resumeProjectHeading\n      {${args[0][0]}}{${args[0][1]}}`)
        else if (args.length) {
          body.push(`    \\resumeSubheading\n      {${args[0][0]}}{${args[0][1]}}\n      {${args[1][0]}}{${args[1][1]}}`)
          if (args[2]) body.push(`    \\resumeSubSubheading\n      {${args[2][0]}}{${args[2][1]}}`)
        }
        const bs = e.bullets.filter(b => b.trim())
        if (bs.length) body.push('      \\resumeItemListStart\n' + bs.map(b => `        \\resumeItem{${tex(b)}}`).join('\n') + '\n      \\resumeItemListEnd')
      }
      body.push('  \\resumeSubHeadingListEnd')
    }
  }
  return `%-------------------------
% Resume in LaTeX, exported from Onepager
% Template: Jake Gutierrez, https://github.com/jakegut/resume (MIT License)
% Based off of: https://github.com/sb2nov/resume
%-------------------------
\\documentclass[${d.paper === 'letter' ? 'letterpaper' : 'a4paper'},11pt]{article}

\\usepackage[T1]{fontenc}
\\usepackage[utf8]{inputenc}
\\usepackage{lmodern}
\\usepackage{latexsym}
\\usepackage[empty]{fullpage}
\\usepackage{titlesec}
\\usepackage[usenames,dvipsnames]{color}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\usepackage{fancyhdr}
\\usepackage[english]{babel}
\\usepackage{tabularx}
\\input{glyphtounicode}

\\pagestyle{fancy}
\\fancyhf{}
\\fancyfoot{}
\\renewcommand{\\headrulewidth}{0pt}
\\renewcommand{\\footrulewidth}{0pt}

\\addtolength{\\oddsidemargin}{-0.5in}
\\addtolength{\\evensidemargin}{-0.5in}
\\addtolength{\\textwidth}{1in}
\\addtolength{\\topmargin}{-.5in}
\\addtolength{\\textheight}{1.0in}

\\urlstyle{same}
\\raggedbottom
\\raggedright
\\setlength{\\tabcolsep}{0in}

\\titleformat{\\section}{
  \\vspace{-4pt}\\scshape\\raggedright\\large
}{}{0em}{}[\\color{black}\\titlerule \\vspace{-5pt}]

% Keeps the PDF text machine readable for hiring software
\\pdfgentounicode=1

\\newcommand{\\resumeItem}[1]{\\item\\small{{#1 \\vspace{-2pt}}}}
\\newcommand{\\resumeSubheading}[4]{
  \\vspace{-2pt}\\item
    \\begin{tabular*}{0.97\\textwidth}[t]{l@{\\extracolsep{\\fill}}r}
      #1 & #2 \\\\
      \\textit{\\small#3} & \\textit{\\small #4} \\\\
    \\end{tabular*}\\vspace{-7pt}
}
\\newcommand{\\resumeSubSubheading}[2]{
    \\item
    \\begin{tabular*}{0.97\\textwidth}{l@{\\extracolsep{\\fill}}r}
      \\textit{\\small#1} & \\textit{\\small #2} \\\\
    \\end{tabular*}\\vspace{-7pt}
}
\\newcommand{\\resumeProjectHeading}[2]{
    \\item
    \\begin{tabular*}{0.97\\textwidth}{l@{\\extracolsep{\\fill}}r}
      \\small#1 & #2 \\\\
    \\end{tabular*}\\vspace{-7pt}
}
\\renewcommand\\labelitemii{$\\vcenter{\\hbox{\\tiny$\\bullet$}}$}
\\newcommand{\\resumeSubHeadingListStart}{\\begin{itemize}[leftmargin=0.15in, label={}]}
\\newcommand{\\resumeSubHeadingListEnd}{\\end{itemize}}
\\newcommand{\\resumeItemListStart}{\\begin{itemize}[label={$\\vcenter{\\hbox{\\tiny$\\bullet$}}$}]}
\\newcommand{\\resumeItemListEnd}{\\end{itemize}\\vspace{-5pt}}

\\begin{document}

\\begin{${align}}
    \\textbf{\\Huge ${d.nameCase === 'upper' ? texEsc(r.basics.name.toUpperCase()) : texEsc(r.basics.name)}} \\\\ \\vspace{1pt}${d.showRole && r.basics.role.trim() ? `\n    ${texEsc(r.basics.role)} \\\\ \\vspace{1pt}` : ''}
    \\small ${cc || '\\mbox{}'}
\\end{${align}}
${body.join('\n')}

\\end{document}
`
}

/* ---------- web page ---------- */
export function toHTML(r: Resume): string {
  const t = `<h1>${esc(r.basics.name)}</h1>`
  const run = (s: string) => parseInline(s).map(x => { const y = esc(x.t); return x.href ? `<a href="${esc(x.href)}">${y}</a>` : x.b ? `<strong>${y}</strong>` : x.i ? `<em>${y}</em>` : y }).join('')
  const secs = live(r).map(s => {
    const k = kindOf(s)
    let b = ''
    if (k === 'text') b = s.text.split(/\n+/).filter(x => x.trim()).map(x => `<p>${run(x)}</p>`).join('')
    else if (k === 'skills') b = `<dl>${s.skills.filter(x => x.items.trim()).map(x => `<div><dt>${esc(x.label)}</dt><dd>${run(x.items)}</dd></div>`).join('')}</dl>`
    else if (k === 'list') b = `<ul>${s.list.filter(x => x.trim()).map(x => `<li>${run(x)}</li>`).join('')}</ul>`
    else b = items(s).map(e => `<article><header><h3>${safeUrl(e.url) ? `<a href="${esc(safeUrl(e.url))}">${run(e.title || e.org)}</a>` : run(e.title || e.org)}</h3><time>${esc(dateRange(e))}</time></header><p class="sub">${[e.title ? e.org : '', e.loc, e.score, e.tech].filter(x => x.trim()).map(run).join(' · ')}${safeUrl(e.url2) ? ` · <a href="${esc(safeUrl(e.url2))}">Live</a>` : ''}</p>${e.bullets.some(x => x.trim()) ? `<ul>${e.bullets.filter(x => x.trim()).map(x => `<li>${run(x)}</li>`).join('')}</ul>` : ''}</article>`).join('')
    return `<section><h2>${esc(s.title)}</h2>${b}</section>`
  }).join('\n')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(r.basics.name || 'Resume')}</title>
<style>
:root{color-scheme:light dark;--ac:${r.design.accent}}@media(prefers-color-scheme:dark){:root{--ac:#9db8f5}}
*{box-sizing:border-box}body{margin:0 auto;max-width:760px;padding:clamp(28px,7vw,72px) 20px;font:17px/1.6 system-ui,sans-serif}
h1{font-size:clamp(34px,8vw,52px);line-height:1.05;margin:0 0 8px}h2{font-size:22px;margin:44px 0 12px;color:var(--ac)}h3{font-size:18px;margin:0}
a{color:var(--ac)}.contact{display:flex;flex-wrap:wrap;gap:6px 18px;margin:16px 0 0}article{margin:0 0 22px}article header{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 16px}
.sub,time{opacity:.75;margin:0}ul{margin:6px 0 0;padding-left:20px}li{margin:4px 0}dl{margin:0}dl div{margin:0 0 8px}dt{font-weight:700}dd{margin:0}
</style></head><body><header>${t}${r.basics.role.trim() ? `<p class="sub">${esc(r.basics.role)}</p>` : ''}<div class="contact">${contactList(r).map(c => c.h ? `<a href="${esc(c.h)}">${esc(c.t)}</a>` : `<span>${esc(c.t)}</span>`).join('')}</div></header>
${secs}
</body></html>
`
}
export const printable = (r: Resume) => `<style>${DOC_CSS}</style>${docHTML(r)}`

/* ---------- JSON Resume standard ---------- */
export function toJsonResume(r: Resume): object {
  const of = (t: Section['type']) => live(r).filter(s => s.type === t)
  const es = (t: Section['type']) => of(t).flatMap(items)
  const hl = (e: Entry) => e.bullets.filter(b => b.trim()).map(plain)
  return {
    $schema: 'https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json',
    basics: { name: r.basics.name, label: r.basics.role, email: r.basics.email, phone: r.basics.phone, summary: of('summary').map(s => plain(s.text)).join('\n'), location: { address: r.basics.location },
      profiles: r.basics.links.filter(l => safeUrl(l.url)).map(l => ({ network: l.label || shortUrl(l.url).split('/')[0], url: safeUrl(l.url) })) },
    work: es('experience').map(e => ({ name: plain(e.org), position: plain(e.title), location: e.loc, url: safeUrl(e.url), startDate: e.start, endDate: e.end, highlights: hl(e) })),
    volunteer: es('leadership').map(e => ({ organization: plain(e.org), position: plain(e.title), startDate: e.start, endDate: e.end, highlights: hl(e) })),
    education: es('education').map(e => ({ institution: plain(e.org), area: plain(e.title), studyType: '', startDate: e.start, endDate: e.end, score: e.score, courses: of('coursework').flatMap(s => s.list).filter(Boolean) })),
    awards: of('achievements').flatMap(s => s.list).filter(x => x.trim()).map(x => ({ title: plain(x) })),
    certificates: es('certifications').map(e => ({ name: plain(e.title), issuer: plain(e.org), date: e.end || e.start, url: safeUrl(e.url) })),
    publications: es('publications').map(e => ({ name: plain(e.title), publisher: plain(e.org), releaseDate: e.end, url: safeUrl(e.url) })),
    skills: of('skills').flatMap(s => s.skills).filter(x => x.items.trim()).map(x => ({ name: x.label, keywords: x.items.split(',').map(y => y.trim()).filter(Boolean) })),
    languages: of('languages').flatMap(s => s.list).filter(x => x.trim()).map(x => ({ language: plain(x) })),
    interests: of('interests').flatMap(s => s.list).filter(x => x.trim()).map(x => ({ name: plain(x) })),
    projects: es('projects').map(e => ({ name: plain(e.title), keywords: e.tech.split(',').map(y => y.trim()).filter(Boolean), startDate: e.start, endDate: e.end, url: safeUrl(e.url) || safeUrl(e.url2), highlights: hl(e) })),
  }
}

/* ---------- Word ---------- */
export async function toDocx(r: Resume): Promise<Blob> {
  const D = await import('docx'), d = r.design
  const W: Record<string, string> = { 'latin-modern': 'Cambria', 'source-serif': 'Cambria', 'eb-garamond': 'Garamond', crimson: 'Garamond', tinos: 'Times New Roman', 'pt-serif': 'Georgia', 'plex-serif': 'Cambria', 'libre-baskerville': 'Georgia', arimo: 'Arial', inter: 'Arial', roboto: 'Arial' }
  const font = W[d.font] ?? 'Calibri', sz = Math.round(d.size * 2), mm = (v: number) => Math.round((v / 25.4) * 1440)
  const pw = d.paper === 'letter' ? 12240 : 11906, ph = d.paper === 'letter' ? 15840 : 16838, right = pw - 2 * mm(d.mx)
  const color = d.colorHead ? d.accent.slice(1) : undefined
  type O = { bold?: boolean; italics?: boolean; size?: number }
  const link = (t: string, h: string, o: O = {}) => new D.ExternalHyperlink({ link: h, children: [new D.TextRun({ text: t, font, size: sz, underline: {}, ...o })] })
  const runs = (s: string, o: O = {}) => parseInline(s.trim()).map(x => x.href ? link(x.t, x.href, o) : new D.TextRun({ text: x.t, font, size: sz, ...o, bold: x.b || o.bold, italics: x.i || o.italics }))
  const T = (t: string, o: O = {}) => new D.TextRun({ text: t, font, size: sz, ...o })
  const kids: InstanceType<typeof D.Paragraph>[] = []
  const align = ['left', 'split', 'inline', 'banner', 'stack'].includes(d.header) ? D.AlignmentType.LEFT : d.header === 'right' ? D.AlignmentType.RIGHT : D.AlignmentType.CENTER
  kids.push(new D.Paragraph({ alignment: align, heading: D.HeadingLevel.TITLE, spacing: { after: 20 }, children: [new D.TextRun({ text: r.basics.name, font, bold: true, color: d.colorName ? d.accent.slice(1) : '000000', size: Math.round(sz * d.nameSize * 0.9), smallCaps: d.nameCase === 'smallcaps', allCaps: d.nameCase === 'upper' })] }))
  if (d.showRole && r.basics.role.trim()) kids.push(new D.Paragraph({ alignment: align, children: [T(r.basics.role)] }))
  kids.push(new D.Paragraph({ alignment: align, spacing: { after: 60 }, children: contactList(r).flatMap((c, i) => [...(i ? [T(' | ')] : []), c.h ? link(c.t, c.h) : T(c.t)]) }))
  const sep = { '|': ' | ', ',': ', ', '·': ' · ', '–': ' – ' }[d.sep] ?? ', '
  for (const s of live(r)) {
    const k = kindOf(s)
    kids.push(new D.Paragraph({ heading: D.HeadingLevel.HEADING_1, keepNext: true, spacing: { before: Math.round(d.gapSec * 20), after: 60 },
      border: d.heading === 'plain' ? undefined : { bottom: { style: D.BorderStyle.SINGLE, size: 5, space: 1, color: color ?? '000000' } },
      children: [new D.TextRun({ text: s.title, font, size: Math.round(sz * d.headSize), bold: d.headBold, color: color ?? '000000', smallCaps: d.headCase === 'smallcaps', allCaps: d.headCase === 'upper' })] }))
    const bullet = (t: string) => kids.push(new D.Paragraph({ numbering: { reference: 'dots', level: 0 }, spacing: { after: Math.round(d.gapBullet * 12) }, children: runs(t) }))
    if (k === 'text') s.text.split(/\n+/).filter(t => t.trim()).forEach(t => kids.push(new D.Paragraph({ children: runs(t) })))
    else if (k === 'skills') s.skills.filter(x => x.items.trim()).forEach(x => kids.push(new D.Paragraph({ children: [...(x.label.trim() ? [T(x.label.trim() + ': ', { bold: true })] : []), ...runs(x.items)] })))
    else if (k === 'list') { const xs = s.list.filter(x => x.trim()); if (s.type === 'achievements') xs.forEach(bullet); else kids.push(new D.Paragraph({ children: runs(xs.join(', ')) })) }
    else items(s).forEach((e, n) => {
      const ls = rows(e, s, r)
      ls.forEach((l, i) => {
        const part = (c: { k: Field; t: string }[], left: boolean) => c.flatMap((x, j) => {
          const o: O = i === 0 ? { bold: left && j === 0, italics: x.k === 'tech', size: Math.round(sz * 1.08) } : { italics: true }
          const v = x.k === 'link' ? x.t.split(' ').flatMap((u, q) => [...(q ? [T(' · ', o)] : []), link(linkText(u), safeUrl(u), o)]) : runs(x.t, o)
          return j ? [T(sep, { size: o.size }), ...v] : v
        })
        kids.push(new D.Paragraph({ keepNext: i < ls.length - 1 || e.bullets.some(b => b.trim()), spacing: { before: i === 0 && n ? Math.round(d.gapEntry * 20) : 0 }, tabStops: [{ type: D.TabStopType.RIGHT, position: right }],
          children: [...part(l.l, true), ...(l.r.length ? [new D.TextRun({ children: [new D.Tab()] }), ...part(l.r, false)] : [])] }))
      })
      e.bullets.filter(b => b.trim()).forEach(bullet)
    })
  }
  const doc = new D.Document({ title: `${r.basics.name} - Resume`, creator: r.basics.name || 'Onepager',
    numbering: { config: [{ reference: 'dots', levels: [{ level: 0, format: D.LevelFormat.BULLET, text: '•', alignment: D.AlignmentType.LEFT, style: { paragraph: { indent: { left: 300, hanging: 200 } } } }] }] },
    sections: [{ properties: { page: { size: { width: pw, height: ph }, margin: { top: mm(d.my), bottom: mm(d.my), left: mm(d.mx), right: mm(d.mx) } } }, children: kids }] })
  return D.Packer.toBlob(doc)
}

export const fileBase = (r: Resume, what = 'Resume') => {
  const n = r.basics.name.trim().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '')
  return n ? `${n}_${what}` : what
}
