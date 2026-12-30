import { create } from 'zustand'
import { type Job, type Resume, STATUSES, newBasics, newEntry, newLetter, newSection, normalise, sampleContent, uid } from './model'
import { type Design, JAKE, fixDesign, orderSections, templateById } from './design'

const KEY = 'onepager.v1', VKEY = 'onepager.versions'
interface Saved { app: 'onepager'; v: 1; resumes: Resume[]; jobs: Job[]; favs: string[]; dismissed: string[]; gone: Record<string, number>; metaAt: number }
export interface Version { t: number; label: string; resume: Resume }

const str = (v: any) => (typeof v === 'string' ? v : '')
export const fixJob = (j: any): Job => ({ id: str(j?.id) || uid(), company: str(j?.company), role: str(j?.role), url: str(j?.url), status: STATUSES.includes(j?.status) ? j.status : 'Saved', date: str(j?.date), followUp: str(j?.followUp), notes: str(j?.notes), resumeId: str(j?.resumeId) })
function load(): Pick<State, 'resumes' | 'jobs' | 'favs' | 'dismissed' | 'gone' | 'metaAt'> {
  const empty = { resumes: [], jobs: [], favs: [], dismissed: [], gone: {}, metaAt: 0 }
  let raw: string | null = null
  try { raw = localStorage.getItem(KEY) } catch { return empty }
  if (!raw) return empty
  try {
    const j = JSON.parse(raw) as Partial<Saved>, list = (v: any) => (Array.isArray(v) ? v : [])
    return { resumes: list(j.resumes).map(r => normalise(r, fixDesign)), jobs: list(j.jobs).map(fixJob), favs: list(j.favs).map(str).filter(Boolean), dismissed: list(j.dismissed).map(str).filter(Boolean), gone: j.gone && typeof j.gone === 'object' ? j.gone : {}, metaAt: Number(j.metaAt) || 0 }
  } catch {
    try { localStorage.setItem(KEY + '.damaged', raw) } catch { /* full */ } // never throw a person's data away
    return empty
  }
}

export interface Toast { id: number; text: string; undo?: () => void; bad?: boolean }
interface Hist { past: Resume[]; future: Resume[]; key: string; at: number }
export interface State {
  resumes: Resume[]; jobs: Job[]; favs: string[]; dismissed: string[]
  /** ids deleted here and not yet deleted in the account */
  gone: Record<string, number>; metaAt: number
  hist: Record<string, Hist>; saveError: string; toast: Toast | null
  add: (r: Resume) => string
  /** key groups quick edits to the same field into one undo step */
  edit: (id: string, f: (r: Resume) => Resume, key?: string) => void
  undo: (id: string) => void; redo: (id: string) => void
  remove: (id: string) => void; duplicate: (id: string) => string
  setJobs: (f: (j: Job[]) => Job[]) => void
  fav: (id: string) => void; dismiss: (id: string) => void
  say: (text: string, o?: { undo?: () => void; bad?: boolean }) => void; hush: () => void
  receive: (f: (rs: Resume[]) => Resume[]) => void; receiveMeta: (m: Pick<State, 'jobs' | 'favs' | 'dismissed'>, at: number) => void; forgetGone: (id: string) => void; wipe: () => void
}
let tid = 0, fromCloud = false
const listeners: (() => void)[] = []
/** Called when the person changes something, not when the account sends something in. */
export const onLocalChange = (f: () => void) => { listeners.push(f) }
export const useStore = create<State>((set, get) => ({
  ...load(), hist: {}, saveError: '', toast: null,
  add: r => { set(s => ({ resumes: [r, ...s.resumes] })); return r.id },
  edit: (id, f, key = '') => set(s => {
    const cur = s.resumes.find(r => r.id === id)
    if (!cur) return s
    const next = f(cur)
    if (next === cur) return s
    const h = s.hist[id] ?? { past: [], future: [], key: '', at: 0 }, now = Date.now()
    const merge = key !== '' && key === h.key && now - h.at < 1200
    return { resumes: s.resumes.map(r => (r.id === id ? { ...next, updated: now } : r)),
      hist: { ...s.hist, [id]: { past: merge ? h.past : [...h.past.slice(-199), cur], future: [], key, at: now } } }
  }),
  undo: id => set(s => {
    const h = s.hist[id], cur = s.resumes.find(r => r.id === id)
    if (!h?.past.length || !cur) return s
    const prev = h.past[h.past.length - 1]
    return { resumes: s.resumes.map(r => (r.id === id ? { ...prev, updated: Date.now() } : r)), hist: { ...s.hist, [id]: { past: h.past.slice(0, -1), future: [cur, ...h.future], key: '', at: 0 } } }
  }),
  redo: id => set(s => {
    const h = s.hist[id], cur = s.resumes.find(r => r.id === id)
    if (!h?.future.length || !cur) return s
    return { resumes: s.resumes.map(r => (r.id === id ? { ...h.future[0], updated: Date.now() } : r)), hist: { ...s.hist, [id]: { past: [...h.past, cur], future: h.future.slice(1), key: '', at: 0 } } }
  }),
  remove: id => {
    const i = get().resumes.findIndex(r => r.id === id), r = get().resumes[i]
    if (!r) return
    set(s => ({ resumes: s.resumes.filter(x => x.id !== id), gone: { ...s.gone, [id]: Date.now() } }))
    get().say(`Deleted "${r.name}"`, { undo: () => { get().forgetGone(id); set(s => ({ resumes: [...s.resumes.slice(0, i), { ...r, updated: Date.now() }, ...s.resumes.slice(i)] })) } })
  },
  duplicate: id => {
    const r = get().resumes.find(x => x.id === id)!
    return get().add({ ...structuredClone(r), id: uid(), name: r.name.replace(/( copy)?$/, ' copy'), updated: Date.now() })
  },
  setJobs: f => set(s => ({ jobs: f(s.jobs), metaAt: Date.now() })),
  fav: id => set(s => ({ favs: s.favs.includes(id) ? s.favs.filter(x => x !== id) : [...s.favs, id], metaAt: Date.now() })),
  dismiss: id => set(s => ({ dismissed: [...s.dismissed, id], metaAt: Date.now() })),
  say: (text, o = {}) => set({ toast: { id: ++tid, text, ...o } }),
  hush: () => set({ toast: null }),
  receive: f => { fromCloud = true; set(s => ({ resumes: f(s.resumes) })); fromCloud = false },
  receiveMeta: (m, at) => { fromCloud = true; set({ ...m, metaAt: at }); fromCloud = false },
  forgetGone: id => set(s => { if (!(id in s.gone)) return s; const { [id]: _, ...gone } = s.gone; return { gone } }),
  wipe: () => { fromCloud = true; set({ resumes: [], jobs: [], favs: [], dismissed: [], gone: {}, metaAt: 0, hist: {} }); fromCloud = false; save(); try { localStorage.removeItem(VKEY) } catch { /* ignore */ } },
}))

/* ---------- saving ---------- */
export const snapshot = (): Saved => { const s = useStore.getState(); return { app: 'onepager', v: 1, resumes: s.resumes, jobs: s.jobs, favs: s.favs, dismissed: s.dismissed, gone: s.gone, metaAt: s.metaAt } }
let timer: ReturnType<typeof setTimeout> | undefined
function save() {
  clearTimeout(timer); timer = undefined
  let err = ''
  try { localStorage.setItem(KEY, JSON.stringify(snapshot())) } catch { err = 'This browser is not letting the site save. Download a backup before you close the tab.' }
  if (useStore.getState().saveError !== err) useStore.setState({ saveError: err })
}
useStore.subscribe((s, p) => {
  if (s.resumes === p.resumes && s.jobs === p.jobs && s.favs === p.favs && s.dismissed === p.dismissed && s.gone === p.gone) return
  if (!fromCloud && (s.resumes !== p.resumes || s.metaAt !== p.metaAt)) listeners.forEach(f => f())
  clearTimeout(timer); timer = setTimeout(save, 300)
})
addEventListener('pagehide', () => { if (timer) save() })
document.addEventListener('visibilitychange', () => { if (document.hidden && timer) save() })
// Two tabs open: take the other tab's version unless this one has unsaved edits.
addEventListener('storage', e => { if (e.key === KEY && e.newValue && !timer) useStore.setState({ ...load(), hist: {} }) })

/* ---------- named versions ---------- */
const allV = (): Record<string, Version[]> => { try { return JSON.parse(localStorage.getItem(VKEY) ?? '{}') } catch { return {} } }
export const versionsOf = (id: string): Version[] => { const v = allV()[id]; return Array.isArray(v) ? v : [] }
export function saveVersion(r: Resume, label: string): boolean {
  const a = allV(); a[r.id] = [{ t: Date.now(), label, resume: r }, ...(a[r.id] ?? [])].slice(0, 25)
  try { localStorage.setItem(VKEY, JSON.stringify(a)); return true } catch { return false }
}
export function dropVersion(id: string, t: number) { const a = allV(); a[id] = (a[id] ?? []).filter(v => v.t !== t); try { localStorage.setItem(VKEY, JSON.stringify(a)) } catch { /* ignore */ } }

/* ---------- new resumes ---------- */
export interface Start { name: string; email: string; phone: string; college: string; degree: string; start: string; end: string; score: string; github: string; linkedin: string }
export function blankResume(p: Partial<Start>, tpl = 'jake-classic'): Resume {
  const t = templateById(tpl), link = (url = '') => ({ id: uid(), label: '', url })
  return {
    v: 1, id: uid(), name: p.name?.trim() ? `${p.name.trim().split(/\s+/)[0]}'s resume` : 'My resume', updated: Date.now(), jd: '', letter: newLetter(), design: t ? { ...t.d } : { ...JAKE },
    basics: newBasics({ name: p.name ?? '', email: p.email ?? '', phone: p.phone ?? '', links: [link(p.linkedin), link(p.github)] }),
    sections: orderSections([
      newSection('education', { entries: [newEntry({ org: p.college ?? '', title: p.degree ?? '', start: p.start ?? '', end: p.end ?? '', score: p.score ?? '' })] }),
      newSection('experience', { entries: [] }), newSection('projects', { entries: [newEntry({ bullets: [''] })] }),
      newSection('skills', { skills: ['Languages', 'Frameworks', 'Tools'].map(label => ({ id: uid(), label, items: '' })) }),
      newSection('achievements', { list: [''] }), newSection('leadership', { entries: [] })], t?.order),
  }
}
export function sampleResume(tpl = 'jake-classic'): Resume {
  const t = templateById(tpl), s = sampleContent()
  return normalise({ ...s, id: uid(), name: 'Example resume', sections: orderSections(s.sections, t?.order).map(x => ({ ...x, id: uid() })), design: t?.d ?? JAKE }, fixDesign)
}
export function applyTemplate(r: Resume, tpl: string): Resume {
  const t = templateById(tpl)
  if (!t) return r
  return { ...r, sections: orderSections(r.sections, t.order), design: { ...t.d, paper: r.design.paper } }
}
export const patchDesign = (r: Resume, p: Partial<Design>): Resume => ({ ...r, design: { ...r.design, ...p } })
