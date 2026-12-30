import { useEffect, useMemo, useState } from 'react'
import { type Resume, plain } from '../model'
import { type Readback, analyse, matchJob, readback } from '../analyze'
import { toText } from '../exporters'
import { pdfToText } from '../importers'
import { prompts } from '../ai'
import { copy } from '../platform'
import type { Edit } from './content'
import { AiDialog, download, oops } from './dialogs'
import { Area, Icon, Input } from './kit'
import { useStore } from '../store'

export function CheckPanel({ r, pages, jump }: { r: Resume; pages: number; jump: (p: string) => void }) {
  const a = useMemo(() => analyse(r, pages), [r, pages]), [rb, setRb] = useState<Readback | null>(null), [busy, setBusy] = useState(false), [ai, setAi] = useState(false)
  useEffect(() => setRb(null), [r])
  const run = async () => { setBusy(true); try { const p = await (await import('../pdf')).makePdf(r); setRb(readback(r, await pdfToText(p.bytes))) } catch (e) { oops(e) } setBusy(false) }
  const todo = a.checks.filter(c => c.level !== 'good').sort((x, y) => (y.max - y.pts) - (x.max - x.pts)), ok = a.checks.filter(c => c.level === 'good')
  return <div className="chk">
    <div className="score"><b>{a.score}</b><span>out of 100</span><div className="bar"><i style={{ width: a.score + '%' }} /></div></div>
    <p className="tip">This is our own checklist, built on common recruiter advice. No company sees or uses this number.</p>
    <h3>{todo.length ? 'Fix these, biggest gain first' : 'Nothing left to fix'}</h3>
    <ul className="cl">{todo.map(c => <li key={c.id} className={c.level}><b>{c.title}</b><p>{c.detail}</p>{c.go && <button type="button" className="lnk" onClick={() => jump(c.go!)}>Show me</button>}</li>)}</ul>
    {ok.length > 0 && <details><summary>{ok.length} checks passed</summary><ul className="okl">{ok.map(c => <li key={c.id}><Icon n="check" s={16} />{c.title}</li>)}</ul></details>}
    <h3>What hiring software reads</h3><p className="tip">Makes your real PDF, then reads it back the way application portals do.</p>
    <button type="button" className="btn" disabled={busy} onClick={run}>{busy ? 'Reading your PDF…' : 'Read my PDF back'}</button>
    {rb && <div className="rb"><ul className="okl">{rb.tests.map(t => <li key={t.name} className={t.ok ? '' : 'no'}><Icon n={t.ok ? 'check' : 'x'} s={16} /><b>{t.name}</b> {t.note}</li>)}</ul><pre tabIndex={0}>{rb.text.trim()}</pre></div>}
    <h3>Get a second opinion</h3><button type="button" className="btn" onClick={() => setAi(true)}><Icon n="wand" /> Ask AI to review it</button>
    {ai && <AiDialog title="Recruiter-style review" prompt={prompts.review(r)} onClose={() => setAi(false)} />}
  </div>
}

export function MatchPanel({ r, edit }: { r: Resume; edit: Edit }) {
  const text = useMemo(() => toText(r), [r]), m = useMemo(() => (r.jd.trim() ? matchJob(r.jd, text) : null), [r.jd, text]), say = useStore(s => s.say)
  const skills = r.sections.find(s => s.type === 'skills')
  const add = (term: string) => {
    if (!skills) { say('Add a skills section first.', { bad: true }); return }
    edit(x => ({ ...x, sections: x.sections.map(s => { if (s.id !== skills.id) return s; const rows = s.skills.length ? s.skills : [{ id: 'x' + Date.now(), label: '', items: '' }], i = rows.length - 1; return { ...s, skills: rows.map((q, j) => (j === i ? { ...q, items: q.items.trim() ? `${q.items.trim().replace(/,$/, '')}, ${term}` : term } : q)) } }) }))
    say(`Added ${term} to your last skill group.`)
  }
  return <div className="chk"><p className="tip">Paste the job post. It stays with this resume, so make a copy of your resume for each company.</p>
    <div className="fld"><label htmlFor="jd">Job post</label><Area id="jd" min={6} value={r.jd} onChange={v => edit(x => ({ ...x, jd: v }), 'jd')} placeholder="Paste the whole post here" /></div>
    {m && (m.found.length + m.missing.length === 0 ? <p className="tip">No known skills were found in that text. Paste the part that lists requirements.</p> : <>
      <div className="score"><b>{m.score}%</b><span>of the skills they mention are on your resume</span><div className="bar"><i style={{ width: m.score + '%' }} /></div></div>
      {m.missing.length > 0 && <><h3>Not on your resume</h3><p className="tip">Add only what you can answer questions on. Better still, show it in a bullet.</p><div className="terms">{m.missing.map(x => <button type="button" key={x.term} onClick={() => add(x.term)} aria-label={`Add ${x.term} to skills`}>{x.term}{x.jd > 1 && <small>{x.jd}×</small>}<Icon n="plus" s={14} /></button>)}</div></>}
      {m.found.length > 0 && <><h3>Already there</h3><div className="terms have">{m.found.map(x => <span key={x.term}><Icon n="check" s={14} />{x.term}</span>)}</div></>}</>)}
  </div>
}

const STARTER = (r: Resume) => {
  const p = r.sections.find(s => s.type === 'projects')?.entries.find(e => e.title.trim() && !e.hidden), e = r.sections.find(s => s.type === 'education')?.entries.find(x => x.title.trim() || x.org.trim()), b = p?.bullets.find(x => x.trim())
  return `Dear ${r.letter.to || 'Hiring Manager'},

I am applying for the ${r.letter.role || '[role]'} position at ${r.letter.company || '[company]'}. I am studying ${e ? [plain(e.title), plain(e.org)].filter(Boolean).join(' at ') : '[degree] at [college]'}, and [one true reason this team or product interests you].

${p ? `The work I would point to first is ${plain(p.title)}${p.tech ? `, built with ${p.tech}` : ''}. ${b ? `In short: ${plain(b).replace(/[.]?$/, '.')}` : '[What it does and what came of it.]'}` : '[The project you are proudest of, what you did and what came of it.]'} [How that experience fits what this job needs.]

I would be glad to talk it through. Thank you for your time.`
}
export function LetterPanel({ r, edit }: { r: Resume; edit: Edit }) {
  const l = r.letter, set = (k: keyof typeof l) => (v: string) => edit(x => ({ ...x, letter: { ...x.letter, [k]: v } }), 'L' + k), [ai, setAi] = useState(false), [busy, setBusy] = useState(false), say = useStore(s => s.say)
  const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  return <div className="chk"><p className="tip">Uses the same name, contact line and font as your resume.</p>
    <div className="g2"><Input label="Company" value={l.company} onChange={set('company')} /><Input label="Role" value={l.role} onChange={set('role')} /></div>
    <div className="g2"><Input label="Addressed to" value={l.to} onChange={set('to')} /><Input label="Date" value={l.date} onChange={set('date')} placeholder={today()} /></div>
    <div className="fld"><label htmlFor="lbody">Letter</label><Area id="lbody" min={10} value={l.body} onChange={set('body')} placeholder="Leave a blank line between paragraphs" /></div>
    <Input label="Sign-off" value={l.signoff} onChange={set('signoff')} />
    <div className="row">{!l.body.trim() && <button type="button" className="btn" onClick={() => edit(x => ({ ...x, letter: { ...x.letter, date: x.letter.date || today(), body: STARTER(x) } }))}>Start from my resume</button>}
      <button type="button" className="btn" onClick={() => setAi(true)}><Icon n="wand" /> Draft with AI</button>
      <button type="button" className="btn" disabled={!l.body.trim()} onClick={async () => say((await copy(plain(`${l.body}\n\n${l.signoff}\n${r.basics.name}`))) ? 'Letter copied.' : 'Copying is blocked here. Select the text instead.')}>Copy text</button>
      <button type="button" className="btn pri" disabled={!l.body.trim() || busy} onClick={async () => { setBusy(true); try { await download(r, 'pdf', 'letter') } catch (e) { oops(e) } setBusy(false) }}><Icon n="dl" /> Letter PDF</button></div>
    {ai && <AiDialog title="Draft a cover letter" prompt={prompts.letter(r)} onUse={t => edit(x => ({ ...x, letter: { ...x.letter, body: t, date: x.letter.date || today() } }))} onClose={() => setAi(false)} />}
  </div>
}
