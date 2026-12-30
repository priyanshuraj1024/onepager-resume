import { describe, expect, it } from 'vitest'
import { TEMPLATES, EDU, EXP, PROJ, FONTS, JAKE, fixDesign, formatArr, orderSections, parseArr, shuffleJake, signature } from '../src/design'
import { normalise, parseInline, plain, safeUrl, sampleContent, newBasics, newEntry, newLetter, newSection, type Resume } from '../src/model'
import { docHTML } from '../src/render'
import { toHTML, toJsonResume, toLatex, toMarkdown, toText } from '../src/exporters'
import { decodeShare, encodeShare, fromJson, parseText, texToText } from '../src/importers'
import { analyse, lintBullet, matchJob } from '../src/analyze'
import fs from 'node:fs'

const sample = (): Resume => normalise({ ...sampleContent(), design: JAKE, letter: newLetter() }, fixDesign)

describe('layouts', () => {
  it('has over 100, mostly Jake, each structurally different', () => {
    expect(TEMPLATES.length).toBeGreaterThan(100)
    expect(TEMPLATES.filter(t => t.family === 'Jake').length).toBeGreaterThan(TEMPLATES.length / 2)
    expect(new Set(TEMPLATES.map(t => t.id)).size).toBe(TEMPLATES.length)
    const seen = new Map<string, string>(), dup: string[] = []
    for (const t of TEMPLATES) { const s = signature(t); if (seen.has(s)) dup.push(`${t.id} = ${seen.get(s)}`); seen.set(s, t.id) }
    expect(dup).toEqual([])
  })
  it('templates and presets survive validation unchanged', () => {
    for (const t of TEMPLATES) expect(fixDesign(t.d)).toEqual({ ...t.d, edu: formatArr(parseArr(t.d.edu)), exp: formatArr(parseArr(t.d.exp)), proj: formatArr(parseArr(t.d.proj)) })
    for (const p of [...EDU, ...EXP, ...PROJ]) expect(formatArr(parseArr(p.v))).toBe(p.v)
  })
  it('every font file exists', () => { for (const f of FONTS) for (const s of ['r', 'b', 'i', 'bi']) expect(fs.existsSync(`public/fonts/${f.id}-${s}.ttf`), f.id + s).toBe(true) })
  it('shuffle respects locks', () => { for (let i = 0; i < 200; i++) { const d = shuffleJake({ ...JAKE, edu: EDU[4].v }, new Set(['edu'])); expect(d.edu).toBe(EDU[4].v); expect(fixDesign(d)).toEqual(d) } })
  it('reordering never loses a section', () => { const s = sample().sections; for (const o of ['student', 'work', 'build']) expect(orderSections(s, o).map(x => x.id).sort()).toEqual(s.map(x => x.id).sort()) })
  it('keeps the main column before the side column in the document', () => { const t = TEMPLATES.find(x => x.id === 'side-column')!, h = docHTML({ ...sample(), design: t.d }); expect(h.indexOf('Software Engineering Intern')).toBeLessThan(h.indexOf('Java, Python')) })
})
describe('safety', () => {
  it('escapes markup and blocks script links', () => {
    const r = sample(); r.basics.name = '<img src=x onerror=alert(1)>'; r.basics.links = [{ id: 'a', label: 'x', url: 'javascript:alert(1)' }]
    r.sections[1].entries[0].bullets = ['[hi](javascript:alert(1)) <script>x</script> **b"o**']; r.sections[1].entries[0].url = 'data:text/html,x'
    for (const h of [docHTML(r), toHTML(r)]) { expect(h).not.toMatch(/<img src=x|<script>|javascript:|data:text/) }
  })
  it('links', () => { expect(safeUrl('github.com/a')).toBe('https://github.com/a'); expect(safeUrl('localhost.dev:80/x')).toBe('https://localhost.dev:80/x'); expect(safeUrl('JavaScript:1')).toBe(''); expect(safeUrl('vbscript:x.com')).toBe(''); expect(safeUrl('https://')).toBe('') })
  it('survives junk input', () => { for (const j of [null, 1, 'x', [], { sections: [null, { type: 'nope' }, { type: 'skills', skills: 'no' }], design: { size: 'big', accent: 'red;}' } }]) { const r = normalise(j, fixDesign); docHTML(r); toLatex(r); toText(r) } })
})
describe('text', () => {
  it('inline marks', () => { expect(parseInline('a **b** *c* [d](x.com) 2*3*4 C++')).toEqual([{ t: 'a ' }, { t: 'b', b: true }, { t: ' ' }, { t: 'c', i: true }, { t: ' ' }, { t: 'd', href: 'https://x.com' }, { t: ' 2*3*4 C++' }]); expect(plain('**x** y')).toBe('x y') })
  it('escapes LaTeX', () => { const r = sample(); r.sections[1].entries[0].bullets = ['50% of $5 & C# a_b {x} ~ ^ \\ "q" ₹10']; const t = toLatex(r); expect(t).toContain('50\\% of \\$5 \\& C\\# a\\_b \\{x\\} \\textasciitilde{} \\textasciicircum{} \\textbackslash{} ``q\'\' Rs. 10') })
})
describe('import', () => {
  it('reads back its own text export', () => {
    const a = sample(), b = parseText(toText(a))
    expect(b.basics.name).toBe('Asha Verma'); expect(b.basics.email).toBe('asha.verma@example.com'); expect(b.basics.phone).toBe('+91 98765 43210'); expect(b.basics.location).toBe('Chennai, India'); expect(b.basics.links.map(l => l.url)).toEqual(['linkedin.com/in/ashaverma', 'github.com/ashaverma'])
    expect(b.sections.map(s => s.type)).toEqual(a.sections.map(s => s.type))
    for (const t of ['education', 'experience', 'projects', 'leadership'] as const) {
      const x = a.sections.find(s => s.type === t)!.entries, y = b.sections.find(s => s.type === t)!.entries
      expect(y.map(e => [e.title, e.start, e.end])).toEqual(x.map(e => [e.title, e.start, e.end])); expect(y.map(e => e.bullets)).toEqual(x.map(e => e.bullets.map(plain)))
    }
    expect(b.sections.find(s => s.type === 'skills')!.skills.map(s => [s.label, s.items])).toEqual(a.sections.find(s => s.type === 'skills')!.skills.map(s => [s.label, s.items]))
  })
  it("reads Jake's original .tex", () => {
    const r = parseText(texToText(fs.readFileSync('tests/fixtures/jake.tex', 'utf8'))), of = (t: string) => r.sections.find(s => s.type === t)!
    expect(r.basics.name).toBe('Jake Ryan'); expect(r.basics.email).toBe('jake@su.edu')
    expect(of('education').entries.map(e => e.org)).toEqual(['Southwestern University', 'Blinn College'])
    expect(of('experience').entries.map(e => [e.title, e.org, e.loc, e.end, e.bullets.length])).toEqual([['Undergraduate Research Assistant', 'Texas A&M University', 'College Station, TX', 'Present', 3], ['Information Technology Support Specialist', 'Southwestern University', 'Georgetown, TX', 'Present', 3], ['Artificial Intelligence Research Assistant', 'Southwestern University', 'Georgetown, TX', 'July 2019', 6]])
    expect(of('projects').entries.map(e => [e.title, e.tech, e.bullets.length])).toEqual([['Gitlytics', 'Python, Flask, React, PostgreSQL, Docker', 4], ['Simple Paintball', 'Spigot API, Java, Maven, TravisCI, Git', 4]])
    expect(of('skills').skills.map(s => s.label)).toEqual(['Languages', 'Frameworks', 'Developer Tools', 'Libraries'])
  })
  it('round trips JSON, JSON Resume and share links', async () => {
    const a = sample(), j = fromJson(JSON.parse(JSON.stringify(a)))[0]
    expect({ ...j, id: '' }).toEqual({ ...a, id: '' })
    const s = fromJson(JSON.parse(JSON.stringify(toJsonResume(a))))[0]
    expect(s.basics.name).toBe('Asha Verma'); expect(s.sections.find(x => x.type === 'projects')!.entries.length).toBe(3)
    const d = await decodeShare(await encodeShare(a)); expect(d.sections).toEqual(a.sections); expect(d.design).toEqual(a.design)
    expect(() => fromJson({ hello: 1 })).toThrow()
  })
  it('exports mention every bullet', () => { const a = sample(); for (const t of [toText(a), toMarkdown(a), toHTML(a), toLatex(a)]) expect(t).toContain('Wrote a Unix shell with pipes') })
})
describe('checks', () => {
  it('judges bullets', () => {
    expect(lintBullet('Cut checkout latency from 480 ms to 190 ms by adding a Redis cache')).toEqual([])
    expect(lintBullet('Responsible for the website and its maintenance').join()).toMatch(/what you did/)
    expect(lintBullet('Built a [type] app with React for 50 people').join()).toMatch(/blank/)
    expect(lintBullet('Built an app, see [demo](x.com), used by 40 people daily').join()).not.toMatch(/blank/)
  })
  it('scores a full resume above an empty one, within 0 to 100', () => {
    const full = analyse(sample(), 1).score, empty = analyse({ ...sample(), basics: newBasics(), sections: [newSection('projects', { entries: [newEntry()] })] }, 1).score
    expect(full).toBeGreaterThan(90); expect(full).toBeLessThanOrEqual(100); expect(empty).toBeLessThan(35); expect(empty).toBeGreaterThanOrEqual(0)
  })
  it('matches a job post without false hits', () => {
    const jd = 'We want you to go above and beyond. You will express ideas and excel with Java, Golang, K8s, REST APIs and CI/CD. Experience with JavaScript is a plus. Tools: Go, R, SQL.'
    const m = matchJob(jd, 'Java, Kubernetes, SQL'), all = [...m.found, ...m.missing].map(x => x.term)
    expect(all).toEqual(expect.arrayContaining(['Java', 'Go', 'R', 'SQL', 'Kubernetes', 'REST API', 'CI/CD', 'JavaScript'])); expect(all).not.toContain('Express'); expect(all).not.toContain('Excel')
    expect(m.found.map(x => x.term).sort()).toEqual(['Java', 'Kubernetes', 'SQL'])
    expect(matchJob('Go and see our office. Reactive people only.', '').missing.map(x => x.term)).not.toContain('React')
  })
})

describe('sync decisions', async () => {
  const mem = new Map<string, string>(); const g = globalThis as any
  g.localStorage ??= { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v), removeItem: (k: string) => mem.delete(k) }
  g.addEventListener ??= () => {}; g.document ??= { addEventListener() {}, hidden: true }; g.window ??= g; g.fetch = async () => ({ ok: false })
  const { decide } = await import('../src/cloud'), r = (updated: number, gone = false) => ({ updated, gone })
  it.each([
    ['new here', 5, undefined, undefined, false, 'push'], ['new there', undefined, r(5), undefined, false, 'pull'], ['same', 5, r(5), 5, false, 'none'],
    ['edited here', 6, r(5), 5, false, 'push'], ['edited there', 5, r(6), 5, false, 'pull'], ['edited on both', 7, r(6), 5, false, 'both'],
    ['deleted here', undefined, r(5), 5, true, 'tomb'], ['deleted here, edited there', undefined, r(6), 5, true, 'pull'],
    ['deleted there', 5, r(9, true), 5, false, 'dropLocal'], ['deleted there, edited here', 6, r(9, true), 5, false, 'push'], ['never synced, both exist', 5, r(6), undefined, false, 'both'],
  ] as const)('%s', (_n, l, rem, b, d, want) => expect(decide(l, rem, b, d)).toBe(want))
})
