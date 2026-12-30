import { type Resume, dateRange, entryBlank, kindOf, plain, safeUrl, sectionBlank } from './model'
import { FILLER, STRONG, TERMS, WEAK } from './library'

export type Level = 'good' | 'warn' | 'bad'
export interface Check { id: string; group: 'Contact' | 'Content' | 'Bullets' | 'Format'; level: Level; title: string; detail: string; pts: number; max: number; go?: string }
export interface BulletRef { path: string; text: string }

export const allBullets = (r: Resume): BulletRef[] => r.sections.filter(s => !s.hidden).flatMap(s =>
  kindOf(s) === 'entries' ? s.entries.filter(e => !e.hidden).flatMap(e => e.bullets.filter(b => b.trim()).map(text => ({ path: `${s.id}/${e.id}`, text }))) : [])

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean)
const NUM = /\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|dozen|hundred|thousand|half|double|doubled|tripled)\b/i
export const hasBlank = (s: string) => /\[(?!.*\]\()[^\]\n]{1,60}\](?!\()/.test(s)

/** Advice for one bullet. Empty means it reads well. */
export function lintBullet(src: string): string[] {
  const t = plain(src).trim(), out: string[] = []
  if (!t) return out
  const n = words(t).length, first = (words(t)[0] ?? '').toLowerCase().replace(/[^a-z-]/g, '')
  if (hasBlank(src)) out.push('Fill in the [blank].')
  const w = WEAK.find(([re]) => re.test(t))
  if (w) out.push(w[1])
  else if (first && !STRONG.has(first) && !STRONG.has(first.replace(/^(re|co|pre)-?/, ''))) out.push('Start with an action verb, like Built, Cut or Led.')
  if (/\b(i|my|me|we|our)\b/i.test(t.replace(/\bI\/O\b/g, ''))) out.push('Drop "I", "my" and "we".')
  if (n < 6) out.push('Too short to say much. Add how you did it or what came of it.')
  if (n > 34) out.push('Long. Aim for two lines at most.')
  if (!NUM.test(t) && n >= 6) out.push('Add a number if you honestly have one: users, time, size, percent.')
  const f = FILLER.find(x => new RegExp(`\\b${x}\\b`, 'i').test(t))
  if (f) out.push(`"${f}" adds nothing. Cut it.`)
  return out
}

export function analyse(r: Resume, pages: number): { score: number; checks: Check[] } {
  const c: Check[] = []
  const add = (id: string, group: Check['group'], max: number, frac: number, good: string, bad: string, detail: string, go?: string) => {
    const pts = Math.round(max * Math.min(1, Math.max(0, frac)) * 10) / 10
    c.push({ id, group, max, pts, level: frac >= 0.999 ? 'good' : frac >= 0.5 ? 'warn' : 'bad', title: frac >= 0.999 ? good : bad, detail: frac >= 0.999 ? '' : detail, go })
  }
  const b = r.basics, live = r.sections.filter(s => !s.hidden && !sectionBlank(s)), type = (t: string) => live.filter(s => s.type === t)
  const bl = allBullets(r), tx = bl.map(x => plain(x.text)), share = (f: (s: string) => boolean) => (tx.length ? tx.filter(f).length / tx.length : 0)

  add('name', 'Contact', 4, b.name.trim() ? 1 : 0, 'Name is there', 'Add your name', 'Use the name on your college records.', 'basics')
  add('email', 'Contact', 5, /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(b.email.trim()) ? 1 : 0, 'Email looks right', b.email.trim() ? 'Email looks wrong' : 'Add your email', 'Recruiters reply here first.', 'basics')
  add('phone', 'Contact', 4, (n => (n >= 8 && n <= 15 ? 1 : 0))(b.phone.replace(/\D/g, '').length), 'Phone number is there', 'Add a phone number', 'Include the country code, for example +91.', 'basics')
  const links = b.links.map(l => safeUrl(l.url)).filter(Boolean)
  add('links', 'Contact', 5, Math.min(1, links.length / 2), 'Profile links are there', links.length ? 'Add one more profile link' : 'Add your LinkedIn and GitHub', 'For engineering roles, GitHub is checked nearly as often as LinkedIn.', 'basics')

  const edu = type('education').flatMap(s => s.entries).filter(e => !e.hidden && !entryBlank(e))
  add('edu', 'Content', 7, edu.length ? (edu.every(e => e.org && e.title && dateRange(e)) ? 1 : 0.6) : 0, 'Education is complete', edu.length ? 'Education has gaps' : 'Add your education', 'Each entry needs a college, a degree and dates.', type('education')[0]?.id)
  const proof = [...type('experience'), ...type('projects')].flatMap(s => s.entries).filter(e => !e.hidden && !entryBlank(e))
  add('proof', 'Content', 12, Math.min(1, proof.length / 3), 'Enough experience and projects', proof.length ? `Only ${proof.length} project or job so far` : 'Add projects or experience', 'Aim for at least three between them. This is what interviews are built on.', type('projects')[0]?.id)
  const sk = type('skills').flatMap(s => s.skills).flatMap(x => x.items.split(',')).filter(x => x.trim()).length
  add('skills', 'Content', 7, sk >= 8 && sk <= 40 ? 1 : sk > 40 ? 0.6 : sk / 8, 'Skills list is a good size', sk > 40 ? 'Too many skills' : 'Add more skills', sk > 40 ? 'Over 40 looks like padding. Keep the ones you can be interviewed on.' : 'Eight or more, grouped, all things you can answer questions on.', type('skills')[0]?.id)
  const exps = [...type('experience'), ...type('projects'), ...type('leadership')].flatMap(s => s.entries.map(e => ({ e, p: `${s.id}/${e.id}` }))).filter(x => !x.e.hidden && !entryBlank(x.e))
  const nod = exps.find(x => !dateRange(x.e))
  add('dates', 'Content', 4, exps.length ? exps.filter(x => dateRange(x.e)).length / exps.length : 0, 'Everything has dates', 'Some entries have no dates', 'Hiring software uses dates to work out your experience.', nod?.p)

  const minB = exps.filter(x => x.e.bullets.filter(y => y.trim()).length >= 2).length
  add('count', 'Bullets', 8, exps.length ? minB / exps.length : 0, 'Every entry is explained', 'Some entries need more bullets', 'Two to four bullets each for jobs and projects.', exps.find(x => x.e.bullets.filter(y => y.trim()).length < 2)?.p)
  add('verbs', 'Bullets', 9, share(t => STRONG.has((words(t)[0] ?? '').toLowerCase().replace(/[^a-z-]/g, '')) && !WEAK.some(([re]) => re.test(t))) / 0.9, 'Bullets start with strong verbs', 'Some bullets start weakly', 'Begin with what you did: Built, Cut, Led, Tested.', bl.find(x => lintBullet(x.text).some(m => /verb|Say|Start/.test(m)))?.path)
  add('numbers', 'Bullets', 10, share(t => NUM.test(t)) / 0.5, 'Good use of numbers', 'Add numbers to more bullets', 'About half your bullets should have one. Only use numbers you can explain.', bl.find(x => !NUM.test(x.text))?.path)
  add('length', 'Bullets', 5, share(t => { const n = words(t).length; return n >= 6 && n <= 34 }) / 0.9, 'Bullets are a good length', 'Some bullets are too short or too long', 'One or two lines each.', bl.find(x => { const n = words(x.text).length; return n < 6 || n > 34 })?.path)
  const firsts = new Map<string, number>(); tx.forEach(t => { const w = (words(t)[0] ?? '').toLowerCase(); firsts.set(w, (firsts.get(w) ?? 0) + 1) })
  const rep = [...firsts].sort((a, z) => z[1] - a[1])[0]
  add('repeat', 'Bullets', 3, !tx.length ? 0 : rep[1] <= 2 ? 1 : rep[1] === 3 ? 0.6 : 0.2, 'Verbs are varied', rep ? `"${rep[0]}" starts ${rep[1]} bullets` : 'No bullets yet', 'Swap a few for other verbs.')
  const all = [...tx, ...type('summary').map(s => plain(s.text))].join(' ')
  const fl = FILLER.filter(f => new RegExp(`\\b${f}\\b`, 'i').test(all)), first = /\b(I|my|me|we|our)\b/.test(all.replace(/\bI\/O\b/g, ''))
  add('filler', 'Bullets', 4, !all ? 0 : fl.length === 0 && !first ? 1 : fl.length < 3 ? 0.5 : 0, 'No filler words', fl.length ? `Cut filler: ${fl.slice(0, 3).join(', ')}` : first ? 'Drop "I", "my" and "we"' : 'Nothing written yet', 'Recruiters skim. Every word should earn its place.')

  add('pages', 'Format', 7, pages === 1 ? 1 : pages === 2 ? 0.5 : 0, 'Fits on one page', `It is ${pages} pages`, 'With under five years of experience, keep it to one page. Try "Fit to one page".')
  const two = r.design.layout !== 'single' && r.design.layout !== 'gutter'
  add('layout', 'Format', 4, two ? 0.6 : 1, 'Single column, easy for software to read', 'Two-column layout', 'Text is stored in the right order here, but some older hiring software still mixes columns up. Use one column for online portals.')
  add('photo', 'Format', 2, r.design.photo && b.photo ? 0.5 : 1, 'No photo', 'It has a photo', 'Most tech companies prefer none. Keep it only if the company asks.')
  const blanks = [...bl.map(x => ({ p: x.path, t: x.text })), ...live.filter(s => s.text).map(s => ({ p: s.id, t: s.text }))].filter(x => hasBlank(x.t))
  add('blanks', 'Format', 0, blanks.length ? 0 : 1, 'No blanks left to fill', `${blanks.length} [blank] left to fill`, 'You used a starter line and left part of it empty.', blanks[0]?.p)
  if (blanks.length) { const x = c[c.length - 1]; x.max = 5 }
  const got = c.reduce((a, x) => a + x.pts, 0), max = c.reduce((a, x) => a + x.max, 0)
  return { score: Math.round((got / max) * 100), checks: c }
}

/* ---------- job match ---------- */
const norm = (s: string) => ' ' + s.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9+#./&'-]+/g, ' ').replace(/([a-z0-9+#])[.,/]+(?=\s|$)/g, '$1').replace(/\s+/g, ' ') + ' '
const RX = new Map<string, RegExp>()
function count(hay: string, term: string): number {
  let re = RX.get(term)
  if (!re) RX.set(term, re = new RegExp(`(?<![a-z0-9+#.])${term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[ -]')}(?![a-z0-9+#])`, 'g'))
  return hay.match(re)?.length ?? 0
}
const AMBIG = new Set(['Go', 'R', 'Express', 'Spark', 'Excel', 'Swift', 'Rust', 'Assembly', 'Oracle', 'Unity', 'Helm', 'Responsive design', 'React'])
/** Short or everyday words only count when they are written like the technology. */
function countTerm(raw: string, hay: string, t: string[]): number {
  if (AMBIG.has(t[0]) && t[0] !== 'React') {
    const re = t[0] === 'R' ? /(?:^|[\s,(/])R(?=[,/)]|\s*(?:and|or|programming|language)\b|\s*$)/gm : t[0] === 'Go' ? /(?:^|[\s,(/])(?:Go(?=[,/).]|\s*(?:and|or|lang)\b|\s*$)|Golang)/gm : new RegExp(`(?<![A-Za-z.])${t[0]}(?![a-z])`, 'g')
    return (raw.match(re)?.length ?? 0) + t.slice(1).reduce((a, x) => a + count(hay, x), 0)
  }
  return t.reduce((a, x) => a + count(hay, x), 0)
}
export interface Match { term: string; jd: number; mine: number }
export function matchJob(jd: string, resumeText: string): { score: number; found: Match[]; missing: Match[] } {
  const h = norm(jd), mine = norm(resumeText)
  const hits = TERMS.map(t => ({ term: t[0], jd: countTerm(jd, h, t), mine: countTerm(resumeText, mine, t) })).filter(x => x.jd > 0)
  // Capitalised or repeated words in the post that are not in the list, such as product names
  const known = new Set(TERMS.flat().map(x => x.toLowerCase()))
  const extra = new Map<string, number>()
  for (const m of jd.matchAll(/(?<=[a-z,;:(/&]\s?)\b([A-Z][A-Za-z0-9]*(?:[A-Z0-9+#.][A-Za-z0-9+#]*)+)\b/g)) {
    const w = m[1].replace(/\.$/, '')
    if (w.length >= 3 && w.length < 24 && !known.has(w.toLowerCase()) && !/^\d/.test(w) && !/^(The|And|You|Our|For|With|USA|INR|LPA|CTC|LLC|CEO|CTO|B\.?Tech|M\.?Tech|B\.?E|MCA|BCA|CGPA|GPA|FAQ|EOE|HR|IST|PDF|WFH)$/i.test(w)) extra.set(w, (extra.get(w) ?? 0) + 1)
  }
  for (const [term, n] of [...extra].slice(0, 12)) hits.push({ term, jd: n, mine: count(mine, term.toLowerCase()) })
  hits.sort((a, b) => b.jd - a.jd || a.term.localeCompare(b.term))
  const w = (x: Match) => Math.min(3, x.jd), tot = hits.reduce((a, x) => a + w(x), 0)
  return { score: tot ? Math.round((hits.filter(x => x.mine).reduce((a, x) => a + w(x), 0) / tot) * 100) : 0, found: hits.filter(x => x.mine), missing: hits.filter(x => !x.mine) }
}

/* ---------- what hiring software reads out of the finished PDF ---------- */
export interface Readback { ok: boolean; text: string; tests: { name: string; ok: boolean; note: string }[] }
export function readback(r: Resume, text: string): Readback {
  const sq = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}@+]/gu, ''), hay = sq(text)
  const has = (s: string) => hay.includes(sq(s))
  const b = r.basics, live = r.sections.filter(s => !s.hidden && !sectionBlank(s)), bl = allBullets(r)
  const tests = [
    { name: 'Name', ok: !!b.name.trim() && has(b.name), note: b.name.trim() || 'No name yet' },
    { name: 'Email', ok: !!b.email.trim() && has(b.email), note: b.email.trim() || 'No email yet' },
    { name: 'Phone', ok: !!b.phone.trim() && has(b.phone.replace(/[^\d+]/g, '')), note: b.phone.trim() || 'No phone yet' },
    { name: 'Section headings', ok: live.length > 0 && live.every(s => has(s.title)), note: `${live.filter(s => has(s.title)).length} of ${live.length} found` },
    { name: 'Bullets', ok: bl.every(x => has(plain(x.text))), note: `${bl.filter(x => has(plain(x.text))).length} of ${bl.length} read word for word` },
  ]
  return { ok: tests.every(t => t.ok), text, tests }
}
