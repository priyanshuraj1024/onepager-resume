export type Field = 'title' | 'org' | 'loc' | 'date' | 'score' | 'tech' | 'link'
export type SecType =
  | 'summary' | 'education' | 'experience' | 'projects' | 'skills' | 'leadership' | 'achievements'
  | 'certifications' | 'coursework' | 'publications' | 'profiles' | 'languages' | 'interests' | 'custom'
export type Kind = 'text' | 'entries' | 'skills' | 'list'

export interface Entry {
  id: string; hidden?: boolean
  title: string; org: string; loc: string; start: string; end: string
  score: string; tech: string; url: string; url2: string; bullets: string[]
}
export interface SkillRow { id: string; label: string; items: string }
export interface Section {
  id: string; type: SecType; title: string; hidden?: boolean
  text: string; entries: Entry[]; skills: SkillRow[]; list: string[]
}
export interface Link { id: string; label: string; url: string }
export interface Basics {
  name: string; role: string; email: string; phone: string; location: string; links: Link[]; photo: string
}
export interface Letter { to: string; company: string; role: string; date: string; body: string; signoff: string }
export interface Resume {
  v: 1; id: string; name: string; updated: number
  basics: Basics; sections: Section[]; design: import('./design').Design; letter: Letter; jd: string
}
export interface Job {
  id: string; company: string; role: string; url: string; status: JobStatus; date: string
  followUp: string; notes: string; resumeId: string
}
export type JobStatus = 'Saved' | 'Applied' | 'Online test' | 'Interview' | 'Offer' | 'Rejected'
export const STATUSES: JobStatus[] = ['Saved', 'Applied', 'Online test', 'Interview', 'Offer', 'Rejected']

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3)

export interface SecDef {
  kind: Kind; title: string; add: string; tip: string
  fields: { k: keyof Entry; label: string; ph: string }[]
  /** which arrangement group the entry uses */
  arr: 'edu' | 'exp' | 'proj'
}
const f = (k: keyof Entry, label: string, ph: string) => ({ k, label, ph })
export const SECS: Record<SecType, SecDef> = {
  summary: { kind: 'text', title: 'Summary', add: '', arr: 'exp', fields: [], tip: 'Optional for students. Leave it out unless you are changing fields or it says something the rest of the page does not.' },
  education: { kind: 'entries', title: 'Education', add: 'Add education', arr: 'edu', tip: 'Newest first. Add your CGPA if it helps you. Class XII and X can stay until you have full-time experience.', fields: [
    f('org', 'College or school', 'National Institute of Technology'), f('title', 'Degree', 'B.Tech in Computer Science and Engineering'),
    f('start', 'Start', 'Aug 2024'), f('end', 'End', 'May 2028'), f('score', 'CGPA or marks', 'CGPA: 8.7/10'), f('loc', 'Place', 'Trichy, India')] },
  experience: { kind: 'entries', title: 'Experience', add: 'Add experience', arr: 'exp', tip: 'Internships, part-time work, research, freelancing and open source all count. No experience yet? Hide this section and put projects first.', fields: [
    f('title', 'Role', 'Software Engineering Intern'), f('org', 'Company', 'Acme Labs'), f('start', 'Start', 'May 2026'), f('end', 'End', 'Jul 2026'),
    f('loc', 'Place', 'Bengaluru, India'), f('tech', 'Tech used', 'Go, Redis'), f('url', 'Link', 'https://')] },
  projects: { kind: 'entries', title: 'Projects', add: 'Add project', arr: 'proj', tip: 'Two to four projects you can talk about for ten minutes each. Say what it does, how you built it, and what the result was.', fields: [
    f('title', 'Project name', 'CampusRide'), f('tech', 'Tech used', 'React, Node.js, PostgreSQL'), f('start', 'Start', 'Jan 2026'), f('end', 'End', 'Mar 2026'),
    f('url', 'Code link', 'https://github.com/you/project'), f('url2', 'Live link', 'https://'), f('org', 'Course or event', 'Smart India Hackathon')] },
  skills: { kind: 'skills', title: 'Technical Skills', add: 'Add skill group', arr: 'proj', fields: [], tip: 'Only list what you can answer questions on. Group them, and put the ones from the job post first.' },
  leadership: { kind: 'entries', title: 'Positions of Responsibility', add: 'Add position', arr: 'exp', tip: 'Clubs, fests, teaching and volunteering. Lead with what changed because of you.', fields: [
    f('title', 'Position', 'Technical Lead'), f('org', 'Club or group', 'Coding Club'), f('start', 'Start', 'Jul 2025'), f('end', 'End', 'Present'), f('loc', 'Place', ''), f('url', 'Link', 'https://')] },
  achievements: { kind: 'list', title: 'Achievements', add: 'Add achievement', arr: 'proj', fields: [], tip: 'Give the scale: rank and number of participants, not just "won a hackathon".' },
  certifications: { kind: 'entries', title: 'Certifications', add: 'Add certification', arr: 'proj', tip: 'Keep the ones a recruiter would recognise. Course completion badges rarely help.', fields: [
    f('title', 'Certificate', 'AWS Certified Cloud Practitioner'), f('org', 'Issued by', 'Amazon Web Services'), f('end', 'Date', 'Nov 2025'), f('url', 'Credential link', 'https://')] },
  coursework: { kind: 'list', title: 'Relevant Coursework', add: 'Add course', arr: 'proj', fields: [], tip: 'Useful while you have little experience. Six to eight courses is plenty.' },
  publications: { kind: 'entries', title: 'Publications', add: 'Add publication', arr: 'proj', tip: 'Include papers under review, and say so.', fields: [
    f('title', 'Paper title', ''), f('org', 'Journal or conference', ''), f('end', 'Date', ''), f('url', 'Link or DOI', 'https://')] },
  profiles: { kind: 'entries', title: 'Coding Profiles', add: 'Add profile', arr: 'proj', tip: 'LeetCode, Codeforces, CodeChef, Kaggle. Add only if the rating helps you.', fields: [
    f('title', 'Site', 'LeetCode'), f('score', 'Rating or count', '1,850 rating, 450+ solved'), f('url', 'Profile link', 'https://leetcode.com/u/you')] },
  languages: { kind: 'list', title: 'Languages', add: 'Add language', arr: 'proj', fields: [], tip: 'Spoken languages, with your level.' },
  interests: { kind: 'list', title: 'Interests', add: 'Add interest', arr: 'proj', fields: [], tip: 'Optional. Specific beats generic: "restoring film cameras", not "reading".' },
  custom: { kind: 'entries', title: 'Custom Section', add: 'Add item', arr: 'exp', tip: 'Name it whatever you like.', fields: [
    f('title', 'Title', ''), f('org', 'Subtitle', ''), f('start', 'Start', ''), f('end', 'End', ''), f('loc', 'Place', ''), f('tech', 'Tech used', ''), f('score', 'Score', ''), f('url', 'Link', 'https://')] },
}

export const newEntry = (p: Partial<Entry> = {}): Entry => ({
  id: uid(), title: '', org: '', loc: '', start: '', end: '', score: '', tech: '', url: '', url2: '', bullets: [], ...p })
export const newSection = (type: SecType, p: Partial<Section> = {}): Section => ({
  id: uid(), type, title: SECS[type].title, text: '', entries: [], skills: [], list: [], ...p })
export const newBasics = (p: Partial<Basics> = {}): Basics => ({
  name: '', role: '', email: '', phone: '', location: '', links: [], photo: '', ...p })
export const newLetter = (): Letter => ({ to: 'Hiring Manager', company: '', role: '', date: '', body: '', signoff: 'Sincerely,' })

export const kindOf = (s: Section): Kind => SECS[s.type].kind
export const entryBlank = (e: Entry) =>
  !(e.title || e.org || e.loc || e.start || e.end || e.score || e.tech || e.url || e.url2 || e.bullets.some(b => b.trim()))
export function sectionBlank(s: Section): boolean {
  switch (kindOf(s)) {
    case 'text': return !s.text.trim()
    case 'list': return !s.list.some(x => x.trim())
    case 'skills': return !s.skills.some(r => r.items.trim())
    default: return !s.entries.some(e => !e.hidden && !entryBlank(e))
  }
}

/** Only http(s), mailto and tel are ever turned into links. */
export function safeUrl(u: string): string {
  const t = u.trim()
  if (!t || /^https?:\/\/$/i.test(t)) return ''
  if (/^(https?:\/\/|mailto:|tel:)/i.test(t)) return t
  if (/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^[^/:]+\.[a-z]{2,}(:\d+)?(\/|$)/i.test(t)) return ''
  return 'https://' + t.replace(/^\/+/, '')
}
export const shortUrl = (u: string) => u.trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '')

/** Inline marks: **bold**, *italic*, [text](url). Everything else stays literal. */
export interface Run { t: string; b?: boolean; i?: boolean; href?: string }
export function parseInline(src: string): Run[] {
  const out: Run[] = []
  const re = /\*\*([^*\n]+?)\*\*|(?<![*\w])\*(?=[^\s*])([^*\n]+?)(?<=[^\s*])\*(?![*\w])|\[([^\]\n]+)\]\(([^()\s]+(?:\([^()\s]*\)[^()\s]*)*)\)/g
  let last = 0, m: RegExpExecArray | null
  while ((m = re.exec(src))) {
    if (m.index > last) out.push({ t: src.slice(last, m.index) })
    if (m[1] != null) out.push({ t: m[1], b: true })
    else if (m[2] != null) out.push({ t: m[2], i: true })
    else { const href = safeUrl(m[4]); out.push(href ? { t: m[3], href } : { t: m[3] }) }
    last = re.lastIndex
  }
  if (last < src.length) out.push({ t: src.slice(last) })
  return out
}
export const plain = (s: string) => parseInline(s).map(r => r.t).join('')

export const dateRange = (e: Pick<Entry, 'start' | 'end'>) => [e.start.trim(), e.end.trim()].filter(Boolean).join(' – ')

/** Accepts anything (old saves, imports, share links) and returns a complete, safe resume. */
export function normalise(x: any, fixDesign: (d: any) => import('./design').Design): Resume {
  const s = (v: any) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')
  const arr = (v: any): any[] => (Array.isArray(v) ? v.filter(i => i != null) : [])
  const b = x?.basics ?? {}
  return {
    v: 1, id: s(x?.id) || uid(), name: s(x?.name) || 'My resume', updated: Number(x?.updated) || Date.now(), jd: s(x?.jd),
    basics: {
      name: s(b.name), role: s(b.role), email: s(b.email), phone: s(b.phone), location: s(b.location),
      photo: /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(s(b.photo)) ? b.photo : '',
      links: arr(b.links).map(l => ({ id: s(l.id) || uid(), label: s(l.label), url: s(l.url) })),
    },
    sections: arr(x?.sections).filter(q => q.type in SECS).map(q => ({
      id: s(q.id) || uid(), type: q.type as SecType, title: s(q.title) || SECS[q.type as SecType].title, hidden: !!q.hidden, text: s(q.text),
      list: arr(q.list).map(s), skills: arr(q.skills).map(r => ({ id: s(r.id) || uid(), label: s(r.label), items: s(r.items) })),
      entries: arr(q.entries).map(e => ({
        id: s(e.id) || uid(), hidden: !!e.hidden, title: s(e.title), org: s(e.org), loc: s(e.loc), start: s(e.start), end: s(e.end),
        score: s(e.score), tech: s(e.tech), url: s(e.url), url2: s(e.url2), bullets: arr(e.bullets).map(s) })),
    })),
    design: fixDesign(x?.design),
    letter: { ...newLetter(), ...Object.fromEntries(Object.entries(x?.letter ?? {}).filter(([k, v]) => k in newLetter() && typeof v === 'string')) },
  }
}

export function sampleContent(): Pick<Resume, 'basics' | 'sections'> {
  return {
    basics: newBasics({
      name: 'Asha Verma', role: 'Software Engineer', email: 'asha.verma@example.com', phone: '+91 98765 43210', location: 'Chennai, India',
      links: [{ id: 'l1', label: '', url: 'linkedin.com/in/ashaverma' }, { id: 'l2', label: '', url: 'github.com/ashaverma' }] }),
    sections: [
      newSection('education', { id: 'edu', entries: [
        newEntry({ id: 'e1', org: 'Southern Institute of Technology', title: 'B.Tech in Computer Science and Engineering', start: 'Aug 2024', end: 'May 2028', score: 'CGPA: 8.9/10', loc: 'Chennai, India' }),
        newEntry({ id: 'e2', org: 'Green Valley Public School', title: 'Class XII, CBSE', start: '', end: 'May 2024', score: '94.2%', loc: 'Patna, India' })] }),
      newSection('experience', { id: 'exp', entries: [
        newEntry({ id: 'x1', title: 'Software Engineering Intern', org: 'Northwind Payments', loc: 'Bengaluru, India', start: 'May 2026', end: 'Jul 2026', bullets: [
          'Cut checkout API latency from 480 ms to 190 ms by adding a **Redis** cache and removing N+1 queries',
          'Built a refund dashboard in **React** and **Go** that support staff use for 300+ requests a week',
          'Raised unit test coverage of the billing service from 54% to 81% and added it to the CI checks'] }),
        newEntry({ id: 'x2', title: 'Undergraduate Research Assistant', org: 'Distributed Systems Lab', loc: 'Chennai, India', start: 'Jan 2026', end: 'Present', bullets: [
          'Simulated task placement across 50 fog nodes in Python to compare four scheduling policies',
          'Reduced deadline misses by 23% with a queue-aware policy, written up for a student workshop'] })] }),
      newSection('projects', { id: 'prj', entries: [
        newEntry({ id: 'p1', title: 'CampusRide', tech: 'React, Node.js, PostgreSQL, Docker', start: 'Jan 2026', end: 'Mar 2026', url: 'github.com/ashaverma/campusride', url2: 'campusride.example.com', bullets: [
          'Launched a ride-sharing app used by 420 students, with live seat counts over WebSockets',
          'Designed a matching query that returns nearby rides in under 60 ms on 10,000 rows',
          'Deployed with Docker and GitHub Actions, taking releases from 25 minutes to 4'] }),
        newEntry({ id: 'p2', title: 'NoteLens', tech: 'Python, FastAPI, PyTorch', start: 'Sep 2025', end: 'Nov 2025', url: 'github.com/ashaverma/notelens', bullets: [
          'Trained a handwriting model that reads lecture notes with 92% word accuracy on 1,200 pages',
          'Served it through a FastAPI endpoint with batching, handling 40 pages a minute on one CPU'] }),
        newEntry({ id: 'p3', title: 'TinyShell', tech: 'C, Linux', start: 'Mar 2025', end: 'Apr 2025', url: 'github.com/ashaverma/tinyshell', bullets: [
          'Wrote a Unix shell with pipes, redirection and job control in 900 lines of C',
          'Checked it with 60 scripted tests and Valgrind, with no leaks reported'] })] }),
      newSection('leadership', { id: 'led', entries: [
        newEntry({ id: 'l1', title: 'Technical Lead', org: 'Coding Club', loc: 'Chennai, India', start: 'Jul 2025', end: 'Present', bullets: [
          'Ran 12 weekly sessions on data structures for 90 first-year students',
          'Organised a 24-hour hackathon with 38 teams and a budget of ₹60,000'] })] }),
      newSection('skills', { id: 'skl', skills: [
        { id: 's1', label: 'Languages', items: 'Java, Python, C++, JavaScript, TypeScript, SQL' },
        { id: 's2', label: 'Frameworks', items: 'React, Node.js, Express, FastAPI, Spring Boot' },
        { id: 's3', label: 'Tools', items: 'Git, Docker, Linux, AWS, PostgreSQL, Redis, Postman' }] }),
      newSection('achievements', { id: 'ach', list: [
        'Finalist, Smart India Hackathon 2025, among 1,300+ teams', 'Solved 600+ problems on LeetCode, contest rating 1,870'] }),
    ],
  }
}
