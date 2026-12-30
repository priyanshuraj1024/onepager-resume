import { useRef, useState } from 'react'
import { type Resume } from '../model'
import { templateById } from '../design'
import type { DocKind } from '../measure'
import { fileBase, toDocx, toHTML, toJsonResume, toLatex, toMarkdown, toText } from '../exporters'
import { encodeShare, importFile, parseText } from '../importers'
import { type Start, blankResume, dropVersion, sampleResume, saveVersion, snapshot, useStore, versionsOf } from '../store'
import { EMBEDDED, copy, saveFile } from '../platform'
import { aiSource, ask, getKey, setKey } from '../ai'
import { Area, Dialog, Icon, IconBtn, Input, ago } from './kit'

export const go = (h: string) => { location.hash = h }
const say = useStore.getState().say
export const oops = (e: unknown) => say(e instanceof Error && e.message ? e.message : 'Something went wrong. Try again.', { bad: true })

export function StartDialog({ tpl, onClose }: { tpl?: string; onClose: () => void }) {
  const [f, setF] = useState<Start>({ name: '', email: '', phone: '', college: '', degree: '', start: '', end: '', score: '', github: '', linkedin: '' })
  const add = useStore(s => s.add), t = tpl ? templateById(tpl) : undefined
  const k = (n: keyof Start) => ({ value: f[n], onChange: (v: string) => setF({ ...f, [n]: v }) })
  const open = (r: Resume) => { onClose(); go('edit-' + add(r)) }
  return <Dialog title="Start your resume" onClose={onClose}>
    <p>Fill in what you know. Everything can be changed later, and blank is fine.{t && t.id !== 'jake-classic' ? ` Layout: ${t.family === 'Jake' ? 'Jake, ' : ''}${t.name}.` : ''}</p>
    <form onSubmit={e => { e.preventDefault(); open(blankResume(f, tpl)) }}>
      <div className="g2"><Input label="Full name" {...k('name')} autoFocus autoComplete="name" /><Input label="Email" type="email" {...k('email')} autoComplete="email" /></div>
      <div className="g2"><Input label="Phone" type="tel" {...k('phone')} placeholder="+91 98765 43210" autoComplete="tel" /><Input label="College" {...k('college')} /></div>
      <Input label="Degree and branch" {...k('degree')} placeholder="B.Tech in Computer Science and Engineering" />
      <div className="g3"><Input label="Started" {...k('start')} placeholder="Aug 2024" /><Input label="Finishes" {...k('end')} placeholder="May 2028" /><Input label="CGPA" {...k('score')} placeholder="CGPA: 8.5/10" /></div>
      <div className="g2"><Input label="GitHub" {...k('github')} placeholder="github.com/you" /><Input label="LinkedIn" {...k('linkedin')} placeholder="linkedin.com/in/you" /></div>
      <footer className="row"><button type="button" className="btn" onClick={() => open(sampleResume(tpl))}>Open a filled example</button><button className="btn pri">Start writing</button></footer>
    </form></Dialog>
}

export function ImportDialog({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [over, setOver] = useState(false)
  const inp = useRef<HTMLInputElement>(null), add = useStore(s => s.add)
  const done = (rs: Resume[], check: boolean) => {
    if (!rs.length) { setErr('There is no resume in that file.'); return }
    rs.forEach(add); onClose()
    if (rs.length === 1) go('edit-' + rs[0].id)
    say(check ? 'Imported. Read through each section, since layouts can confuse the reader.' : `Imported ${rs.length} resume${rs.length > 1 ? 's' : ''}.`)
  }
  const file = async (x?: File) => {
    if (!x) return
    setBusy(true); setErr('')
    try { const o = await importFile(x); done(o.resumes, o.check) } catch (e) { setErr(e instanceof Error ? e.message : 'That file could not be read.') } finally { setBusy(false) }
  }
  return <Dialog title="Import a resume" onClose={onClose}>
    <button type="button" className={`drop ${over ? 'over' : ''}`} onClick={() => inp.current?.click()} onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); file(e.dataTransfer.files[0]) }} disabled={busy}>
      <Icon n="dl" s={26} /><b>{busy ? 'Reading your file…' : 'Choose a file or drop it here'}</b><span>PDF, Word, LaTeX, text, JSON Resume, or a backup from this site</span></button>
    <input ref={inp} type="file" hidden accept=".pdf,.docx,.tex,.txt,.md,.json" onChange={e => { file(e.target.files?.[0]); e.target.value = '' }} />
    {err && <p className="alert" role="alert">{err}</p>}
    <p className="hint">LinkedIn: open your profile, choose More, then Save to PDF, and import that file. Your file is read in this browser and is not uploaded.</p>
    <div className="fld"><label htmlFor="ptxt">Or paste your resume as text</label><Area id="ptxt" min={5} value={text} onChange={setText} /></div>
    <footer className="row"><button type="button" className="btn pri" disabled={text.trim().length < 40} onClick={() => done([parseText(text)], true)}>Import text</button></footer>
  </Dialog>
}

const FORMATS: { id: string; t: string; d: string }[] = [
  { id: 'pdf', t: 'PDF', d: 'What you send to people. Real text and working links.' },
  { id: 'docx', t: 'Word', d: 'For portals and recruiters that ask for .docx. One column.' },
  { id: 'tex', t: 'LaTeX', d: "Jake's template with your details, ready for Overleaf." },
  { id: 'txt', t: 'Plain text', d: 'For pasting into application forms.' },
  { id: 'md', t: 'Markdown', d: 'For a GitHub profile or README.' },
  { id: 'html', t: 'Web page', d: 'One file you can host as a personal page.' },
  { id: 'jsonresume', t: 'JSON Resume', d: 'The open standard other tools can read.' },
  { id: 'json', t: 'Editable copy', d: 'Opens again on this site with the layout intact.' },
]
export async function download(r: Resume, fmt: string, kind: DocKind = 'resume'): Promise<void> {
  const base = fileBase(r, kind === 'letter' ? 'Cover_Letter' : 'Resume'), b = (s: string, type: string) => new Blob([s], { type: type + ';charset=utf-8' })
  let name = '', blob: Blob
  if (fmt === 'pdf') {
    const p = await (await import('../pdf')).makePdf(r, kind)
    blob = new Blob([p.bytes as BlobPart], { type: 'application/pdf' }); name = base + '.pdf'
    if (p.missing.length) say(`The PDF fonts do not have these characters, so they were left out: ${p.missing.slice(0, 12).join(' ')}`, { bad: true })
  } else if (fmt === 'docx') { blob = await toDocx(r); name = base + '.docx' } else if (fmt === 'tex') { blob = b(toLatex(r), 'application/x-tex'); name = base + '.tex' } else if (fmt === 'txt') { blob = b(toText(r), 'text/plain'); name = base + '.txt' } else if (fmt === 'md') { blob = b(toMarkdown(r), 'text/markdown'); name = base + '.md' } else if (fmt === 'html') { blob = b(toHTML(r), 'text/html'); name = base + '.html' } else if (fmt === 'jsonresume') { blob = b(JSON.stringify(toJsonResume(r), null, 2), 'application/json'); name = base + '.jsonresume.json' } else { blob = b(JSON.stringify(r), 'application/json'); name = base + '.onepager.json' }
  await saveFile(name, blob)
}
export function DownloadDialog({ r, onClose }: { r: Resume; onClose: () => void }) {
  const [busy, setBusy] = useState('')
  return <Dialog title="Download" onClose={onClose}><ul className="fmts">{FORMATS.map(f => <li key={f.id}><button type="button" disabled={!!busy} onClick={async () => { setBusy(f.id); try { await download(r, f.id) } catch (e) { oops(e) } setBusy('') }}><b>{f.t}</b><span>{busy === f.id ? 'Preparing…' : f.d}</span><Icon n="dl" /></button></li>)}</ul>
    <p className="hint">Free, no watermark, no account. Word and LaTeX keep your line arrangement but not colours, columns or photos.</p></Dialog>
}
export async function backup() {
  const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  try { await saveFile(`onepager-backup-${day}.json`, new Blob([JSON.stringify(snapshot())], { type: 'application/json' })) } catch (e) { oops(e) }
}

export function ShareDialog({ r, onClose }: { r: Resume; onClose: () => void }) {
  const [phone, setPhone] = useState(false), [url, setUrl] = useState(''), [busy, setBusy] = useState(false)
  const make = async (ph: boolean) => { setBusy(true); try { const code = await encodeShare(ph ? r : { ...r, basics: { ...r.basics, phone: '' } }); setUrl(`${location.href.split('#')[0]}#s-${code}`) } catch (e) { oops(e) } setBusy(false) }
  return <Dialog title="Share a link" onClose={onClose}>
    <p>The link itself carries your resume. Nothing is stored on a server, so it cannot be changed or taken back once sent. Later edits need a new link.</p>
    <label className="tog"><input type="checkbox" role="switch" checked={phone} onChange={e => { setPhone(e.target.checked); setUrl('') }} /><span>Include my phone number</span></label>
    <p className="hint">Photos are left out to keep the link short.</p>
    {url ? <div className="fld"><label htmlFor="shr">Link</label><div className="row"><input id="shr" readOnly value={url} onFocus={e => e.target.select()} /><button type="button" className="btn pri" onClick={async () => say((await copy(url)) ? 'Link copied.' : 'Select the link and copy it yourself.')}>Copy</button></div></div>
      : <footer className="row"><button type="button" className="btn pri" disabled={busy} onClick={() => make(phone)}>Create link</button></footer>}</Dialog>
}

export function VersionsDialog({ r, onClose }: { r: Resume; onClose: () => void }) {
  const [v, setV] = useState(() => versionsOf(r.id)), [label, setLabel] = useState('')
  const edit = useStore(s => s.edit)
  return <Dialog title="Saved versions" onClose={onClose}><p>Save one before a big change, or one for each company.</p>
    <form className="row end" onSubmit={e => { e.preventDefault(); if (saveVersion(r, label.trim() || `Version ${v.length + 1}`)) { setV(versionsOf(r.id)); setLabel('') } else say('This browser has no room left. Delete an old version first.', { bad: true }) }}><Input label="Name" value={label} onChange={setLabel} placeholder="Before adding internship" /><button className="btn pri">Save version</button></form>
    {v.length ? <ul className="vers">{v.map(x => <li key={x.t}><span><b>{x.label}</b><small>{ago(x.t)}</small></span><button type="button" className="btn" onClick={() => { edit(r.id, cur => ({ ...x.resume, id: cur.id, name: cur.name })); onClose(); say('Version restored. Undo brings back what you had.') }}>Restore</button><IconBtn n="trash" label={`Delete ${x.label}`} onClick={() => { dropVersion(r.id, x.t); setV(versionsOf(r.id)) }} /></li>)}</ul> : <p className="hint">No versions yet.</p>}</Dialog>
}

/** Runs a prompt, or hands it over to paste elsewhere when no AI is connected. */
export function AiDialog({ title, prompt, onUse, lines, onClose }: { title: string; prompt: string; onUse?: (t: string) => void; lines?: (t: string) => string[]; onClose: () => void }) {
  const [out, setOut] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [src, setSrc] = useState(aiSource()), [key, setK] = useState(getKey()), [paste, setPaste] = useState('')
  const run = async () => { setBusy(true); setErr(''); try { setOut((await ask(prompt)).trim()) } catch (e) { setErr(e instanceof Error ? e.message : 'No answer came back.') } setBusy(false) }
  const opts = out && lines ? lines(out) : []
  return <Dialog title={title} onClose={onClose} wide>
    {src ? <>{!out && <p>This sends the text below to {src === 'claude' ? 'Claude' : 'Google Gemini, using your key'}.</p>}
      {opts.length ? <ul className="opts">{opts.map((o, i) => <li key={i}><span>{o}</span><button type="button" className="btn" onClick={() => { onUse?.(o); onClose() }}>Use this</button></li>)}</ul> : out && <div className="aiout">{out}</div>}
      {out && <p className="hint">Check every fact. AI can get things wrong, and you will be asked about each line.</p>}
      {err && <p className="alert" role="alert">{err}</p>}
      <footer className="row"><button type="button" className={`btn ${out ? '' : 'pri'}`} disabled={busy} onClick={run}>{busy ? 'Thinking…' : out ? 'Try again' : 'Write it'}</button>{out && !lines && onUse && <button type="button" className="btn pri" onClick={() => { onUse(out); onClose() }}>Use this</button>}</footer></>
      : <><p>No AI is connected. Copy this prompt into ChatGPT, Claude, Gemini or any other chatbot, then paste the answer back.</p>
        <button type="button" className="btn pri" onClick={async () => say((await copy(prompt)) ? 'Prompt copied.' : 'Select the prompt below and copy it yourself.')}><Icon n="copy" /> Copy prompt</button>
        {onUse && <><div className="fld"><label htmlFor="aip">Paste the answer</label><Area id="aip" min={3} value={paste} onChange={setPaste} /></div><footer className="row"><button type="button" className="btn" disabled={!paste.trim()} onClick={() => { onUse(paste.trim()); onClose() }}>Use this</button></footer></>}</>}
    <details><summary>See the exact prompt</summary><pre>{prompt}</pre></details>
    {src !== 'claude' && !EMBEDDED && <details><summary>{src ? 'Change or remove your Gemini key' : 'Connect a free Gemini key instead'}</summary><p className="hint">Get one at <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio</a>. It is kept in this browser and sent only to Google.</p>
      <div className="row end"><Input label="Gemini API key" type="password" value={key} onChange={setK} /><button type="button" className="btn" onClick={() => { setKey(key); setSrc(aiSource()) }}>Save key</button></div></details>}
  </Dialog>
}
