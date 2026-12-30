import { type Resume, type SecType, type Section, SECS, newBasics, newEntry, newLetter, newSection, normalise, uid } from './model'
import { JAKE, fixDesign } from './design'

/* ---------- plain text -> resume ---------- */
const HEAD: [RegExp, SecType][] = [
  [/^(professional |career |executive )?(summary|profile|objective|about( me)?|career objective)$/i, 'summary'],
  [/^(education|academic (background|qualifications?|details)|educational qualifications?|academics)$/i, 'education'],
  [/^((work|professional|relevant|industry|internship) )?(experiences?|employment( history)?|work history|internships?)( ?(&|and) internships?)?$/i, 'experience'],
  [/^((academic|personal|key|selected|technical|notable|side) )?projects?$/i, 'projects'],
  [/^((technical|key|core|professional|top) )?(skills?|competenc(y|ies)|technologies|tech stack)( ?(&|and) (tools|interests|abilities|technologies))?$/i, 'skills'],
  [/^(positions? of responsibility|leadership( experience)?|extra-?curriculars?( activities)?|activities|volunteer(ing)?( experience)?|leadership ?(&|and) activities)$/i, 'leadership'],
  [/^(achievements?|awards?|honou?rs?|accomplishments?|honou?rs? ?(&|and) awards?|awards? ?(&|and) (honou?rs?|achievements?)|honors-awards)$/i, 'achievements'],
  [/^(certifications?|certificates?|licen[sc]es? ?(&|and) certifications?|courses ?(&|and) certifications?)$/i, 'certifications'],
  [/^(relevant )?(coursework|courses)$/i, 'coursework'],
  [/^(publications?|research papers?|papers)$/i, 'publications'],
  [/^(coding profiles?|competitive programming)$/i, 'profiles'],
  [/^languages?( known)?$/i, 'languages'],
  [/^(interests?|hobbies|hobbies ?(&|and) interests?)$/i, 'interests'],
]
const headingOf = (l: string): SecType | null => {
  const t = l.replace(/[:\s]+$/, '').trim()
  if (t.length > 45 || !t) return null
  return HEAD.find(([re]) => re.test(t))?.[1] ?? null
}
const MON = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?'
const POINT = `(?:${MON}\\s*['’,]?\\s*(?:\\d{4}|\\d{2})|\\d{1,2}/\\d{4}|(?:summer|winter|spring|fall|autumn)\\s+\\d{4}|(?:19|20)\\d{2})`
const RANGE = new RegExp(`(${POINT})\\s*(?:-|–|—|to|until)\\s*(${POINT}|present|current|now|ongoing|expected\\s+${POINT})`, 'i')
const SINGLE = new RegExp(`(?:^|[\\s|,(])((?:expected\\s+)?${POINT})\\)?$`, 'i')
const BUL = /^\s*(?:[•●▪◦‣∙·*○■–-]|\uf0b7)\s+/
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/
const PHONE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?)?\d{3,5}[\s.-]?\d{3,5}(?:[\s.-]?\d{2,5})?/
const URLRE = /(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|net|io|dev|in|me|app|ai|co|edu|tech|xyz|site|page|sh)(?:\/[^\s|,;)]*)?/gi
const SCORE = /\b(?:c?gpa|sgpa|percentage|score|marks)\b\s*[:\-–]?\s*\d+(?:\.\d+)?\s*(?:\/\s*\d+(?:\.\d+)?|%)?|\b\d{2}(?:\.\d+)?\s*%/i
const PLACE = /^[\p{L}. ]+,\s*[\p{L}. ]+$|^(remote|hybrid)$/iu
const SPLIT = /\s{3,}|\t+|\s+\|\s+|\s+·\s+/

export function parseText(raw: string): Resume {
  const lines = raw.replace(/\r/g, '').split('\n').map(l => l.replace(/\u00a0/g, ' ').replace(/[\u200b\ufeff]/g, '').trimEnd())
  const first = lines.findIndex(l => headingOf(l.trim()))
  const top = (first < 0 ? lines.slice(0, 8) : lines.slice(0, first)).map(l => l.trim()).filter(Boolean)
  const basics = newBasics(), topText = top.join('\n')
  basics.email = topText.match(EMAIL)?.[0] ?? raw.match(EMAIL)?.[0] ?? ''
  const noMail = topText.replace(new RegExp(EMAIL.source, 'g'), ' ')
  const urls = [...new Set((noMail.match(URLRE) ?? []).map(u => u.replace(/[.,]$/, '')))]
  basics.links = urls.map(url => ({ id: uid(), label: '', url }))
  const ph = noMail.replace(URLRE, ' ').match(new RegExp(PHONE.source, 'g'))?.find(p => { const n = p.replace(/\D/g, '').length; return n >= 8 && n <= 14 })
  basics.phone = ph?.trim() ?? ''
  const free = top.flatMap(l => l.split(/\s+[|•·]\s+|\s{3,}|\t/)).map(x => x.trim()).filter(x => x && !EMAIL.test(x) && !(x.match(URLRE)?.length) && x !== ph && !/^[+\d\s().-]+$/.test(x))
  basics.name = free[0] && /\p{L}/u.test(free[0]) && free[0].length < 60 ? free[0].replace(/[,|]$/, '') : ''
  const rest = free.slice(1)
  const loc = rest.findIndex(x => PLACE.test(x) && x.length < 50)
  if (loc >= 0) basics.location = rest.splice(loc, 1)[0]
  const role = rest.findIndex(x => x.length < 60 && !/[.:]$/.test(x))
  if (role >= 0) basics.role = rest.splice(role, 1)[0]

  const sections: Section[] = []
  const long = rest.filter(x => x.length >= 60).join(' ')
  if (long) sections.push(newSection('summary', { text: long }))
  let cur: { s: Section; body: string[] } | null = null
  const blocks: { s: Section; body: string[] }[] = []
  for (const l of first < 0 ? [] : lines.slice(first)) {
    const t = headingOf(l.trim())
    if (t && !BUL.test(l)) { cur = { s: newSection(t, { title: tidyTitle(l) }), body: [] }; blocks.push(cur) } else if (l.trim()) cur?.body.push(l)
  }
  for (const { s, body } of blocks) { fill(s, body); sections.push(s) }
  return normalise({ name: basics.name ? `${basics.name} (imported)` : 'Imported resume', basics, sections, design: JAKE, letter: newLetter() }, fixDesign)
}
const tidyTitle = (l: string) => { const t = l.replace(/[:\s]+$/, '').trim(); return t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s&-])\p{L}/gu, c => c.toUpperCase()).replace(/\b(Of|And|The)\b/g, w => w.toLowerCase()) : t }

function fill(s: Section, body: string[]) {
  const kind = SECS[s.type].kind
  // glue wrapped bullet lines back together
  const joined: { t: string; b: boolean }[] = []
  for (const l of body) {
    const b = BUL.test(l), t = l.replace(BUL, '').trim()
    const prev = joined[joined.length - 1]
    const cont = !b && prev?.b && !RANGE.test(l) && !SPLIT.test(l.trim()) && (/^[a-z0-9(%]/.test(t) || (prev.t.length > 75 && !/[.!?]$/.test(prev.t) && !SINGLE.test(t) && !looksHead(t)))
    if (cont) prev.t += (prev.t.endsWith('-') ? '' : ' ') + t
    else joined.push({ t: b ? t : l.trim(), b })
  }
  if (kind === 'text') { s.text = joined.map(j => j.t).join(' '); return }
  if (kind === 'list') { s.list = joined.flatMap(j => s.type === 'achievements' || j.b && !/,/.test(j.t) ? [j.t] : j.t.split(/,(?![^(]*\))/)).map(x => x.trim()).filter(Boolean); return }
  if (kind === 'skills') {
    for (const j of joined) {
      const m = j.t.match(/^([^:]{2,40}):\s*(.+)$/)
      const last = s.skills[s.skills.length - 1]
      if (m) s.skills.push({ id: uid(), label: m[1].trim(), items: m[2].trim() })
      else if (last && last.label && !j.b && /,/.test(j.t) ) last.items += (last.items.endsWith(',') ? ' ' : ', ') + j.t
      else if (last && !last.label) last.items += ', ' + j.t
      else s.skills.push({ id: uid(), label: '', items: j.t })
    }
    return
  }
  // entries: a run of non-bullet lines is a heading, the bullets after it belong to it
  type G = { head: string[]; bullets: string[] }
  const groups: G[] = []
  let g: G | null = null
  for (const j of joined) {
    if (j.b) { if (!g) groups.push(g = { head: [], bullets: [] }); g.bullets.push(j.t); continue }
    const dated = RANGE.test(j.t) || SINGLE.test(j.t)
    const headDated = g?.head.some(h => RANGE.test(h) || SINGLE.test(h))
    if (!g || g.bullets.length || (dated && headDated) || g.head.length >= 3) groups.push(g = { head: [], bullets: [] })
    g.head.push(j.t)
  }
  // an undated line that directly precedes the next group's date belongs to that next group
  for (let i = 0; i < groups.length - 1; i++) {
    const a = groups[i], b = groups[i + 1]
    if (!a.bullets.length && a.head.length >= 3 && b.head.length === 1 && !RANGE.test(a.head[a.head.length - 1])) b.head.unshift(a.head.pop()!)
  }
  for (const q of groups) {
    const e = newEntry({ bullets: q.bullets })
    const parts: string[][] = []
    for (let h of q.head) {
      const m = h.match(RANGE), one = !m && h.match(SINGLE)
      if (m && !e.end) { e.start = m[1].trim(); e.end = m[2].trim(); h = h.replace(m[0], '   ') } else if (one && !e.end) { e.end = one[1].trim(); h = h.slice(0, h.length - one[0].length) + '   ' }
      const sc = h.match(SCORE)
      if (sc && !e.score && s.type === 'education') { e.score = sc[0].trim(); h = h.replace(sc[0], '   ') }
      for (const u of h.match(URLRE) ?? []) if (/\/|github|\.(app|dev|io)$/i.test(u) && !/^(node|next|vue|express|socket|asp|three|d3)\./i.test(u)) { if (!e.url) e.url = u; else if (!e.url2) e.url2 = u; h = h.replace(u, '   ') }
      const ps = h.split(SPLIT).map(x => x.replace(/^[\s|,·–—()-]+|[\s|,·–—(]+$/g, '').trim()).filter(x => x && !/^(code|live|link|demo|github)$/i.test(x))
      if (ps.length) parts.push(ps)
    }
    const flat = parts.map(ps => ps.filter((x, i) => { if (!e.loc && PLACE.test(x) && x.length < 40 && s.type !== 'projects' && (i > 0 || (parts.length > 2 && ps === parts[parts.length - 1]))) { e.loc = x; return false } return true })).filter(p => p.length)
    if (s.type === 'projects') {
      e.title = flat[0]?.[0] ?? ''
      e.tech = [...(flat[0]?.slice(1) ?? []), ...flat.slice(1).flat()].join(', ')
    } else if (s.type === 'education') {
      const all = flat.flat(), deg = all.findIndex(x => /\b(b\.?\s?tech|m\.?\s?tech|b\.?\s?e\b|b\.?\s?sc|m\.?\s?sc|bca|mca|bachelor|master|ph\.?d|diploma|class|grade|hsc|ssc|xii|x\b|10th|12th|degree|intermediate|associate|minor|high school$)/i.test(x))
      e.title = deg >= 0 ? all.splice(deg, 1)[0] : all.splice(1, 1)[0] ?? ''
      e.org = all.shift() ?? ''
      if (all.length) e.loc ||= all.join(', ')
    } else {
      const all = flat.flat()
      e.title = all[0] ?? ''; e.org = all[1] ?? ''
      if (all.length > 2) e.tech = all.slice(2).join(', ')
      if (s.type === 'profiles') { e.score = e.org; e.org = '' }
      const ORG = /\b(inc|ltd|llc|labs?|technologies|solutions|university|institute|college|pvt|corp|company|systems|club|society)\b/i, ROLE = /\b(intern|engineer|developer|assistant|lead|manager|analyst|head|member|coordinator|volunteer|president|secretary|designer|researcher|trainee|consultant|mentor)\b/i
      if (s.type !== 'certifications' && s.type !== 'publications' && ROLE.test(e.org) && !ROLE.test(e.title) || (ORG.test(e.title) && ROLE.test(e.org))) [e.title, e.org] = [e.org, e.title]
    }
    s.entries.push(e)
  }
}
const looksHead = (t: string) => t.length < 60 && /^[A-Z]/.test(t) && /\|/.test(t)

/* ---------- JSON Resume -> resume ---------- */
export function fromJsonResume(j: any): Resume {
  const b = j.basics ?? {}, S = (v: any) => (typeof v === 'string' || typeof v === 'number' ? String(v) : ''), L = (v: any): any[] => (Array.isArray(v) ? v : [])
  const MM = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const D = (v: any) => { const m = S(v).match(/^(\d{4})-(\d{2})/); return m ? `${MM[+m[2] - 1] ?? ''} ${m[1]}`.trim() : S(v) }
  const end = (e: any) => D(e.endDate) || (e.startDate ? 'Present' : '')
  const secs: Section[] = []
  const add = (t: SecType, p: Partial<Section>, n: number) => { if (n) secs.push(newSection(t, p)) }
  if (S(b.summary)) add('summary', { text: S(b.summary) }, 1)
  const ent = (xs: any[], f: (e: any) => any) => ({ entries: xs.map(e => newEntry(f(e))) })
  const hl = (e: any) => [...(S(e.summary) && !L(e.highlights).length ? [S(e.summary)] : []), ...L(e.highlights).map(S)]
  add('education', ent(L(j.education), e => ({ org: S(e.institution), title: [S(e.studyType), S(e.area)].filter(Boolean).join(' in '), start: D(e.startDate), end: D(e.endDate), score: S(e.score ?? e.gpa) })), L(j.education).length)
  add('experience', ent(L(j.work), e => ({ title: S(e.position), org: S(e.name ?? e.company), loc: S(e.location), url: S(e.url ?? e.website), start: D(e.startDate), end: end(e), bullets: hl(e) })), L(j.work).length)
  add('projects', ent(L(j.projects), e => ({ title: S(e.name), tech: L(e.keywords).map(S).join(', '), url: S(e.url), start: D(e.startDate), end: D(e.endDate), bullets: L(e.highlights).length ? L(e.highlights).map(S) : S(e.description) ? [S(e.description)] : [] })), L(j.projects).length)
  add('skills', { skills: L(j.skills).map(x => ({ id: uid(), label: L(x.keywords).length ? S(x.name) : '', items: L(x.keywords).map(S).join(', ') || S(x.name) })) }, L(j.skills).length)
  add('leadership', ent(L(j.volunteer), e => ({ title: S(e.position), org: S(e.organization), start: D(e.startDate), end: end(e), url: S(e.url), bullets: hl(e) })), L(j.volunteer).length)
  add('certifications', ent(L(j.certificates), e => ({ title: S(e.name), org: S(e.issuer), end: D(e.date), url: S(e.url) })), L(j.certificates).length)
  add('publications', ent(L(j.publications), e => ({ title: S(e.name), org: S(e.publisher), end: D(e.releaseDate), url: S(e.url ?? e.website) })), L(j.publications).length)
  add('achievements', { list: L(j.awards).map(a => [S(a.title), S(a.awarder)].filter(Boolean).join(', ')) }, L(j.awards).length)
  add('languages', { list: L(j.languages).map(a => [S(a.language), S(a.fluency)].filter(Boolean).join(': ')) }, L(j.languages).length)
  add('interests', { list: L(j.interests).map(a => S(a.name)) }, L(j.interests).length)
  const loc = b.location ?? {}
  return normalise({ name: `${S(b.name) || 'Imported'} (imported)`, sections: secs, design: JAKE, basics: newBasics({ name: S(b.name), role: S(b.label), email: S(b.email), phone: S(b.phone),
    location: S(loc.address) || [S(loc.city), S(loc.region) || S(loc.countryCode)].filter(Boolean).join(', '),
    links: [...L(b.profiles).map(p => ({ id: uid(), label: '', url: S(p.url) || (S(p.username) ? `${S(p.network).toLowerCase()}.com/${S(p.username)}` : '') })), ...(S(b.url ?? b.website) ? [{ id: uid(), label: '', url: S(b.url ?? b.website) }] : [])].filter(l => l.url) }) }, fixDesign)
}

/* ---------- Jake-style LaTeX -> text the parser understands ---------- */
export function texToText(src: string): string {
  let t = src.replace(/(^|[^\\])%.*$/gm, '$1')
  t = t.slice(Math.max(0, t.indexOf('\\begin{document}') + 16))
  const args = (s: string, i: number, n: number): [string[], number] => {
    const out: string[] = []
    while (out.length < n) {
      while (/\s/.test(s[i] ?? '')) i++
      if (s[i] !== '{') break
      let d = 0; const st = i + 1
      for (; i < s.length; i++) { if (s[i] === '\\') { i++; continue } if (s[i] === '{') d++; else if (s[i] === '}' && --d === 0) break }
      out.push(s.slice(st, i)); i++
    }
    return [out, i]
  }
  const cmd = (name: string, n: number, f: (a: string[]) => string) => {
    const re = new RegExp('\\\\' + name + '(?![a-zA-Z])')
    for (let k = 0; k < 2000; k++) { const m = t.match(re); if (!m) break; const [a, e] = args(t, m.index! + m[0].length, n); t = t.slice(0, m.index!) + f([...a, '', '', '', '']) + t.slice(e) }
  }
  cmd('href', 2, a => /^mailto:|^tel:/.test(a[0]) || a[1].includes(a[0].replace(/^https?:\/\/(www\.)?/, '').slice(0, 12)) ? a[1] : `${a[1]} ${a[0]}`)
  cmd('section\\*?', 1, a => `\n\n${a[0]}\n`)
  cmd('resumeSubheading', 4, a => `\n${a[0]} \t ${a[1]}\n${a[2]} \t ${a[3]}\n`)
  cmd('resumeSubSubheading', 2, a => `\n${a[0]} \t ${a[1]}\n`)
  cmd('resumeProjectHeading', 2, a => `\n${a[0]} \t ${a[1]}\n`)
  cmd('resumeItem', 1, a => `\n• ${a[0].replace(/\s+/g, ' ')}\n`); cmd('resumeSubItem', 1, a => `\n• ${a[0].replace(/\s+/g, ' ')}\n`)
  for (const c of ['textbf', 'textit', 'emph', 'underline', 'text', 'textsc', 'small', 'texttt']) cmd(c, 1, a => a[0])
  cmd('vspace\\*?', 1, () => ''); cmd('hspace\\*?', 1, () => ' '); cmd('begin', 1, () => ''); cmd('end', 1, () => '')
  return t.replace(/\[leftmargin[^\]]*\]/g, '').replace(/\$\|\$/g, ' | ').replace(/\\\\(\[[^\]]*\])?/g, '\n').replace(/\\item\b/g, '\n').replace(/\\([&%$#_{}])/g, '\u0001$1').replace(/\\[a-zA-Z]+\*?/g, ' ')
    .replace(/[{}$]/g, m => m).replace(/(^|[^\u0001])[{}$]/g, '$1').replace(/(^|[^\u0001])[{}$]/g, '$1').replace(/\u0001/g, '').replace(/---/g, '—').replace(/--/g, '–').replace(/``|''/g, '"').replace(/~/g, ' ').replace(/^[ ]+/gm, '')
}

/* ---------- files ---------- */
export async function pdfToText(data: ArrayBuffer | Uint8Array): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href
  const task = pdfjs.getDocument({ data: new Uint8Array(data).slice(), isEvalSupported: false } as any)
  const doc = await task.promise
  const out: string[] = []
  for (let p = 1; p <= Math.min(doc.numPages, 10); p++) {
    const page = await doc.getPage(p), tc = await page.getTextContent()
    type It = { x: number; y: number; w: number; h: number; s: string }
    const its: It[] = (tc.items as any[]).filter(i => typeof i.str === 'string' && i.str.trim()).map(i => ({ x: i.transform[4], y: i.transform[5], w: i.width, h: Math.abs(i.transform[3]) || 10, s: i.str }))
    const W = page.getViewport({ scale: 1 }).width
    for (const colm of columns(its, W)) {
      const rows: It[][] = []
      for (const it of [...colm].sort((a, b) => b.y - a.y)) {
        const r = rows[rows.length - 1]
        if (r && Math.abs(r[0].y - it.y) < Math.max(2.2, it.h * 0.35)) r.push(it); else rows.push([it])
      }
      for (const r of rows) {
        r.sort((a, b) => a.x - b.x)
        let line = '', end = r[0].x
        for (const it of r) { const gap = it.x - end; line += (line ? (gap > it.h * 1.6 ? '    ' : gap > it.h * 0.12 && !line.endsWith(' ') && !it.s.startsWith(' ') ? ' ' : '') : '') + it.s; end = it.x + it.w }
        out.push(line)
      }
      out.push('')
    }
  }
  await task.destroy()
  return out.join('\n')
}
/** Finds a clean vertical gap that splits the page into two columns, if there is one. */
function columns<T extends { x: number; y: number; w: number }>(its: T[], W: number): T[][] {
  let best = 0, bx = 0
  for (let x = W * 0.25; x < W * 0.75; x += 3) {
    const cross = its.filter(i => i.x < x - 1 && i.x + i.w > x + 1).length, l = its.filter(i => i.x + i.w <= x + 1), r = its.filter(i => i.x >= x - 1)
    // many right-hand items must start at the same x: that is a column, not right-aligned dates
    const starts = new Map<number, number>(); r.forEach(i => { const k = Math.round(i.x / 3); starts.set(k, (starts.get(k) ?? 0) + 1) })
    const lead = Math.max(0, ...starts.values())
    if (cross <= its.length * 0.05 && l.length > 8 && r.length > 8 && lead >= Math.max(5, r.length * 0.3)) { const sc = lead - cross * 2; if (sc > best) { best = sc; bx = x } }
  }
  if (!best) return [its]
  const span = its.filter(i => i.x < bx - 1 && i.x + i.w > bx + 1), l = its.filter(i => !span.includes(i) && i.x < bx), r = its.filter(i => !span.includes(i) && i.x >= bx)
  return [span, l, r].filter(c => c.length)
}

export async function docxToText(buf: ArrayBuffer): Promise<string> {
  const { unzipSync, strFromU8 } = await import('fflate')
  const f = unzipSync(new Uint8Array(buf), { filter: x => x.name === 'word/document.xml' || x.name === 'word/_rels/document.xml.rels' })
  if (!f['word/document.xml']) throw new Error('This does not look like a Word .docx file.')
  const xml = new DOMParser().parseFromString(strFromU8(f['word/document.xml']), 'application/xml')
  return [...xml.getElementsByTagName('w:p')].map(p => {
    let s = p.getElementsByTagName('w:numPr').length ? '• ' : ''
    for (const n of p.getElementsByTagName('*')) { if (n.nodeName === 'w:t') s += n.textContent; else if (n.nodeName === 'w:tab' && n.parentNode?.nodeName === 'w:r') s += '\t'; else if (n.nodeName === 'w:br') s += '\n' }
    return s
  }).join('\n')
}

export async function importFile(file: File): Promise<{ resumes: Resume[]; check: boolean }> {
  if (file.size > 15e6) throw new Error('That file is over 15 MB. Try a smaller one.')
  const n = file.name.toLowerCase()
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer()), pdf = String.fromCharCode(...head) === '%PDF-'
  if (n.endsWith('.json')) {
    let j: any
    try { j = JSON.parse(await file.text()) } catch { throw new Error('That JSON file is damaged and could not be read.') }
    return { resumes: fromJson(j), check: false }
  }
  let text: string
  if (pdf || n.endsWith('.pdf')) text = await pdfToText(await file.arrayBuffer())
  else if (n.endsWith('.docx')) text = await docxToText(await file.arrayBuffer())
  else if (n.endsWith('.doc')) throw new Error('Old .doc files are not supported. Open it in Word and save it as .docx or PDF.')
  else if (n.endsWith('.tex')) text = texToText(await file.text())
  else text = await file.text()
  if (text.replace(/\s/g, '').length < 40) throw new Error('No text found. If this is a scan or a picture, type your details in or paste them as text.')
  return { resumes: [parseText(text)], check: true }
}
export function fromJson(j: any): Resume[] {
  const fresh = (x: any) => ({ ...normalise(x, fixDesign), id: uid() })
  if (j?.app === 'onepager' && Array.isArray(j.resumes)) return j.resumes.map(fresh)
  if (j?.v === 1 && Array.isArray(j.sections)) return [fresh(j)]
  if (j?.basics || j?.work || j?.education) return [fromJsonResume(j)]
  throw new Error('That JSON is not a resume this site knows. It reads its own files and the JSON Resume format.')
}

/* ---------- share links ---------- */
export async function encodeShare(r: Resume): Promise<string> {
  const { deflateSync, strToU8 } = await import('fflate')
  const { id: _i, updated: _u, jd: _j, letter: _l, ...keep } = r
  const z = deflateSync(strToU8(JSON.stringify({ ...keep, basics: { ...r.basics, photo: '' } })), { level: 9 })
  let s = ''; for (const b of z) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export async function decodeShare(h: string): Promise<Resume> {
  const { inflateSync, strFromU8 } = await import('fflate')
  const u = Uint8Array.from(atob(h.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
  return { ...normalise(JSON.parse(strFromU8(inflateSync(u, { out: new Uint8Array(2_000_000) }))), fixDesign), id: uid() }
}
