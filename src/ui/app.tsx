import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { type Job, type Resume, STATUSES, uid } from '../model'
import { EDU, EXP, type Family, JAKE_COMBOS, PROJ, TEMPLATES, templateById } from '../design'
import { applyTemplate, sampleResume, useStore } from '../store'
import { useCloud } from '../cloud'
import { decodeShare } from '../importers'
import { saveFile } from '../platform'
import { AccountDialog, SaveState } from './account'
import { ImportDialog, StartDialog, backup, download, go, oops } from './dialogs'
import { Editor } from './editor'
import { Preview, Thumb, demo } from './pages'
import { Icon, IconBtn, Menu, ago } from './kit'

const useHash = () => { const [h, set] = useState(location.hash.slice(1)); useEffect(() => { const f = () => { set(location.hash.slice(1)); scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, []); return h }

export function App() {
  const h = useHash(), resumes = useStore(s => s.resumes), toast = useStore(s => s.toast), hush = useStore(s => s.hush), recovering = useCloud(s => s.recovering)
  const [dlg, setDlg] = useState<{ k: 'start' | 'import' | 'account' | ''; tpl?: string }>({ k: '' })
  useEffect(() => { if (recovering) setDlg({ k: 'account' }) }, [recovering])
  useEffect(() => { if (!toast) return; const t = setTimeout(hush, toast.undo || toast.bad ? 9000 : 5000); return () => clearTimeout(t) }, [toast])
  const ed = h.startsWith('edit-') ? resumes.find(r => r.id === h.slice(5)) : undefined, start = (tpl?: string) => setDlg({ k: 'start', tpl })
  return <>
    {ed ? <Editor key={ed.id} r={ed} /> : <><Top h={h} onAccount={() => setDlg({ k: 'account' })} />{h.startsWith('s-') ? <Shared code={h.slice(2)} /> : h === 'templates' ? <Gallery start={start} /> : h === 'jobs' ? <Jobs /> : <Home start={start} imp={() => setDlg({ k: 'import' })} />}<Foot /></>}
    {dlg.k === 'start' && <StartDialog tpl={dlg.tpl} onClose={() => setDlg({ k: '' })} />}{dlg.k === 'import' && <ImportDialog onClose={() => setDlg({ k: '' })} />}{dlg.k === 'account' && <AccountDialog onClose={() => setDlg({ k: '' })} />}
    <div className="toasts" role="status" aria-live="polite">{toast && <div className={`toast ${toast.bad ? 'bad' : ''}`} key={toast.id}><span>{toast.text}</span>{toast.undo && <button type="button" onClick={() => { toast.undo!(); hush() }}>Undo</button>}<IconBtn n="x" label="Dismiss" onClick={hush} /></div>}</div>
  </>
}

function Top({ h, onAccount }: { h: string; onAccount: () => void }) {
  const c = useCloud()
  return <header className="top0"><a className="logo" href="#" onClick={e => { e.preventDefault(); go('') }}><svg width="22" height="28" viewBox="0 0 22 28" aria-hidden="true"><path d="M0 0h22v28H0z" fill="currentColor" /><path d="M5 6h12M4 11h14M4 15h14M4 19h9" stroke="var(--bg)" strokeWidth="1.8" /><path d="M4 22.500h8" stroke="var(--hl)" strokeWidth="3" /></svg>Onepager</a>
    <nav aria-label="Main">{[['', 'Resumes'], ['templates', 'Layouts'], ['jobs', 'Job tracker']].map(([k, t]) => <a key={k} href={'#' + k} aria-current={h === k ? 'page' : undefined} onClick={e => { e.preventDefault(); go(k) }}>{t}</a>)}</nav>
    <span className="sp1" />{c.mode === 'in' && c.via === 'claude' && <SaveState />}{c.via === 'supabase' && c.mode === 'out' && <button type="button" className="btn" onClick={onAccount}>Sign in</button>}{c.via === 'supabase' && c.mode === 'in' && <button type="button" className="btn" onClick={onAccount}>Account</button>}</header>
}
const Foot = () => { const via = useCloud(s => s.via); return <footer className="foot"><p>Free, with no watermark and no ads. {via ? 'Without an account, your resumes stay in this browser.' : 'Your resumes stay in this browser.'}</p><p>The original layout follows <a href="https://github.com/jakegut/resume" target="_blank" rel="noreferrer">Jake Gutierrez's resume template</a>, MIT licensed.</p></footer> }

function Home({ start, imp }: { start: (t?: string) => void; imp: () => void }) {
  const resumes = useStore(s => s.resumes), { duplicate, remove, say } = useStore.getState(), jobs = useStore(s => s.jobs), cloud = useCloud(), err = useStore(s => s.saveError)
  const [q, setQ] = useState(''), list = useMemo(() => [...resumes].sort((a, b) => b.updated - a.updated).filter(r => !q.trim() || `${r.name} ${r.basics.name} ${r.letter.company}`.toLowerCase().includes(q.trim().toLowerCase())), [resumes, q])
  const hero = useMemo(() => ['jake-duration-beside-degree', 'jake-classic', 'jake-side-bar-mark'].map(i => demo(templateById(i)!)), [])
  return <main>
    {!resumes.length && <section className="hero"><div className="htx"><h1>Jake's resume, arranged your way</h1><p>Pick from {TEMPLATES.length} layouts, or decide for yourself where the degree, dates, place and CGPA go. Then download a clean PDF for free.</p>
      <div className="row"><button type="button" className="btn pri big" onClick={() => start()}>Start my resume</button><button type="button" className="btn big" onClick={imp}>Import one</button></div><p><button type="button" className="lnk" onClick={() => go('edit-' + useStore.getState().add(sampleResume()))}>Try it with an example</button></p></div>
      <div className="fan" aria-hidden="true">{hero.map(r => <Thumb key={r.id} r={r} />)}</div></section>}
    {resumes.length > 0 && <section className="mine"><header className="row"><h1>Your resumes</h1><span className="sp1" />{resumes.length > 5 && <input type="search" aria-label="Find a resume" placeholder="Find a resume" value={q} onChange={e => setQ(e.target.value)} />}<button type="button" className="btn" onClick={imp}>Import</button><button type="button" className="btn pri" onClick={() => start()}><Icon n="plus" />New resume</button></header>
      {err && <p className="alert" role="alert">{err}</p>}
      <ul className="cards">{list.map(r => <li key={r.id}><button type="button" className="th" onClick={() => go('edit-' + r.id)} aria-label={`Open ${r.name}`}><Thumb r={r} /></button>
        <div className="cap"><div><b>{r.name}</b><small>Edited {ago(r.updated)}{(n => n ? `, used for ${n} job${n > 1 ? 's' : ''}` : '')(jobs.filter(j => j.resumeId === r.id).length)}</small></div>
          <IconBtn n="dl" label={`Download ${r.name} as PDF`} onClick={() => download(r, 'pdf').catch(oops)} /><Menu label={`More for ${r.name}`} icon="more">{close => <ul><li><button type="button" onClick={() => { duplicate(r.id); close(); say('Copied. It is first in the list.') }}>Duplicate</button></li><li><button type="button" onClick={() => { close(); remove(r.id) }}>Delete</button></li></ul>}</Menu></div></li>)}</ul>
      {!list.length && <p className="tip">Nothing matches "{q}".</p>}
      <p className="hint">{cloud.mode === 'in' ? 'Saved to your account, so the same list opens on your other devices.' : cloud.via === 'supabase' ? 'Only in this browser for now. Sign in to open them anywhere.' : 'Only in this browser. Keep a backup if they matter.'} <button type="button" className="lnk" onClick={backup}>Download a backup</button></p></section>}
    <section className="why"><h2>What it does</h2><dl>{[
      ['Moves any detail anywhere', `Drag the degree, duration, place or CGPA to the left, the right, the next line, or off the page. That alone gives ${EDU_EXP} arrangements before you touch a font.`],
      ['Downloads for free', 'PDF, Word, LaTeX for Overleaf, plain text and more. No watermark, no trial, no card.'],
      ['Fits one page', 'One button shrinks spacing first and type last, only as far as needed.'],
      ['Reads your PDF back', 'See the exact text that application portals will pull out of your file.'],
      ['Checks your writing', 'Flags weak openings, missing numbers and filler as you type, and says how to fix them.'],
      ['Matches a job post', 'Paste the post and see which of its skills your resume does not mention.'],
    ].map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl><button type="button" className="btn" onClick={() => go('templates')}>See all {TEMPLATES.length} layouts</button></section></main>
}
const EDU_EXP = (EDU.length * EXP.length * PROJ.length).toLocaleString('en-IN')

const FAMS: ('All' | 'Starred' | Family)[] = ['Jake', 'Classic', 'Modern', 'Two column', 'Timeline', 'Academic', 'All', 'Starred']
function Gallery({ start }: { start: (t: string) => void }) {
  const resumes = useStore(s => s.resumes), favs = useStore(s => s.favs), { fav, edit, say, undo } = useStore.getState()
  const [fam, setFam] = useState<(typeof FAMS)[number]>('Jake'), [q, setQ] = useState(''), dq = useDeferredValue(q), [one, setOne] = useState(false), [full, setFull] = useState(false), [own, setOwn] = useState(''), cur = resumes.find(r => r.id === own)
  const list = useMemo(() => TEMPLATES.filter(t => (fam === 'All' || (fam === 'Starred' ? favs.includes(t.id) : t.family === fam)) && (!one || t.ats === 'high') && `${t.name} ${t.note} ${t.group}`.toLowerCase().includes(dq.trim().toLowerCase())), [fam, dq, one, favs])
  const groups = useMemo(() => [...list.reduce((m, t) => m.set(t.group, [...(m.get(t.group) ?? []), t]), new Map<string, typeof list>())], [list])
  const use = (id: string) => { if (!cur) return start(id); edit(cur.id, r => applyTemplate(r, id)); go('edit-' + cur.id); say('Layout changed. Your text is the same.', { undo: () => undo(cur.id) }) }
  return <main className="gal"><h1>{TEMPLATES.length} layouts</h1><p className="lead">{TEMPLATES.filter(t => t.family === 'Jake').length} of them are Jake's resume with something moved, dropped or restyled. Inside the editor you can mix any of them, for {JAKE_COMBOS.toLocaleString('en-IN')} Jake combinations.</p>
    <div className="filt"><div className="chips" role="group" aria-label="Kind">{FAMS.map(f => <button type="button" key={f} aria-pressed={f === fam} onClick={() => setFam(f)}>{f}<small>{f === 'All' ? TEMPLATES.length : f === 'Starred' ? favs.length : TEMPLATES.filter(t => t.family === f).length}</small></button>)}</div>
      <input type="search" aria-label="Search layouts" placeholder="Search, for example dates or CGPA" value={q} onChange={e => setQ(e.target.value)} /><label className="tog"><input type="checkbox" role="switch" checked={one} onChange={e => setOne(e.target.checked)} /><span>One column only</span></label><label className="tog"><input type="checkbox" role="switch" checked={full} onChange={e => setFull(e.target.checked)} /><span>Whole page</span></label>
      {resumes.length > 0 && <select aria-label="Whose details to show" value={own} onChange={e => setOwn(e.target.value)}><option value="">Show an example</option>{resumes.map(r => <option key={r.id} value={r.id}>Show {r.name}</option>)}</select>}</div>
    {groups.map(([g, ts]) => <section key={g}><h2>{g}</h2><ul className={`cards ${!full && ts[0].family === 'Jake' ? 'big' : ''}`}>{ts.map(t => <li key={t.id}><button type="button" className="th" onClick={() => use(t.id)} aria-label={`Use ${t.name}`}><Card t={t} own={cur} crop={!full && t.family === 'Jake'} /></button>
      <div className="cap"><div><b>{t.name}</b><small>{t.note}</small></div><IconBtn n="star" on={favs.includes(t.id)} label={favs.includes(t.id) ? `Unstar ${t.name}` : `Star ${t.name}`} onClick={() => fav(t.id)} /></div></li>)}</ul></section>)}
    {!list.length && <p className="tip">{fam === 'Starred' && !q ? 'Star a layout and it will wait for you here and in the editor.' : 'Nothing matches. Try another word, or choose All.'}</p>}</main>
}
function Card({ t, own, crop }: { t: (typeof TEMPLATES)[number]; own?: Resume; crop: boolean }) { const r = useMemo(() => demo(t, own), [t, own]); return <Thumb r={r} crop={crop} /> }

function Shared({ code }: { code: string }) {
  const [r, setR] = useState<Resume | null>(null), [bad, setBad] = useState(false), noop = useMemo(() => () => {}, [])
  useEffect(() => { setBad(false); decodeShare(code).then(setR, () => setBad(true)) }, [code])
  if (bad) return <main className="gal"><h1>This link is incomplete</h1><p className="lead">Part of it was probably cut off when it was copied. Ask for it again.</p></main>
  if (!r) return <main className="gal"><p>Opening…</p></main>
  return <main className="shared"><header className="row"><h1>{r.basics.name || 'Resume'}</h1><span className="sp1" /><button type="button" className="btn" onClick={() => { const id = useStore.getState().add({ ...r, id: uid(), updated: Date.now() }); go('edit-' + id) }}>Edit a copy</button><button type="button" className="btn pri" onClick={() => download(r, 'pdf').catch(oops)}><Icon n="dl" />PDF</button></header><Preview r={r} kind="resume" zoom={1} onInfo={noop} onPick={noop} /></main>
}

/* ---------- job tracker ---------- */
const local = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const csvCell = (s: string) => { const v = /^[=+\-@\t\r]/.test(s) ? "'" + s : s; return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v }
function Jobs() {
  const jobs = useStore(s => s.jobs), resumes = useStore(s => s.resumes), { setJobs, say } = useStore.getState(), [show, setShow] = useState<'All' | Job['status']>('All'), [open, setOpen] = useState('')
  const put = (id: string, p: Partial<Job>) => setJobs(js => js.map(j => (j.id === id ? { ...j, ...p } : j))), today = local()
  const add = () => { const j: Job = { id: uid(), company: '', role: '', url: '', status: 'Saved', date: today, followUp: '', notes: '', resumeId: '' }; setJobs(js => [j, ...js]); setOpen(j.id); setShow('All') }
  const csv = () => saveFile('job-tracker.csv', new Blob(['\ufeff' + [['Company', 'Role', 'Status', 'Date', 'Follow up', 'Link', 'Resume', 'Notes'], ...jobs.map(j => [j.company, j.role, j.status, j.date, j.followUp, j.url, resumes.find(r => r.id === j.resumeId)?.name ?? '', j.notes])].map(r => r.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv' })).catch(oops)
  const list = jobs.filter(j => show === 'All' || j.status === show), due = jobs.filter(j => j.followUp && j.followUp <= today && !['Rejected', 'Offer'].includes(j.status))
  return <main className="gal jobs"><header className="row"><h1>Job tracker</h1><span className="sp1" />{jobs.length > 0 && <button type="button" className="btn" onClick={csv}>Download as CSV</button>}<button type="button" className="btn pri" onClick={add}><Icon n="plus" />Add a job</button></header>
    {!jobs.length ? <p className="lead">Note where you applied, which resume you sent, and when to follow up. Add your first one when you are ready.</p> : <>
      {due.length > 0 && <p className="note">Follow up today: {due.map(j => j.company || 'Untitled').join(', ')}</p>}
      <div className="chips" role="group" aria-label="Status">{(['All', ...STATUSES] as const).map(s => <button type="button" key={s} aria-pressed={s === show} onClick={() => setShow(s)}>{s}<small>{s === 'All' ? jobs.length : jobs.filter(j => j.status === s).length}</small></button>)}</div>
      <ul className="joblist">{list.map(j => <li key={j.id} className={'st-' + STATUSES.indexOf(j.status)}><div className="jr"><button type="button" className="jt" aria-expanded={open === j.id} onClick={() => setOpen(open === j.id ? '' : j.id)}><b>{j.company || 'Company'}</b><span>{j.role || 'Role'}</span></button>
        <select aria-label={`Status for ${j.company || 'this job'}`} value={j.status} onChange={e => put(j.id, { status: e.target.value as Job['status'], ...(e.target.value === 'Applied' ? { date: today } : {}) })}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></div>
        {open === j.id && <div className="jd"><div className="g2 auto"><F l="Company"><input value={j.company} onChange={e => put(j.id, { company: e.target.value })} autoFocus={!j.company} /></F><F l="Role"><input value={j.role} onChange={e => put(j.id, { role: e.target.value })} /></F><F l="Link to the post"><input value={j.url} onChange={e => put(j.id, { url: e.target.value })} /></F>
          <F l="Resume sent"><select value={j.resumeId} onChange={e => put(j.id, { resumeId: e.target.value })}><option value="">None chosen</option>{resumes.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></F><F l="Date"><input type="date" value={j.date} onChange={e => put(j.id, { date: e.target.value })} /></F><F l="Follow up on"><input type="date" value={j.followUp} onChange={e => put(j.id, { followUp: e.target.value })} /></F></div>
          <F l="Notes"><textarea rows={3} value={j.notes} onChange={e => put(j.id, { notes: e.target.value })} /></F><div className="row">{/^https?:\/\//i.test(j.url) && <a className="btn" href={j.url} target="_blank" rel="noreferrer">Open post</a>}{j.resumeId && resumes.some(r => r.id === j.resumeId) && <button type="button" className="btn" onClick={() => go('edit-' + j.resumeId)}>Open resume</button>}<button type="button" className="btn" onClick={() => { const i = jobs.indexOf(j); setJobs(js => js.filter(x => x.id !== j.id)); say(`Removed ${j.company || 'job'}`, { undo: () => setJobs(js => [...js.slice(0, i), j, ...js.slice(i)]) }) }}>Remove</button></div></div>}</li>)}</ul>{!list.length && <p className="tip">No jobs at this stage.</p>}</>}</main>
}
const F = ({ l, children }: { l: string; children: React.ReactNode }) => <label className="fld"><span className="lab">{l}</span>{children}</label>
