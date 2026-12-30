import type { Field, SecType } from './model'

export type Layout = 'single' | 'gutter' | 'left' | 'right' | 'split'
export type Tone = 'plain' | 'line' | 'tint' | 'solid'
export type Header = 'center' | 'left' | 'right' | 'split' | 'inline' | 'ruled' | 'boxed' | 'banner' | 'bannerCenter' | 'stack'
export type Heading = 'rule' | 'ruleTop' | 'double' | 'dotted' | 'thick' | 'plain' | 'short' | 'bar' | 'strip' | 'fill' | 'box' | 'lines' | 'center' | 'sandwich'
export type EntryStyle = 'flat' | 'dateLeft' | 'timeline'
export type SkillStyle = 'inline' | 'table' | 'chips' | 'grid' | 'bullets' | 'para'
export type NameCase = 'normal' | 'smallcaps' | 'upper'
export type DateStyle = 'auto' | 'plain' | 'italic' | 'bold' | 'accent'

export interface Design {
  tpl: string; font: string; size: number; lh: number; mx: number; my: number
  paper: 'a4' | 'letter'; accent: string
  layout: Layout; tone: Tone; side: SecType[]
  header: Header; nameCase: NameCase; nameSize: number; contactSep: string; icons: boolean; underline: boolean; showRole: boolean; photo: boolean
  heading: Heading; headCase: NameCase; headSize: number; headBold: boolean
  /** "line one left | line one right / line two left | line two right", fields separated by commas */
  edu: string; exp: string; proj: string
  sep: string; entry: EntryStyle; dateStyle: DateStyle; skills: SkillStyle
  bullet: string; indent: number; gapSec: number; gapEntry: number; gapBullet: number
  colorName: boolean; colorHead: boolean; colorTitle: boolean
  justify: boolean
}

export interface FontInfo { id: string; name: string; like: string; serif: boolean; asc: number; desc: number }
export const FONTS: FontInfo[] = [
  { id: 'latin-modern', name: 'Latin Modern', like: 'LaTeX', serif: true, asc: 1.1270, desc: 0.2900 },
  { id: 'source-serif', name: 'Source Serif', like: 'Charter', serif: true, asc: 1.0360, desc: 0.3350 },
  { id: 'eb-garamond', name: 'EB Garamond', like: 'Garamond', serif: true, asc: 1.0070, desc: 0.2980 },
  { id: 'crimson', name: 'Crimson Pro', like: 'Minion', serif: true, asc: 0.8965, desc: 0.2148 },
  { id: 'tinos', name: 'Tinos', like: 'Times New Roman', serif: true, asc: 0.8911, desc: 0.2163 },
  { id: 'pt-serif', name: 'PT Serif', like: 'Georgia', serif: true, asc: 1.0390, desc: 0.2860 },
  { id: 'plex-serif', name: 'IBM Plex Serif', like: '', serif: true, asc: 1.0250, desc: 0.2750 },
  { id: 'libre-baskerville', name: 'Libre Baskerville', like: 'Baskerville', serif: true, asc: 0.9700, desc: 0.2700 },
  { id: 'source-sans', name: 'Source Sans', like: 'Myriad', serif: false, asc: 1.0240, desc: 0.4000 },
  { id: 'inter', name: 'Inter', like: 'Helvetica', serif: false, asc: 0.9688, desc: 0.2412 },
  { id: 'roboto', name: 'Roboto', like: '', serif: false, asc: 0.9277, desc: 0.2441 },
  { id: 'lato', name: 'Lato', like: '', serif: false, asc: 0.9870, desc: 0.2130 },
  { id: 'open-sans', name: 'Open Sans', like: '', serif: false, asc: 1.0688, desc: 0.2930 },
  { id: 'carlito', name: 'Carlito', like: 'Calibri', serif: false, asc: 0.9521, desc: 0.2686 },
  { id: 'arimo', name: 'Arimo', like: 'Arial', serif: false, asc: 0.9053, desc: 0.2119 },
  { id: 'fira-sans', name: 'Fira Sans', like: '', serif: false, asc: 0.9350, desc: 0.2650 },
  { id: 'plex-sans', name: 'IBM Plex Sans', like: '', serif: false, asc: 1.0250, desc: 0.2750 },
  { id: 'nunito-sans', name: 'Nunito Sans', like: '', serif: false, asc: 1.0110, desc: 0.3530 },
  { id: 'libre-franklin', name: 'Libre Franklin', like: 'Franklin Gothic', serif: false, asc: 0.9660, desc: 0.2460 },
]
export const FALLBACK_FONT = 'plex-sans'
export const fontInfo = (id: string) => FONTS.find(f => f.id === id) ?? FONTS[0]

/* ---------- arrangements: which field sits where ---------- */
export const ALL_FIELDS: Field[] = ['title', 'org', 'loc', 'date', 'score', 'tech', 'link']
export interface Line { l: Field[]; r: Field[] }
export function parseArr(s: string): Line[] {
  const seen = new Set<string>()
  const pick = (x = '') => x.split(',').map(t => t.trim()).filter(t => {
    if (!ALL_FIELDS.includes(t as Field) || seen.has(t)) return false
    seen.add(t); return true
  }) as Field[]
  return s.split('/').slice(0, 3).map(line => { const [l, r] = line.split('|'); return { l: pick(l), r: pick(r) } })
}
export const formatArr = (a: Line[]) => a.map(x => `${x.l.join(',')}|${x.r.join(',')}`).join('/')

export interface Preset { name: string; v: string }
export const EDU: Preset[] = [
  { name: 'College and place on top, degree and dates below (original)', v: 'org|loc/title,score|date' },
  { name: 'Dates on top, place below', v: 'org|date/title,score|loc' },
  { name: 'Degree first, dates on top', v: 'title|date/org,score|loc' },
  { name: 'Degree first, dates below', v: 'title|loc/org,score|date' },
  { name: 'Dates right beside the degree', v: 'org|loc/title,date|score' },
  { name: 'Dates beside the college', v: 'org,date|loc/title|score' },
  { name: 'CGPA on the right, top line', v: 'org|score/title|date' },
  { name: 'CGPA on the right, second line', v: 'org|date/title|score' },
  { name: 'No dates', v: 'org|loc/title|score' },
  { name: 'No place', v: 'org|date/title,score|' },
  { name: 'One line, college first', v: 'org,title|date' },
  { name: 'One line, degree first', v: 'title,org|date' },
  { name: 'One line with CGPA on the right', v: 'org,title,date|score' },
  { name: 'Everything on the left', v: 'org,loc|/title,date,score|' },
  { name: 'Three lines', v: 'org|date/title|loc/score|' },
]
export const EXP: Preset[] = [
  { name: 'Role and dates on top, company and place below (original)', v: 'title|date/org|loc' },
  { name: 'Company first, dates below', v: 'org|loc/title|date' },
  { name: 'Company first, dates on top', v: 'org|date/title|loc' },
  { name: 'Role on top, dates below', v: 'title|loc/org|date' },
  { name: 'One line, role first', v: 'title,org|date' },
  { name: 'One line, company first', v: 'org,title|date' },
  { name: 'One line with place and dates', v: 'title,org|loc,date' },
  { name: 'Dates beside the role', v: 'title,date|loc/org|' },
  { name: 'Dates beside the company', v: 'title|loc/org,date|' },
  { name: 'No place', v: 'title|date/org|' },
  { name: 'Tech used on the right', v: 'title|date/org,loc|tech' },
  { name: 'Everything on the left', v: 'title|/org,loc,date|' },
  { name: 'No dates', v: 'title|loc/org|' },
]
export const PROJ: Preset[] = [
  { name: 'Name and tech on the left, dates on the right (original)', v: 'title,tech|date' },
  { name: 'Links on the right, no dates', v: 'title,tech|link' },
  { name: 'Links beside the name', v: 'title,link|date/tech|' },
  { name: 'Tech on its own line', v: 'title|date/tech|link' },
  { name: 'Links on top, dates below', v: 'title|link/tech|date' },
  { name: 'Tech on the right', v: 'title,link|tech' },
  { name: 'Dates beside the name', v: 'title,date|link/tech|' },
  { name: 'Name, tech, links and dates on one line', v: 'title,tech|link,date' },
  { name: 'Name and links only', v: 'title|link' },
  { name: 'Name and dates only', v: 'title|date' },
  { name: 'Event or course below', v: 'title,tech|date/org|link' },
]

/* ---------- section orders ---------- */
export const ORDERS: { id: string; name: string; types: SecType[] }[] = [
  { id: 'original', name: 'Education, experience, projects, skills (original)', types: ['summary', 'education', 'experience', 'projects', 'skills'] },
  { id: 'student', name: 'Education, skills, projects, experience', types: ['summary', 'education', 'skills', 'projects', 'experience'] },
  { id: 'projects', name: 'Education, projects, experience, skills', types: ['summary', 'education', 'projects', 'experience', 'skills'] },
  { id: 'skills', name: 'Skills, experience, projects, education', types: ['summary', 'skills', 'experience', 'projects', 'education'] },
  { id: 'work', name: 'Experience, projects, skills, education', types: ['summary', 'experience', 'projects', 'skills', 'education'] },
  { id: 'build', name: 'Skills, projects, experience, education', types: ['summary', 'skills', 'projects', 'experience', 'education'] },
]
export function orderSections<T extends { type: SecType }>(secs: T[], id?: string): T[] {
  const o = ORDERS.find(x => x.id === id)
  if (!o) return secs
  const rank = (t: SecType) => { const i = o.types.indexOf(t); return i < 0 ? 99 : i }
  return secs.map((s, i) => ({ s, i })).sort((a, b) => rank(a.s.type) - rank(b.s.type) || a.i - b.i).map(x => x.s)
}

/* ---------- Jake's resume, measured against the LaTeX original ---------- */
export const JAKE: Design = {
  tpl: 'jake-classic', font: 'latin-modern', size: 10, lh: 1.2, mx: 12.7, my: 11, paper: 'a4', accent: '#1f3a8a',
  layout: 'single', tone: 'plain', side: ['skills', 'education', 'achievements', 'certifications', 'languages', 'interests', 'coursework', 'profiles'],
  header: 'center', nameCase: 'normal', nameSize: 2.49, contactSep: '|', icons: false, underline: true, showRole: false, photo: false,
  heading: 'rule', headCase: 'smallcaps', headSize: 1.2, headBold: false,
  edu: EDU[0].v, exp: EXP[0].v, proj: PROJ[0].v, sep: '|', entry: 'flat', dateStyle: 'auto', skills: 'inline',
  bullet: '•', indent: 0.15, gapSec: 8, gapEntry: 4.5, gapBullet: 2,
  colorName: false, colorHead: false, colorTitle: false, justify: false,
}

const OPTS: Partial<Record<keyof Design, readonly unknown[]>> = {
  paper: ['a4', 'letter'], layout: ['single', 'gutter', 'left', 'right', 'split'], tone: ['plain', 'line', 'tint', 'solid'],
  header: ['center', 'left', 'right', 'split', 'inline', 'ruled', 'boxed', 'banner', 'bannerCenter', 'stack'],
  heading: ['rule', 'ruleTop', 'double', 'dotted', 'thick', 'plain', 'short', 'bar', 'strip', 'fill', 'box', 'lines', 'center', 'sandwich'],
  nameCase: ['normal', 'smallcaps', 'upper'], headCase: ['normal', 'smallcaps', 'upper'], entry: ['flat', 'dateLeft', 'timeline'],
  dateStyle: ['auto', 'plain', 'italic', 'bold', 'accent'], skills: ['inline', 'table', 'chips', 'grid', 'bullets', 'para'],
  bullet: ['•', '–', '›', ''], sep: ['|', ',', '·', '–'], contactSep: ['|', '•', '·', ' '],
}
export const LIMITS: Partial<Record<keyof Design, [number, number]>> = {
  size: [8, 13], lh: [1, 1.8], mx: [6, 30], my: [6, 30], nameSize: [1.2, 4], headSize: [0.9, 2], indent: [0, 0.4], gapSec: [1, 24], gapEntry: [0, 16], gapBullet: [0, 8],
}
export function fixDesign(d: any): Design {
  const out: any = { ...JAKE }
  if (!d || typeof d !== 'object') return out
  for (const k of Object.keys(JAKE) as (keyof Design)[]) {
    const v = d[k], def = JAKE[k]
    if (typeof v !== typeof def) continue
    if (OPTS[k] && !OPTS[k]!.includes(v)) continue
    if (LIMITS[k]) { if (!Number.isFinite(v)) continue; out[k] = Math.min(LIMITS[k]![1], Math.max(LIMITS[k]![0], v)); continue }
    if (k === 'accent' && !/^#[0-9a-f]{6}$/i.test(v)) continue
    if (k === 'font' && !FONTS.some(f => f.id === v)) continue
    if (k === 'edu' || k === 'exp' || k === 'proj') { out[k] = formatArr(parseArr(v)); continue }
    if (k === 'side') { if (Array.isArray(v)) out[k] = v.filter((x: any) => typeof x === 'string'); continue }
    out[k] = v
  }
  return out
}

/* ---------- templates ---------- */
export type Family = 'Jake' | 'Classic' | 'Modern' | 'Two column' | 'Timeline' | 'Academic'
export interface Template { id: string; name: string; note: string; family: Family; group: string; order?: string; d: Design; ats: 'high' | 'medium' }

type O = Partial<Design> & { order?: string }
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const mk = (family: Family, group: string, base: Partial<Design>) => (name: string, note: string, o: O = {}): Template => {
  const { order, ...rest } = o
  const id = (family === 'Jake' ? 'jake-' : '') + slug(name)
  const d = { ...JAKE, ...base, ...rest, tpl: id }
  return { id, name, note, family, group, order, d, ats: d.layout === 'single' || d.layout === 'gutter' ? 'high' : 'medium' }
}
const e = (i: number) => EDU[i].v, x = (i: number) => EXP[i].v, p = (i: number) => PROJ[i].v

const place = mk('Jake', 'Where things go', {})
const head = mk('Jake', 'Name and contact', {})
const sect = mk('Jake', 'Section headings', {})
const skil = mk('Jake', 'Skills and order', {})
const mix = mk('Jake', 'Fonts and density', {})
const classic = mk('Classic', 'Classic', { font: 'source-serif', nameSize: 2.3, underline: false, headCase: 'upper', headSize: 1.05, headBold: true, indent: 0 })
const modern = mk('Modern', 'Modern', { font: 'inter', size: 9.5, lh: 1.3, nameSize: 2.3, underline: false, headCase: 'normal', headSize: 1.25, headBold: true, indent: 0, contactSep: ' ', icons: true, sep: '·', dateStyle: 'plain' })
const two = mk('Two column', 'Two column', { font: 'source-sans', size: 9.5, lh: 1.28, nameSize: 2.5, underline: false, headCase: 'upper', headSize: 1.05, headBold: true, indent: 0, layout: 'left', tone: 'tint', header: 'left', skills: 'bullets', contactSep: ' ', icons: true, dateStyle: 'plain' })
const time = mk('Timeline', 'Timeline', { font: 'plex-sans', size: 9.3, lh: 1.32, nameSize: 2.3, underline: false, headCase: 'normal', headSize: 1.3, headBold: true, indent: 0, entry: 'timeline', contactSep: '·', dateStyle: 'accent', colorHead: true })
const acad = mk('Academic', 'Academic', { font: 'eb-garamond', size: 11, lh: 1.2, nameSize: 2.1, underline: false, headCase: 'smallcaps', headSize: 1.2, indent: 0, contactSep: '·', sep: ',' })

export const TEMPLATES: Template[] = [
  place('Classic', 'The original. College and place on top, degree and dates below.'),
  place('Dates on top', 'Every date sits on the first line, places drop below.', { edu: e(1) }),
  place('Degree first', 'Your degree is the bold line, the college is under it.', { edu: e(2) }),
  place('Degree first, dates below', 'Degree in bold with the place, college and dates under it.', { edu: e(3), exp: x(3) }),
  place('Duration beside degree', 'Degree and its years read as one phrase. CGPA moves right.', { edu: e(4) }),
  place('Duration beside college', 'Years follow the college name, CGPA on the right.', { edu: e(5), sep: ',' }),
  place('CGPA on the right', 'CGPA gets the top-right corner. For a score worth showing.', { edu: e(6) }),
  place('CGPA under dates', 'Dates on top, CGPA directly below them.', { edu: e(7), exp: x(9) }),
  place('No education dates', 'Leaves graduation years out completely.', { edu: e(8) }),
  place('No places', 'Drops every city. Cleaner when all your work was remote or local.', { edu: e(9), exp: x(9) }),
  place('One line education', 'College and degree share a line to save space.', { edu: e(10), sep: ',' }),
  place('One line everything', 'Single-line headings throughout. Fits the most content.', { edu: e(11), exp: x(4), sep: ',' }),
  place('Company first', 'Company in bold, role below it with the dates.', { edu: e(0), exp: x(1) }),
  place('Company first, dates on top', 'Best when the company name is your strongest card.', { edu: e(1), exp: x(2) }),
  place('Company first one line', 'Company, role, then dates on a single line.', { edu: e(10), exp: x(5), sep: '–' }),
  place('Dates beside the role', 'Dates follow the role, nothing but the place on the right.', { edu: e(4), exp: x(7), proj: p(6) }),
  place('Dates beside the company', 'Role stands alone, company and dates read together.', { edu: e(4), exp: x(8), proj: p(1), sep: '·' }),
  place('All left', 'Nothing on the right edge at all. Safest possible reading order.', { edu: e(13), exp: x(11), proj: 'title,tech,date|', sep: '·' }),
  place('Dates on the left', 'A narrow date column down the left side.', { entry: 'dateLeft', edu: 'org|loc/title,score|', exp: 'title|loc/org|', proj: 'title,tech|link', indent: 0 }),
  place('Dates left, company first', 'Date column with the company leading.', { entry: 'dateLeft', edu: 'title|score/org|loc', exp: 'org|loc/title|', proj: 'title|link/tech|', indent: 0, order: 'work' }),
  place('Project links on the right', 'Code and live links replace project dates.', { proj: p(1) }),
  place('Project links beside the name', 'Links sit by the project name, tech on its own line.', { proj: p(2) }),
  place('Project tech below', 'Tech stack gets its own line with the links.', { proj: p(3) }),
  place('Project links on top', 'Links top right, dates under them.', { proj: p(4), edu: e(1) }),
  place('Project tech on the right', 'Tech stack lines up on the right edge.', { proj: p(5), exp: x(10) }),
  place('Links and dates together', 'Project line carries tech, links and dates.', { proj: p(7) }),
  place('Projects bare', 'Just names and links, so the bullets do the talking.', { proj: p(8), exp: x(12), edu: e(8) }),
  place('Three line education', 'College, degree and CGPA each get a line.', { edu: e(14), proj: p(3) }),
  place('One line with places', 'Role and company left, place and dates right.', { edu: 'org,title|loc,date', exp: x(6), sep: ',' }),
  place('Tech for every job', 'Shows the stack you used at each internship.', { exp: x(10), proj: p(0), edu: e(7) }),

  head('Left header', 'Name and contact line up with the text.', { header: 'left' }),
  head('Split header', 'Name on the left, contact stacked on the right.', { header: 'split', contactSep: ' ' }),
  head('One line header', 'Name and contact share one line. Saves about two lines.', { header: 'inline', nameSize: 1.9 }),
  head('Right header', 'Name and contact on the right edge.', { header: 'right', edu: e(2) }),
  head('Ruled name', 'Lines above and below the name.', { header: 'ruled', heading: 'plain', headBold: true }),
  head('Small caps name', 'Name set in small capitals.', { nameCase: 'smallcaps', contactSep: '•', edu: e(1) }),
  head('Capital name', 'Name in full capitals, smaller and wider.', { nameCase: 'upper', nameSize: 2, contactSep: '·', underline: false }),
  head('With job title', 'Adds the role you want under your name.', { showRole: true, edu: e(2) }),
  head('Icon contacts', 'Small icons in front of phone, mail and links.', { icons: true, contactSep: ' ', underline: false }),
  head('Icons, left', 'Icon contacts under a left-aligned name.', { icons: true, contactSep: ' ', underline: false, header: 'left', exp: x(2) }),
  head('Boxed header', 'A thin frame around your name and contact.', { header: 'boxed', underline: false, edu: e(1) }),
  head('Stacked header', 'Name, role, then contact split over two sides.', { header: 'stack', showRole: true, underline: false }),
  head('Photo corner', 'Room for a photo when a company asks for one.', { header: 'left', photo: true, edu: e(7) }),
  head('Dark band', 'A solid band across the top, Jake below it.', { header: 'bannerCenter', accent: '#1c2733', underline: false }),

  sect('Bold capitals', 'Headings in bold capitals with the rule kept.', { headCase: 'upper', headBold: true, headSize: 1 }),
  sect('Bold small caps', 'Heavier small-cap headings.', { headBold: true, heading: 'thick', edu: e(1) }),
  sect('No rules', 'Bold headings without any lines.', { heading: 'plain', headBold: true, headCase: 'normal', headSize: 1.3 }),
  sect('Double rule', 'Two fine lines under each heading.', { heading: 'double' }),
  sect('Dotted rule', 'A dotted line under each heading.', { heading: 'dotted', edu: e(2), exp: x(1) }),
  sect('Rule on top', 'The line sits above the heading.', { heading: 'ruleTop', headBold: true, headCase: 'normal' }),
  sect('Centred headings', 'Headings centred over the rule.', { heading: 'center' }),
  sect('Headings between lines', 'Centred heading with a line on each side.', { heading: 'lines', headCase: 'smallcaps', edu: e(1) }),
  sect('Sandwich headings', 'Lines above and below each heading.', { heading: 'sandwich', headCase: 'upper', headSize: 0.95, headBold: true }),
  sect('Grey strips', 'Headings on a light strip, easy to scan.', { heading: 'strip', headBold: true, headCase: 'normal', headSize: 1.1, accent: '#333333' }),
  sect('Dark strips', 'White headings on a dark strip.', { heading: 'fill', headBold: true, headCase: 'normal', headSize: 1.1, accent: '#22303c', edu: e(1) }),
  sect('Side bar mark', 'A short vertical mark beside each heading.', { heading: 'bar', headBold: true, headCase: 'normal', accent: '#0f4c81' }),
  sect('Blue headings', 'The original with ink-blue headings and rules.', { colorHead: true, accent: '#1f3a8a', exp: x(1), edu: e(6) }),
  sect('Headings in the margin', 'Section names sit in a left column.', { layout: 'gutter', heading: 'ruleTop', headBold: true, indent: 0, headSize: 1.05 }),

  skil('Skills second', 'Skills straight after education, then projects.', { order: 'student' }),
  skil('Projects first', 'Projects before experience. Good with no internship yet.', { order: 'projects', proj: p(1) }),
  skil('Skills on top', 'Leads with skills, ends with education.', { order: 'skills' }),
  skil('Experience on top', 'Education moves to the end.', { order: 'work', exp: x(2) }),
  skil('Builder', 'Skills, projects, then everything else.', { order: 'build', proj: p(2), edu: e(10), sep: ',' }),
  skil('Skills table', 'Labels in one column, skills in another.', { skills: 'table' }),
  skil('Skills grid', 'Skill groups side by side in columns.', { skills: 'grid', order: 'student' }),
  skil('Skills in one paragraph', 'All skills as one compact line of text.', { skills: 'para', edu: e(7) }),
  skil('Skills as bullets', 'Each skill group is a bullet.', { skills: 'bullets', edu: e(1) }),
  skil('Skill tags', 'Outlined tags for each skill.', { skills: 'chips', order: 'student', exp: x(9) }),

  mix('Tight', 'Smaller type and spacing. Fits about a fifth more.', { size: 9.2, gapSec: 5, gapEntry: 2.5, gapBullet: 0.8, my: 9, edu: e(10), exp: x(4), sep: ',' }),
  mix('Roomy', 'Bigger type and more air for a shorter resume.', { size: 10.5, lh: 1.24, gapSec: 9.5, gapEntry: 5.5, gapBullet: 2.4, mx: 15, my: 12, edu: e(1), exp: x(3) }),
  mix('Times', 'The same bones in a Times-style face.', { font: 'tinos', edu: e(1), headCase: 'upper', headBold: true, headSize: 1 }),
  mix('Garamond', 'Softer, bookish letterforms.', { font: 'eb-garamond', size: 11, edu: e(2), heading: 'rule', nameCase: 'smallcaps' }),
  mix('Sans', 'Clean sans-serif with bold headings.', { font: 'source-sans', headCase: 'normal', headBold: true, exp: x(9) }),
  mix('Roboto', 'A plain modern sans, capitals for headings.', { font: 'roboto', size: 9.4, headCase: 'upper', headBold: true, headSize: 1, header: 'left', underline: false }),
  mix('Lato', 'Friendly sans with blue names and rules.', { font: 'lato', size: 9.6, headCase: 'normal', headBold: true, colorHead: true, colorName: true, accent: '#0b4f6c', exp: x(2) }),
  mix('Calibri style', 'Looks like a Word resume, reads like Jake.', { font: 'carlito', size: 10.6, headCase: 'upper', headBold: true, headSize: 1.05, edu: e(3) }),
  mix('Arial style', 'Plain Arial-like type for strict portals.', { font: 'arimo', size: 9.4, headCase: 'upper', headBold: true, headSize: 1, underline: false, edu: e(9), exp: x(9) }),
  mix('Charter feel', 'Sturdy serif that prints well.', { font: 'source-serif', size: 9.7, headCase: 'smallcaps', headBold: true, exp: x(1), proj: p(3) }),
  mix('Plex', 'Technical serif with arrow bullets.', { font: 'plex-serif', size: 9.3, bullet: '›', headCase: 'normal', headBold: true, edu: e(4) }),
  mix('Dashes', 'Dash bullets and italic dates.', { bullet: '–', dateStyle: 'italic', edu: e(2), exp: x(1) }),
  mix('Bold dates', 'Dates in bold so gaps and lengths are obvious.', { dateStyle: 'bold', edu: e(1), exp: x(2), proj: p(7) }),
  mix('Fira', 'Compact sans with rules on top.', { font: 'fira-sans', size: 9.3, heading: 'ruleTop', headCase: 'normal', headBold: true, order: 'student', proj: p(1) }),

  classic('Banker', 'Centred capitals, company first. The finance standard.', { font: 'tinos', size: 10.5, heading: 'rule', exp: x(1), edu: e(0), nameCase: 'upper', nameSize: 1.8, contactSep: '•', order: 'work' }),
  classic('Consultant', 'Garamond, company in bold, dates on the right.', { font: 'eb-garamond', size: 11, heading: 'rule', exp: x(2), edu: e(1), headCase: 'smallcaps', headBold: false, headSize: 1.2 }),
  classic('Registrar', 'Baskerville with centred headings.', { font: 'libre-baskerville', size: 8.8, lh: 1.35, heading: 'center', edu: e(1), nameSize: 2.2 }),
  classic('Letterpress', 'Lines either side of each heading.', { heading: 'lines', nameCase: 'smallcaps', nameSize: 2.6, contactSep: '·', size: 9.6 }),
  classic('Ledger', 'Double rules and arrow bullets.', { font: 'pt-serif', size: 9.4, heading: 'double', header: 'left', bullet: '›', edu: e(7), headCase: 'normal', headSize: 1.2 }),
  classic('Broadsheet', 'Ruled name with a newspaper feel.', { font: 'crimson', size: 11, header: 'ruled', heading: 'ruleTop', nameSize: 2.8, showRole: true, headCase: 'smallcaps', headSize: 1.15 }),
  classic('Counsel', 'Section names in the margin, serif text.', { layout: 'gutter', heading: 'plain', font: 'source-serif', size: 9.6, headCase: 'normal', headSize: 1.1, header: 'left' }),
  classic('Clerk', 'Dates in a left column, no decoration.', { entry: 'dateLeft', heading: 'plain', font: 'tinos', size: 10.5, edu: 'title|score/org,loc|', exp: 'title,org|loc', sep: ',', header: 'left' }),

  modern('Plainspoken', 'Bold headings, no lines, plenty of air.', { heading: 'plain', header: 'left', showRole: true, edu: e(2), proj: p(1) }),
  modern('Marker', 'Short accent line under each heading.', { heading: 'short', header: 'left', colorHead: true, accent: '#0e7490', edu: e(2), showRole: true, proj: p(3) }),
  modern('Signal', 'Full-width colour band with your name.', { header: 'banner', heading: 'plain', colorHead: true, accent: '#14532d', showRole: true, edu: e(1), icons: true }),
  modern('Masthead', 'Centred colour band, centred headings.', { header: 'bannerCenter', heading: 'center', accent: '#7c2d12', colorHead: true, showRole: true, font: 'libre-franklin', size: 9.4 }),
  modern('Tabs', 'Tinted strips behind headings.', { heading: 'strip', colorHead: true, accent: '#3730a3', header: 'split', font: 'nunito-sans', edu: e(7) }),
  modern('Blocks', 'Solid heading blocks for quick scanning.', { heading: 'fill', accent: '#0f3d3e', header: 'split', font: 'open-sans', size: 9, headSize: 1.1, edu: e(1) }),
  modern('Edge', 'Vertical mark beside headings, skill tags.', { heading: 'bar', skills: 'chips', accent: '#b91c1c', header: 'left', order: 'build', proj: p(1), showRole: true }),
  modern('Framework', 'Boxed headings, grid of skills.', { heading: 'box', skills: 'grid', font: 'roboto', header: 'split', headSize: 1.05, order: 'student' }),
  modern('Portrait', 'Photo beside your name, simple rules.', { header: 'left', photo: true, heading: 'rule', font: 'lato', showRole: true, colorHead: true, accent: '#1d4e89', edu: e(2) }),
  modern('Quiet', 'Section names in the margin, thin lines.', { layout: 'gutter', heading: 'ruleTop', headSize: 1.05, header: 'left', showRole: true, font: 'plex-sans', size: 9.2, exp: x(4), sep: ',' }),
  modern('Compact', 'One-line entries in small sans type.', { size: 8.8, gapSec: 6, gapEntry: 3, gapBullet: 1, edu: e(12), exp: x(4), proj: p(7), heading: 'thick', headCase: 'upper', headSize: 1, font: 'source-sans', sep: ',' }),

  two('Side column', 'Skills and education in a tinted left column.', { accent: '#1f3a5f', colorHead: true }),
  two('Side column, right', 'Same idea with the column on the right.', { layout: 'right', accent: '#1f3a5f', colorHead: true, heading: 'short' }),
  two('Ink column', 'Solid dark column with light text.', { tone: 'solid', accent: '#1b2a3a', heading: 'plain', showRole: true }),
  two('Ink column, right', 'Solid dark column on the right.', { layout: 'right', tone: 'solid', accent: '#3b1f2b', heading: 'short', showRole: true, font: 'lato' }),
  two('Hairline', 'Two columns split by a thin line.', { tone: 'line', heading: 'plain', font: 'inter', size: 9, headCase: 'normal', headSize: 1.2, showRole: true }),
  two('Hairline, right', 'Line-split with the short column on the right.', { layout: 'right', tone: 'line', heading: 'rule', font: 'source-serif', size: 9.3, header: 'center', icons: false, contactSep: '|' }),
  two('Open sides', 'Two columns, no fill and no line.', { tone: 'plain', heading: 'rule', font: 'fira-sans', size: 9, header: 'split' }),
  two('Jake in two columns', 'The Jake look with skills in a side column.', { tone: 'plain', layout: 'right', heading: 'rule', font: 'latin-modern', size: 9.6, headCase: 'smallcaps', headBold: false, headSize: 1.2, header: 'center', icons: false, contactSep: '|', underline: true, dateStyle: 'auto' }),
  two('Even halves', 'Two equal columns under one header.', { layout: 'split', tone: 'plain', heading: 'thick', header: 'left', skills: 'inline', size: 9.2, proj: p(3), side: ['education', 'skills', 'projects', 'achievements', 'certifications'] }),
  two('Banner and column', 'Colour band on top, tinted column below.', { header: 'banner', tone: 'tint', layout: 'right', accent: '#134e4a', colorHead: true, heading: 'plain', showRole: true, font: 'nunito-sans', size: 9.2 }),
  two('Photo column', 'Photo at the top of a solid column.', { tone: 'solid', accent: '#263238', photo: true, showRole: true, heading: 'rule', font: 'open-sans', size: 8.8 }),
  two('Tag column', 'Skill tags in a right column.', { layout: 'right', tone: 'tint', skills: 'chips', accent: '#4c1d95', heading: 'bar', headCase: 'normal', headSize: 1.2, font: 'libre-franklin', size: 9 }),

  time('Milestones', 'Dots and a line join your entries.', { heading: 'plain', header: 'left', showRole: true, accent: '#1d4ed8' }),
  time('Milestones, ruled', 'Timeline with ruled headings, serif text.', { heading: 'rule', font: 'source-serif', header: 'center', accent: '#7f1d1d', edu: e(2) }),
  time('Year rail', 'Dates on the left with bold headings.', { entry: 'dateLeft', heading: 'short', header: 'split', accent: '#9a3412', edu: 'title|score/org|loc', exp: 'title|loc/org|', proj: 'title,tech|link' }),
  time('Rail and column', 'Timeline in the main column, skills at the side.', { layout: 'right', tone: 'line', heading: 'plain', header: 'left', accent: '#155e75', skills: 'bullets', showRole: true, size: 9 }),

  acad('Scholar', 'Garamond, small caps, dates on the left.', { entry: 'dateLeft', heading: 'plain', header: 'left', edu: 'title|score/org,loc|', exp: 'title|/org,loc|', proj: 'title|link/tech|' }),
  acad('Thesis', 'Centred serif CV for research roles.', { heading: 'rule', font: 'crimson', header: 'center', edu: e(2), exp: x(3) }),
  acad('Faculty', 'Section names in the margin, long-form CV.', { layout: 'gutter', heading: 'ruleTop', font: 'source-serif', size: 10, edu: e(3), header: 'ruled' }),
  acad('Preprint', 'Looks like a LaTeX paper.', { font: 'latin-modern', size: 10.5, heading: 'plain', headBold: true, headCase: 'normal', headSize: 1.3, header: 'center', edu: e(11), exp: x(5) }),
]
export const templateById = (id: string) => TEMPLATES.find(t => t.id === id)

/** Layout traits only: no fonts, colours, sizes or spacing. Used to prove templates really differ. */
export function signature(t: Template): string {
  const d = t.d
  return [t.order ?? '', d.layout, d.tone, d.header, d.nameCase, d.contactSep, d.icons, d.underline, d.showRole, d.photo, d.heading, d.headCase,
    d.headBold, d.edu, d.exp, d.proj, d.sep, d.entry, d.dateStyle, d.skills, d.bullet].join('~')
}

/** Rolls a new Jake-style layout. Locked keys keep their current value. */
export function shuffleJake(cur: Design, locked: Set<string>, rnd: () => number = Math.random): Design {
  const one = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)]
  const roll: Partial<Design> = {
    edu: one(EDU).v, exp: one(EXP).v, proj: one(PROJ).v,
    header: one(['center', 'center', 'left', 'split', 'inline', 'ruled', 'right'] as const),
    heading: one(['rule', 'rule', 'thick', 'double', 'ruleTop', 'center', 'lines', 'plain', 'dotted', 'sandwich'] as const),
    headCase: one(['smallcaps', 'upper', 'normal'] as const), skills: one(['inline', 'inline', 'table', 'grid', 'bullets', 'para'] as const),
    sep: one(['|', ',', '·', '–']), bullet: one(['•', '•', '–', '›']), nameCase: one(['normal', 'normal', 'smallcaps', 'upper'] as const),
    contactSep: one(['|', '•', '·']), underline: rnd() < 0.5, entry: rnd() < 0.12 ? 'dateLeft' : 'flat',
  }
  roll.headBold = roll.headCase !== 'smallcaps' || roll.heading === 'plain'
  roll.headSize = roll.headCase === 'upper' ? 1 : 1.2
  roll.nameSize = roll.header === 'inline' ? 1.9 : roll.nameCase === 'upper' ? 2 : 2.49
  const out: any = { ...cur, layout: 'single', tone: 'plain' }
  for (const [k, v] of Object.entries(roll)) if (!locked.has(k)) out[k] = v
  return fixDesign(out)
}
/** Honest count of what the mixer can produce, before fonts, colours and spacing. */
export const JAKE_COMBOS = EDU.length * EXP.length * PROJ.length * 7 * 14 * 3 * 6 * ORDERS.length
